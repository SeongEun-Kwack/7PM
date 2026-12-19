# 7PM 카드 일러스트 생성 리스트

> 카드 49장 + 공주 초상 8장 · **미드저니 V9** 기준 · 화풍 확정 2026-12-20 (평면 도형, 콘셉트 아트 시안 v1)
> 이전 판(나노바나나, soft anime)은 폐기. 프롬프트는 아직 생성해 보지 않았다.

## 사용법

1. Style Reference 칸에 `design/reference/midjourney_style_ref.png`를 넣는다 (모든 장에 같은 이미지)
2. 아래 프롬프트를 하나씩 붙여 넣고 직접 고른다 (자동화 도구는 약관 위반)
3. `<ID>.png`로 저장해 `assets/inbox/`에 넣는다. 크롭·적용은 senior-art 에이전트가 한다

**먼저 시험할 3장:** `honor_02` · `wealth_03` · `wisdom_02`. 통과한 그림을 참조 이미지에 추가하고 나머지를 만든다.

| 증상 | 조정 |
|---|---|
| 화풍이 약하다 | `--sw 200` → `--sw 400` |
| 질감·그라데이션이 생긴다 | `--s 50` → `--s 0` |
| 참조 속 인물을 그대로 따라 그린다 | `--sw 200` → `--sw 100` |

### 합격 기준

- [ ] 외곽선 없음, 그림자 1단, 단색 배경
- [ ] 인물은 모두 성인, 얼굴·손 깨짐 없음
- [ ] 중앙 타원 안에 머리와 소품이 들어옴 (사방 여백 약 12%)
- [ ] 글자·로고·테두리 없음
- [ ] 초상은 눈높이가 세로 46~48%

## 공주 초상 8장 (비율 8:9)

### 아우렐리아 — `portraits/wealth` · 부

```
flat vector illustration of an adult character, poised princess of wealth, golden blonde hair in buns with a tall golden tiara, pearl earrings, orange gown, holding one large gold coin, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid warm royal purple background, wide empty margin on all sides --ar 8:9 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 발레리아 — `portraits/honor` · 명예

```
flat vector illustration of an adult character, brave princess of honor, reddish-brown hair with a side braid, red bow and golden laurel wreath, crimson military coat with gold epaulettes, serious expression, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid coral red background, wide empty margin on all sides --ar 8:9 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 로잘린 — `portraits/beauty` · 아름다움

```
flat vector illustration of an adult character, charming princess of beauty, long wavy orange hair, pink roses in her hair, violet eyes, pink gown, white and pink fan, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid bright rose pink background, wide empty margin on all sides --ar 8:9 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 셀레스트 — `portraits/holiness` · 성스러움

```
flat vector illustration of an adult character, serene princess of holiness, pale blonde hair, long white veil, small golden crown, golden halo ring, closed eyes, hands together in prayer, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid soft sky blue background, wide empty margin on all sides --ar 8:9 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 미네르바 — `portraits/wisdom` · 현명함

```
flat vector illustration of an adult character, thoughtful princess of wisdom, dark brown hair, pointed indigo hood with gold trim, round golden glasses, open book, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid deep indigo blue background, wide empty margin on all sides --ar 8:9 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 모르가나 — `portraits/wickedness` · 사악함

```
flat vector illustration of an adult character, mischievous princess of wickedness, black updo hair, spiky golden crown with violet gems, high pointed violet collar, purple rose, sly smirk, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid vivid violet background, wide empty margin on all sides --ar 8:9 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 리베르타 — `portraits/freedom` · 자유(임시)

```
flat vector illustration of an adult character, joyful princess of freedom, windswept short ash-blonde hair, large mint feathers in her hair, mint dress, wind ribbons, big open smile, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid fresh mint green background, wide empty margin on all sides --ar 8:9 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 자정의 여왕 — `portraits/midnight` · 보스

```
flat vector illustration of an adult character, majestic queen of midnight, black hair in side buns, golden crown with a small clock in the center, dark blue starry veil, cold half-closed blue eyes, round golden clock in her hands, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid midnight blue background, wide empty margin on all sides --ar 8:9 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

## 부 · 아우렐리아

### 금박 회계관 — `wealth_01` · 유닛

```
flat vector illustration of an adult character, young man accountant, gold-trimmed waistcoat, open ledger in one hand, slim rapier in the other, confident smirk, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid warm royal purple background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 금화 용병대장 — `wealth_02` · 유닛

```
flat vector illustration of an adult character, sturdy middle-aged woman mercenary captain, golden breastplate, raised round gold-rimmed shield, coin pouch at belt, calm stern eyes, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid warm royal purple background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 황금 시계탑 — `wealth_03` · 건물

```
flat vector illustration of single golden clock tower, clock face at noon, orange cone roof, gold coins piled at its base, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid warm royal purple background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 투자 계약서 — `wealth_04` · 주문

```
flat vector illustration of rolled contract scroll with a large gold wax seal, golden quill and a small stack of gold coins beside it, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid warm royal purple background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 진주 저격수 — `wealth_05` · 유닛

