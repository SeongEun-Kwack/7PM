# 7 Princess Match — 앱 전환 계획 (Android APK · Steam 가로형)

> 2026-12-17 · 기준: `claude/gifted-hopper-a0926h` (14일 런) · 상태: **계획안. 결정 대기 항목은 §6**
> **진행 (2026-12-17)**: 0-1~0-5 완료 · A1~A6, A8(설정), A9 완료 — gradle 빌드·실기기 확인은 사용자 PC/CI 필요 (`docs/ANDROID.md`) · Android 폴더는 `platforms/android` 대신 Capacitor 기본 `android/` 사용 · B1~B4 완료 (가로 1920×1080, `?layout=landscape`) · S1~S3 완료 (Electron 45, `docs/STEAM.md`) · 다음: S5 입력(키보드·패드)·S6 설정 · 남은 가로 과제: 모달·튜토리얼 글씨가 작음(세로 저작 0.68배 축소), B5 회전 전환
> 카드 이미지는 사용자가 별도로 수정 중 → 이 계획의 에셋 작업은 그 결과물을 받은 뒤 진행.

---

## 0. 한눈에

```mermaid
flowchart LR
  W[공통 웹 코어<br/>src/ · assets/] --> P0[0. 공통 정비<br/>로컬 Pixi · 저장소 추상화 · 테스트 복원]
  P0 --> A1[A. Android<br/>Capacitor → AAB/APK<br/>세로 고정]
  P0 --> L1[B-1. 레이아웃 분리<br/>layout.js 세로/가로 프로필]
  L1 --> L2[B-2. 가로 UI<br/>1920×1080]
  L2 --> S1[B-3. Steam<br/>Electron + steamworks.js]
  S1 --> S2[B-4. 입력·Deck<br/>키보드·컨트롤러]
```

| 트랙 | 결과물 | 핵심 기술 | 규모 |
|---|---|---|---|
| 0. 공통 정비 | 오프라인 동작하는 웹 빌드 | 로컬 Pixi, `storage.js`, 빌드 스크립트 | S~M |
| A. Android | 서명된 AAB(스토어) + APK(테스트) | **Capacitor** | M |
| B. 가로형 + Steam | Windows(+Deck) 빌드, Steam 업로드 | `layout.js` 리팩터 + **Electron** + steamworks.js | L |

A와 B-1은 0 완료 후 **병렬** 가능 (A는 `platforms/android`, B-1은 `src/view`·`src/scenes` 소유).

---

## 1. 현재 코드에서 걸리는 점 (조사 결과)

| 항목 | 현재 | 앱에서 문제 | 조치 |
|---|---|---|---|
| Pixi 로딩 | `index.html` importmap이 **jsdelivr CDN 고정** | 오프라인·스토어 심사·Steam에서 실패 위험 | `vendor/pixi/pixi.min.mjs`(8.23.0) 로컬 포함 |
| 저장 | `localStorage` 직접 호출 16곳 (`7pm.best14`, `7pm.speed`, `spm.*`) | Android WebView 데이터 삭제·Steam Cloud 미지원 | `src/core/storage.js` 한 곳으로 모으고 플랫폼별 백엔드 |
| 레이아웃 | 논리 해상도 **1080×1920 하드코딩** (25곳), 좌표 리터럴 다수 (overlays 42, Tutorial 36, RunScene 33, Title 18) | 가로형 불가 | §3 레이아웃 프로필 |
| 입력 | 포인터 전용(드래그·탭·길게 누르기), 키보드 0 | Steam: 마우스는 OK, 키보드·컨트롤러 없음 | §4 입력 계층 |
| 오디오 | WebAudio, 첫 `pointerdown`에 언락 | 앱에서도 동작. 백그라운드 전환 시 정지 필요 | `visibilitychange`/앱 pause 훅 |
| 에셋 용량 | 카드 70MB (수정 중) | APK 용량·로딩 | 카드 작업 완료 후 WebP 일괄 변환 (기존 1번 작업) |
| 테스트 | `tests/`, `sim.js`, `package.json` 없음 | 대규모 레이아웃 리팩터 회귀 검증 불가 | 0단계에서 복원 |

