# 디자인 원본

| 폴더 | 내용 |
|---|---|
| `reference/` | 확정 시안 캡처. 구현할 때 이 그림을 본다. `title_direction_A.png`는 타이틀 시안, `style_ref.png`·`princess/`는 그림 생성용 참조 |
| `icons/` | 키워드 배지 16종(`kw_<키>`), 금화, 카드, 왕관, 검, 화살표 SVG |
| `ui-parts/` | `A_bg.jpg`(시계가 그려진 배경, 게임에 쓰지 않음)만 남았다. 프레임·보석·버튼·나무 배경은 `assets/img/ui/`로 옮겼다 |
| `characters/` | 공주 7명과 자정의 여왕, 전신과 상반신 SVG |
| `cards/` | 카드 그림 SVG 14장 (임시용) |
| `generator/` | 시안을 만든 Python 스크립트. 좌표와 색의 참고용이며, 경로가 고정돼 있어 그대로 실행되지는 않는다 |

`ui-parts/A_bg.jpg`에는 8일차를 가리키는 시계와 빈 칸, 초상 받침이 그려져 있다. 게임에서는 시계를 `ClockDial`로 따로 그려야 하므로 배경에서 분리해야 한다.