```
flat vector illustration of an adult character, graceful woman sharpshooter, pearl-trimmed jacket, long golden musket held diagonally, one eye closed, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid warm royal purple background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 보석상의 저울 — `wealth_06` · 주문

```
flat vector illustration of golden balance scale with a large pearl on one pan and gold coins on the other, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid warm royal purple background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 금화 투석탑 — `wealth_07` · 건물

```
flat vector illustration of short golden cannon tower firing a single gold coin, pearl trim around the base, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid warm royal purple background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

## 명예 · 발레리아

### 시계태엽 근위병 — `honor_01` · 유닛

```
flat vector illustration of an adult character, stoic palace guard, crimson and gold armor, golden helmet with red plume, tall shield planted in front, small gear on the shield, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid coral red background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 맹세의 기사 — `honor_02` · 유닛

```
flat vector illustration of an adult character, young knight, golden laurel wreath on short brown hair, white tunic with red collar, raised sword in one hand, plain crimson banner in the other, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid coral red background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 결투의 검사 — `honor_03` · 유닛

```
flat vector illustration of an adult character, confident woman duelist, dark ponytail, crimson military coat with gold buttons, rapier in one hand, tossing a white glove with the other, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid coral red background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 영예의 연단 — `honor_04` · 건물

```
flat vector illustration of golden speaker podium on a small step, crimson banner hanging on its front, laurel wreath on top, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid coral red background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 기사 서임 — `honor_05` · 주문

```
flat vector illustration of upright ceremonial sword with a crimson ribbon, golden laurel branches curving around it, small star at the tip, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid coral red background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 은방패 시녀 — `honor_06` · 유닛

```
flat vector illustration of an adult character, poised maid, white bonnet, crimson dress with white apron, round silver shield held in front, calm determined eyes, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid coral red background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 예포탑 — `honor_07` · 건물

```
flat vector illustration of red and white castle turret with a golden ceremonial cannon on top, small clock on the wall, one round smoke puff, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid coral red background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

## 아름다움 · 로잘린

### 장미 시종 — `beauty_01` · 유닛

```
flat vector illustration of an adult character, charming young man attendant, rose-pink livery, white lace cravat, single pink rose held near his lips, playful wink, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid bright rose pink background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 거울의 무희 — `beauty_02` · 유닛

```
flat vector illustration of an adult character, elegant woman dancer, layered pink gown, oval hand mirror with a star glint, pink roses in her hair, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid bright rose pink background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 가면무도회 악단 — `beauty_03` · 건물

```
flat vector illustration of small round bandstand with pink curtains, violin and masquerade mask resting on its stage, roses on the roof, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid bright rose pink background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 매혹의 향수 — `beauty_04` · 주문

```
flat vector illustration of crystal perfume bottle with a rose-shaped stopper, pink heart-shaped puff of scent rising from it, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid bright rose pink background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 부채의 저격수 — `beauty_05` · 유닛

```
flat vector illustration of an adult character, woman archer, pink dress, open lace fan covering her chin, small rose-decorated bow in the other hand, winking, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid bright rose pink background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 백작부인의 미소 — `beauty_06` · 유닛

```
flat vector illustration of an adult character, countess, wide pink gown, very tall white powdered hair, closed fan held out sideways to block the way, knowing smile, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid bright rose pink background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 장미 축복 — `beauty_07` · 주문

```
flat vector illustration of round bouquet of pink roses tied with a white ribbon, a few petals floating upward, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid bright rose pink background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

## 성스러움 · 셀레스트

### 새벽종 수녀 — `holiness_01` · 유닛

```
flat vector illustration of an adult character, gentle nun, white veil, small golden bell held in both hands, closed eyes, golden halo ring behind her head, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid soft sky blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 은빛 성기사 — `holiness_02` · 유닛

```
flat vector illustration of an adult character, calm paladin, silver armor, white cloak, hands resting on an upright sword, round pale-blue bubble shield around the body, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid soft sky blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 성유물 예배당 — `holiness_03` · 건물

```
flat vector illustration of small white chapel with one slim bell tower, glowing golden window, golden ring above the spire, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid soft sky blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 축성 — `holiness_04` · 주문

```
flat vector illustration of golden chalice with a floating golden halo ring above it, two white feathers and one white lily beside it, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid soft sky blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 성가대 사수 — `holiness_05` · 유닛

```
flat vector illustration of an adult character, young adult choir singer archer, white and pale-blue robe, slender golden bow drawn, golden halo ring, mouth open in song, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid soft sky blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 순교의 촛불 — `holiness_06` · 유닛

```
flat vector illustration of an adult character, solemn young adult acolyte, white veil, one tall candle with a very large bright flame held in both hands, gentle smile, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid soft sky blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 성수 분수탑 — `holiness_07` · 건물

```
flat vector illustration of three-tier white marble fountain with gold rims, light-blue water arcs, one white lily at the base, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid soft sky blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