---

## 2. 트랙 A — Android APK/AAB

### 2.1 방식 비교

| 안 | 방식 | 장점 | 단점 | 추천 |
|---|---|---|---|---|
| **A. Capacitor** | 웹 파일을 앱에 내장, Android WebView 실행 | 오프라인, 코드 그대로, 플러그인(저장·햅틱·뒤로가기), iOS 확장 쉬움 | 구형 WebView 성능 편차 | ✅ |
| B. TWA (Bubblewrap) | 웹사이트를 Chrome으로 띄움 | 가장 가벼움 | **공개 HTTPS 도메인 필수**, 오프라인은 서비스워커 필요 | |
| C. Cordova | Capacitor의 전신 | 자료 많음 | 유지보수 저하 | |

### 2.2 작업 목록

| # | 작업 | 의존 | 모델 | 수용 기준 |
|---|---|---|---|---|
| A1 | `package.json` + `npx cap init` (appId 예: `com.<사용자>.sevenprincess` [제안]) | 0 | Haiku | `npx cap sync` 성공 |
| A2 | `scripts/build-web.sh` → `dist/` 를 Capacitor `webDir`로 (CDN 치환 제거, 로컬 Pixi) | 0 | Haiku | 비행기 모드에서 실행 |
| A3 | 세로 고정(`screenOrientation portrait`), 전체화면·노치(safe-area) 확인 | A1 | Sonnet | 노치폰 스크린샷에서 HUD 가림 없음 |
| A4 | Android 뒤로가기: 모달 닫기 → 일시정지 메뉴 → 종료 확인 | A1 | Sonnet | 뒤로가기로 바로 앱 종료되지 않음 |
| A5 | 앱 pause/resume: 오디오 정지, 전투 일시정지 | A1 | Sonnet | 백그라운드 복귀 후 정상 |
| A6 | `storage.js` 백엔드 = `@capacitor/preferences` | 0 | Sonnet | 앱 재시작 후 최고 기록·배속 유지 |
| A7 | 아이콘·스플래시 (로코코 시계 문양) | 아트 | Haiku(배치) | 적응형 아이콘 표시 |
| A8 | 서명 키스토어 생성·보관, `bundleRelease`(AAB) / `assembleDebug`(APK) | A1~A6 | Sonnet | 실기기 설치·플레이 |
| A9 | GitHub Actions: 태그 푸시 → AAB/APK 아티팩트 (키는 Secrets) | A8 | Sonnet | CI 산출물 다운로드 가능 |
| A10 | 실기기 성능: 저사양(RAM 3GB) 프레임·메모리 확인, 필요 시 resolution 1.5 | A8 | Opus | 전투 중 45fps 이상 [제안] |

**스토어 준비 (사용자 몫)**: Google Play 개발자 계정, 개인정보처리방침 URL, 데이터 보안 양식(수집 없음), 콘텐츠 등급, 스크린샷. targetSdk는 출시 시점 Play 요구 수준을 맞춘다.

---

## 3. 트랙 B — 가로형 리모델링

### 3.1 방식 비교

| 안 | 방식 | 1080p 모니터에서 | 비용 | 추천 |
|---|---|---|---|---|
| A. 필러박스 | 세로 화면 그대로 가운데, 좌우 장식 | 게임 폭 약 608px → **카드 글씨가 작음** | S | 데모·임시용 |
| **B. 레이아웃 프로필** | 같은 씬 코드, 좌표만 `layout.js` 세로/가로 2벌 | 화면 전체 활용 | L | ✅ 출시용 |
| C. 가로 전용 재설계 | 씬을 새로 작성 | 최적 | XL | 유지보수 2배, 비추천 |

### 3.2 가로 레이아웃 초안 (논리 1920×1080) [제안]

