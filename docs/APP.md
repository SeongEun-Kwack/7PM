# 앱 빌드 (안드로이드)

웹 게임을 Capacitor 8로 감싼다. 게임 코드는 웹과 앱이 같다. Pixi와 그림이 앱 안에 들어 있어 인터넷 없이도 켜진다.

## 빌드

필요한 것: Node 22 이상, JDK 21, 안드로이드 SDK 36 (`ANDROID_HOME`). 안드로이드 스튜디오를 설치하면 JDK와 SDK가 함께 들어온다.

| 명령 | 결과 |
|---|---|
| `npm run app:apk` | `android/app/build/outputs/apk/debug/app-debug.apk` (시험용) |
| `npm run app:sync` | 게임 코드를 `android/`에 복사. 안드로이드 스튜디오에서 열기 전에 실행 |
| `npm run app:icons` | 앱 아이콘 다시 만들기 |

버전은 `package.json` 하나로 관리한다 (0.9.1 → 버전 코드 901).

## 광고 (AdMob 배너)

- 배너는 상단 광고 칸(`src/core/adSlot.js`)에 겹친다. 폰 320×50, 가로 728px 이상 728×90. 광고가 없으면 공주 문양이 보인다.
- 지금은 **구글 공식 테스트 ID**다. 수익이 나지 않는다.
- 디버그 빌드는 ID를 바꿔도 항상 테스트 광고를 낸다.
- 유럽 등에서는 동의 창이 먼저 나오고, 타이틀에 `광고 설정` 버튼이 보인다. 동의 문구는 AdMob 콘솔의 "개인 정보 보호 및 메시지"에서 만든다.

| 바꿀 것 | 위치 |
|---|---|
| 앱 ID (`~` 포함) | `android/app/src/main/res/values/strings.xml`의 `admob_app_id` |
| 배너 광고 단위 ID (`/` 포함) | `src/core/ads.js`의 `BANNER_ID` |
| 배너가 나오는 화면 | `src/core/ads.js`의 `AD_SCENES` |

ChatGPT 광고는 ChatGPT 안에만 나온다. 외부 앱용 SDK가 없어 넣을 수 없다 (2026-12-28 확인). 다른 광고 회사는 AdMob 미디에이션으로 붙인다.

## 출시 전에 할 일

1. 앱 ID `com.sevenprincess.match` 확정 `[제안]`. 스토어에 올리면 바꿀 수 없다
2. AdMob 계정을 만들고 위의 ID 두 개 교체
3. 대상 연령 결정. 13세 미만을 포함하면 Google Play 가족 정책에 맞춰 광고 설정을 바꿔야 한다
4. 개인정보처리방침 주소, Play 콘솔의 데이터 보안과 광고 포함 여부 작성
5. 서명 키를 만들고 AAB로 빌드. 키는 저장소에 넣지 않는다