## 현명함 · 미네르바

### 별시계 학자 — `wisdom_01` · 유닛

```
flat vector illustration of an adult character, young scholar astronomer, indigo cloak, round star-shaped clock in one hand, long brass telescope in the other, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid deep indigo blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 예지의 모래시계 — `wisdom_02` · 주문

```
flat vector illustration of single golden hourglass filled with bright blue sand, a few small four-pointed stars around it, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid deep indigo blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 천문 시계탑 — `wisdom_03` · 건물

```
flat vector illustration of tall indigo clock tower with golden ring globe on top, two golden gears on its side, small stars, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid deep indigo blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 거울 복제술 — `wisdom_04` · 주문

```
flat vector illustration of oval golden mirror with a blank playing card in front and an identical blank card coming out of the glass, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid deep indigo blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 수수께끼 마법사 — `wisdom_05` · 유닛

```
flat vector illustration of an adult character, hooded mage, indigo robe, blue eye-shaped jewel on the forehead, open book in one hand, wooden staff in the other, sly smile, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid deep indigo blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 부엉이 시계지기 — `wisdom_06` · 유닛

```
flat vector illustration of an adult character, clock keeper with round glasses, indigo coat, small brown horned owl on the shoulder, giant golden winding key held sideways like a barrier, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid deep indigo blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 되감기 태엽 — `wisdom_07` · 주문

```
flat vector illustration of large golden winding key in a round gear, a curved arrow turning backward around it, three blank cards following the arrow, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid deep indigo blue background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

## 사악함 · 모르가나

### 독장미 하수인 — `wickedness_01` · 유닛

```
flat vector illustration of an adult character, sly henchman, spiky green hair, dark green coat, black-violet rose with one green poison drop in hand, crooked smirk, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid vivid violet background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 그림자 유혹자 — `wickedness_02` · 유닛

```
flat vector illustration of an adult character, alluring woman in a high-necked black gown, long black hair, small red horns, one gloved hand beckoning, small pink heart beside her, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid vivid violet background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 저주받은 첨탑 — `wickedness_03` · 건물

```
flat vector illustration of twisted dark violet spire wrapped in thorny vines, crooked clock face, one violet rose at the base, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid vivid violet background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 피의 계약 — `wickedness_04` · 주문

```
flat vector illustration of dark contract scroll with a violet skull-shaped wax seal, black quill with one crimson ink drop, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid vivid violet background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 해골 시계공 — `wickedness_05` · 유닛

```
flat vector illustration of an adult character, friendly-eerie skeleton clockmaker, tall purple top hat, dark apron, bone-white gear held up in one hand, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid vivid violet background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 운명 찬탈자 — `wickedness_06` · 유닛

```
flat vector illustration of an adult character, regal usurper woman, long white hair, black thorn crown, high violet collar, winding glowing pink thread onto a golden spindle, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid vivid violet background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 운명 뒤바꾸기 — `wickedness_07` · 주문

```
flat vector illustration of white chess queen and dark violet chess king side by side, two curved arrows swapping their places, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid vivid violet background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

## 자유(임시) · 리베르타

### 바람의 전령 — `freedom_01` · 유닛

```
flat vector illustration of an adult character, swift messenger, mint-green coat, hair and scarf blown back, sealed envelope in one hand, daring grin, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid fresh mint green background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 깃털 결투가 — `freedom_02` · 유닛

```
flat vector illustration of an adult character, free-spirited duelist, wide hat with large mint feathers, loose white shirt, thin rapier held low, teasing smile, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid fresh mint green background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 탈출의 종루 — `freedom_03` · 건물

```
flat vector illustration of slim white bell tower shaped like an open birdcage, golden bell, two mint birds flying out, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid fresh mint green background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 날개 달린 구두 — `freedom_04` · 주문

```
flat vector illustration of pair of elegant mint shoes with small white wings, floating upward, one curved wind ribbon beneath, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid fresh mint green background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 들판의 궁수 — `freedom_05` · 유닛

```
flat vector illustration of an adult character, adventurous woman archer, mint-green hooded cloak blowing sideways, long wooden bow drawn, bright focused eyes, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid fresh mint green background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 떠돌이 기병 — `freedom_06` · 유닛

```
flat vector illustration of an adult character, wandering cavalier, mint coat and feathered cap, white horse head beside his shoulder, easy smile, waist-up, front view, oversized round head, simple large eyes, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid fresh mint green background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no text, letters, numbers, logo, frame, border, gradient, texture, outline
```

### 바람의 행진 — `freedom_07` · 주문

```
flat vector illustration of three white feathers and mint wind ribbons flowing together in one direction like a parade, centered single object group, chunky toy-like proportions, built from smooth rounded geometric shapes, no outlines, bold saturated solid colors, single-step shadow, plain solid fresh mint green background, wide empty margin on all sides --ar 4:5 --raw --s 50 --sw 200 --no people, text, letters, numbers, logo, frame, border, gradient, texture, outline
```