```
┌───────────────────────────────────────────────────────────────┐
│ [초상·하트·골드]           1일차 · 시계            [?][🔊][⚙] │ HUD
├──────────────┬──────────────────────────────┬─────────────────┤
│ 경쟁 공주      │   적 보드 (후열3 / 전열4)          │  운명의 저울      │
│ 초상·대사      │   ─────────────────────        │  전투 로그        │
│ (말풍선)       │   내 보드 (전열4 / 후열3)          │  카드 풀·버리기    │
├──────────────┴──────────────────────────────┴─────────────────┤
│          손패 (가로로 넓게 펼침, 최대 9장 겹침 없이)                     │
└───────────────────────────────────────────────────────────────┘
```

- 말풍선이 HUD를 가리던 문제(열린 결정 6-2 #3)가 가로형에서는 자연 해소.
- 모달·튜토리얼은 중앙 1080×1080 영역에 그대로 배치 → 리터럴 좌표 수정 최소화.

### 3.3 작업 목록

| # | 작업 | 의존 | 모델 | 수용 기준 |
|---|---|---|---|---|
| B1 | `STAGE_W/H`를 런타임 값으로, 방향 감지(`aspect ≥ 1.2` → 가로) | 0 | Sonnet | 세로 화면 픽셀 단위 동일 (스크린샷 비교) |
| B2 | `src/view/layout.js`: 씬별 좌표 표 (`portrait`/`landscape`), 리터럴 → `L.run.hand.y` 식 | B1 | **Opus** (구조 설계) | 세로 회귀 0 |
| B3 | RunScene·Hud·BoardView 가로 배치 | B2 | Sonnet | §3.2 배치대로, 전 페이즈 스크린샷 |
| B4 | overlays·Tutorial·Title·End: 중앙 정사각 영역 + 배경 확장 | B2 | Sonnet | 모든 모달 잘림 없음 |
| B5 | 런타임 회전(태블릿) 시 레이아웃 재적용 | B3,B4 | Opus | 회전해도 상태 유지 |
| B6 | 가로 배경·장식 에셋 (1920×1080) | 아트 | — | 사용자 제공 또는 더미 |

**선행 필수**: e2e 스크린샷 회귀 테스트(세로 기준선) — B 전체가 좌표 리팩터라 사람 눈 검증만으로는 위험.

---

## 4. 트랙 B — Steam 빌드

### 4.1 래퍼 비교

| 안 | 장점 | 단점 | 추천 |
|---|---|---|---|
| **Electron** | Chromium 동봉 → WebGL 동작 일관, `steamworks.js`(업적·클라우드·오버레이), Proton/Deck 실적 많음 | 용량 약 150MB | ✅ |
| Tauri | 용량 작음 | OS WebView 의존: Linux WebKitGTK의 WebGL 성능·Deck 호환 불안, Steam 연동 직접 구현 | |
| NW.js | Electron과 유사 | 생태계 작음 | |

### 4.2 작업 목록

| # | 작업 | 의존 | 모델 | 수용 기준 |
|---|---|---|---|---|
| S1 | `platforms/desktop` Electron 셸: 창/전체화면(F11·Alt+Enter), 최소 1280×720, 종료 확인 | B3 | Sonnet | Windows에서 실행 |
| S2 | `storage.js` 백엔드 = 사용자 데이터 폴더의 JSON 파일 (IPC) | 0,S1 | Sonnet | Steam Auto-Cloud 경로로 지정 가능 |
| S3 | steamworks.js: 초기화, 오버레이, 업적 훅 (`run.js` 이벤트 → 업적) | S1 | Sonnet | Shift+Tab 오버레이 표시 |
| S4 | 업적 목록 설계 (공주별 대관식, ★진화, 무한 수치 등) | — | Opus | 10~20개 [제안] |
| S5 | 입력 계층: 키보드(숫자키 손패 선택, Space 확정, Esc 메뉴) + Gamepad API(포커스 이동) | B3 | **Opus** | 마우스 없이 1런 완주 |
| S6 | 설정 메뉴: 해상도·전체화면·음량·배속 | S1 | Sonnet | 설정 저장 |
| S7 | electron-builder → Windows(필수)·Linux(Deck) 빌드, SteamPipe `app_build.vdf` + steamcmd 업로드 스크립트 | S1~S3 | Sonnet | 베타 브랜치 업로드 |
| S8 | Steam Deck: 1280×800 레이아웃 확인, 컨트롤러 전용 플레이, 화면 키보드 불필요 | S5,S7 | Opus | Deck 호환성 체크리스트 통과 |

**Steam 준비 (사용자 몫)**: Steamworks 파트너 가입, 앱 등록비(앱당 100달러), 스토어 페이지(캡슐 이미지·트레일러), 가격, 출시 2주 전 '출시 예정' 공개, 리뷰 심사.

---

## 5. 0단계 — 공통 정비 (모든 트랙 선행)

| # | 작업 | 모델 | 수용 기준 |
|---|---|---|---|
| 0-1 | `package.json`, `vendor/pixi` 로컬화, `index.html` importmap 로컬 기본 | Haiku | 오프라인 실행 |
| 0-2 | `scripts/build-web.sh` 재작성: 웹(CDN)·앱(로컬) 두 모드 | Haiku | 두 모드 산출물 |
| 0-3 | `src/core/storage.js` (get/set/JSON, 백엔드 교체 가능), 기존 16곳 치환 | Sonnet | 기존 저장값 마이그레이션 |
| 0-4 | 테스트 복원: 단위(bignum, combat), `sim.js`, e2e 스크린샷 회귀 | Sonnet | `npm test` 통과, 세로 기준선 저장 |
| 0-5 | 일시정지 API (`scene.pause()/resume()`), 오디오 정지 | Sonnet | 앱/창 비활성 시 정지 |
| 0-6 | 카드 WebP 변환 (사용자 카드 작업 완료 후) | Haiku | 카드 합계 2MB 이하 |

---

## 6. 결정 필요

| # | 항목 | 선택지 | 추천 |
|---|---|---|---|
| 1 | 가로형 방식 | A 필러박스 / **B 레이아웃 프로필** / C 재설계 | B (필러박스는 Steam 데모용 임시로만) |
| 2 | 모바일에서도 가로 지원? | 폰 세로 고정 / 태블릿만 가로 허용 / 자유 회전 | 폰 세로 고정, 태블릿 가로 (B5) |
| 3 | 플랫폼 범위 | Android만 / +iOS / Steam Windows만 / +Deck·Linux / +Mac | Android + Steam(Windows·Deck) 먼저 |
| 4 | 컨트롤러 지원 | 없음 / Deck 수준 완전 지원 | 완전 지원 (Deck 판매 비중) |
| 5 | 수익 모델 | 유료 / 무료+광고(모바일) / 데모+유료 | 결정 시 광고 SDK 작업 추가 |
| 6 | 순서 | Android 먼저 / Steam 먼저 / 병렬 | 0 → Android(빠른 실기기 피드백) ∥ B1~B2 |

## 7. 실행 순서 (추천)

| 단계 | 내용 | 병렬 |
|---|---|---|
| 1 | 0-1 ~ 0-5 | 0-1·0-2(Haiku) ∥ 0-3(Sonnet) → 0-4 → 0-5 |
| 2 | A1~A8 Android 내부 테스트 APK | ∥ B1·B2 (파일 소유 분리) |
| 3 | B3~B5 가로 UI | — |
| 4 | S1~S8 Steam | S3·S4 ∥ S5 |
| 5 | 0-6 카드 변환, 스토어 자료, CI | — |

**환경 제약**: 이 클라우드 세션에는 Android SDK·Windows가 없다. AAB/APK·Windows 빌드는 GitHub Actions(ubuntu + windows runner) 또는 사용자 PC에서 만든다. 실기기·Steam 클라이언트 검증은 사용자 확인이 필요하다.
