"""docs/CARD_ART_PROMPTS.md → scripts/assets_manifest.json

헤더 `### <이름> — `<ID>` · <타입>` 와 바로 아래 ``` 코드 블록의 프롬프트를 읽어,
고정 스타일 템플릿(PREFIX + 본문 + SUFFIX. 인물 문구는 유닛·초상에만)을 붙인 최종 프롬프트로 저장한다.

  ID가 portraits/ 로 시작 → 초상, 목표 비율 8:9
  그 외(wealth_01 등)     → 카드, 목표 비율 4:5

사용: python scripts/parse_prompts.py
출력: scripts/assets_manifest.json (기계용), docs/ART_LIST.md (사람용 제작 리스트)
표준 라이브러리만 쓴다.
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

# 스타일 고정 템플릿. 바꾸면 이 스크립트를 다시 실행해 manifest를 갱신한다.
# 인물 문구(큰 머리, 눈)는 인물이 있는 그림(유닛, 초상)에만 붙인다. 건물·주문에 붙이면 물건에 얼굴이 생긴다
PREFIX_HEAD = "friendly mobile-game mascot style flat 2D vector illustration, thick soft rounded geometric shapes, "
PREFIX_CHARACTER = "oversized round head, large round eyes with one small white highlight, "
PREFIX_TAIL = (
    "zero outlines, strictly single-step flat shading, "
    "bold saturated solid colors, centered subject with generous empty margin (about 12%) on all sides, "
)


def prefix_for(has_character: bool) -> str:
    return PREFIX_HEAD + (PREFIX_CHARACTER if has_character else "") + PREFIX_TAIL
SUFFIX = (
    " Plain solid flat background with zero patterns, no gradients, no textures, no borders, "
    "no text, no letters, no watermark."
    # 타원 방지: 게임이 로드할 때 직접 타원으로 자르므로 원본은 사각 캔버스 전체가 배경이어야 한다
    " Full-bleed rectangular image: the single background color fills the entire canvas edge to edge and corner to corner;"
    " do not place the subject inside an oval, circle, cameo, badge, medallion, sticker, vignette or any frame shape."
    # 특유의 AI 렌더 느낌 제거: 광택·빛번짐·에어브러시·3D 질감 대신 손으로 만든 벡터처럼 단단한 면
    " Crisp hand-made vector look with hard clean edges, like a shape-built Illustrator file:"
    " no glossy sheen, no specular highlights, no glow, no bloom, no rim light, no airbrushed soft shading,"
    " no 3D render or plastic look, no depth of field or blur, no noise or grain, no painterly brush texture."
)

HEADER = re.compile(r"^###\s+(?P<name>.+?)\s+—\s+`(?P<id>[^`]+)`\s+·\s+(?P<type>.+?)\s*$")
FENCE = re.compile(r"^```")
SECTION = re.compile(r"^##\s+(?P<title>[^#].*?)\s*$")
TARGET_RATIO = {"portrait": "8:9", "card": "4:5"}
FIRST_TRY = ["honor_02", "wealth_03", "wisdom_02"]  # 화풍 시험용 3장


def parse(md: str) -> list[dict]:
    lines = md.splitlines()
    entries: list[dict] = []
    section = ""
    i = 0
    while i < len(lines):
        sec = SECTION.match(lines[i])
        if sec:
            section = sec["title"]
        h = HEADER.match(lines[i])
        if not h:
            i += 1
            continue
        # 헤더 아래 첫 코드 블록. 그 전에 다른 제목이 나오면 문서가 깨진 것
        j = i + 1
        while j < len(lines) and not FENCE.match(lines[j]):
            if lines[j].startswith("#"):
                raise ValueError(f"줄 {i + 1} {lines[i]!r}: 코드 블록 없이 다음 제목이 나왔다")
            j += 1
        k = j + 1
        while k < len(lines) and not FENCE.match(lines[k]):
            k += 1
        if j >= len(lines) or k >= len(lines):
            raise ValueError(f"줄 {i + 1} {lines[i]!r}: 코드 블록이 없거나 닫히지 않았다")

        body = " ".join(s.strip() for s in lines[j + 1: k] if s.strip()).rstrip(".,")
        if not body:
            raise ValueError(f"줄 {i + 1} {lines[i]!r}: 프롬프트가 비었다")
        if re.search(r"(^|\s)--[a-z]", body):
            raise ValueError(f"줄 {i + 1} {lines[i]!r}: `--` 파라미터가 남아 있다. 문서에는 본문만 적는다")

        asset_id = h["id"]
        kind = "portrait" if asset_id.startswith("portraits/") else "card"
        entries.append({
            "id": asset_id,
            "name": h["name"],
            "type": h["type"],
            "kind": kind,
            "section": section,
            "aspect_ratio": TARGET_RATIO[kind],
            "out": f"assets/inbox/{asset_id}.png",
            "prompt": f"{prefix_for(kind == 'portrait' or h['type'] == '유닛')}{body}.{SUFFIX}",
            "body": body,
        })
        i = k + 1
    return entries


def render_list(entries: list[dict]) -> str:
    """사람이 보면서 만들 제작 리스트 (체크박스 표 + 복사용 프롬프트)."""
    by_id = {e["id"]: e for e in entries}
    out = [
        "# 그림 제작 리스트",
        "",
        "> `python scripts/parse_prompts.py`가 `docs/CARD_ART_PROMPTS.md`에서 만든다. **직접 고치지 않는다.**",
        "> 기준은 `docs/ART_GUIDE.md`. 만든 그림은 `파일` 칸의 경로 그대로 저장한다.",
        "",
        f"총 {len(entries)}장 · 초상 {sum(e['kind'] == 'portrait' for e in entries)} · 카드 {sum(e['kind'] == 'card' for e in entries)}",
        "",
        "## 1단계: 화풍 시험 3장",
        "",
        "이 3장이 `ART_GUIDE.md` 합격 기준을 통과하면, 통과한 그림을 참조 이미지로 함께 넣고 나머지를 만든다.",
        "",
        "| 완료 | ID | 이름 | 종류 | 비율 | 파일 |",
        "|---|---|---|---|---|---|",
    ]
    row = lambda e: f"| [ ] | `{e['id']}` | {e['name']} | {e['type']} | {e['aspect_ratio']} | `{e['out']}` |"
    out += [row(by_id[x]) for x in FIRST_TRY if x in by_id]
    out += ["", "## 2단계: 전체 목록", ""]
    sec = None
    for e in entries:
        if e["section"] != sec:
            sec = e["section"]
            out += ["", f"### {sec}", "", "| 완료 | ID | 이름 | 종류 | 비율 | 파일 |", "|---|---|---|---|---|---|"]
        out.append(row(e))
    out += ["", "## 복사용 프롬프트", "", "공통 템플릿이 이미 붙어 있다. 그대로 붙여 넣는다.", ""]
    for e in entries:
        out += [f"### `{e['id']}` {e['name']} ({e['aspect_ratio']})", "", "```", e["prompt"], "```", ""]
    return "\n".join(out).rstrip() + "\n"


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # Windows 콘솔(cp949)에서 한글 깨짐 방지
        sys.stderr.reconfigure(encoding="utf-8")
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--src", default=str(ROOT / "docs" / "CARD_ART_PROMPTS.md"))
    ap.add_argument("--out", default=str(ROOT / "scripts" / "assets_manifest.json"))
    ap.add_argument("--list", default=str(ROOT / "docs" / "ART_LIST.md"))
    a = ap.parse_args()

    try:
        entries = parse(Path(a.src).read_text(encoding="utf-8"))
    except ValueError as e:
        print(f"오류: {e}", file=sys.stderr)
        return 1
    ids = [e["id"] for e in entries]
    dup = sorted({x for x in ids if ids.count(x) > 1})
    if dup:
        print(f"오류: 중복 ID {dup}", file=sys.stderr)
        return 1

    Path(a.out).write_text(json.dumps({
        "_doc": "parse_prompts.py가 생성한다. 직접 고치지 말고 docs/CARD_ART_PROMPTS.md나 템플릿을 고친 뒤 다시 만든다.",
        "source": Path(a.src).resolve().relative_to(ROOT).as_posix(),
        "prefix_character": prefix_for(True),
        "prefix_object": prefix_for(False),
        "suffix": SUFFIX,
        "assets": entries,
    }, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    Path(a.list).write_text(render_list(entries), encoding="utf-8", newline="\n")
    n_p = sum(e["kind"] == "portrait" for e in entries)
    rel = lambda x: Path(x).resolve().relative_to(ROOT).as_posix()
    print(f"{len(entries)}개 (초상 {n_p}, 카드 {len(entries) - n_p}) → {rel(a.out)}, {rel(a.list)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
