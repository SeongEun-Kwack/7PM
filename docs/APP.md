# 앱 빌드 (안드로이드)

웹 게임을 Capacitor 8로 감싼다. 게임 코드는 웹과 앱이 같다. Pixi와 그림이 앱 안에 들어 있어 인터넷 없이도 켜진다.

## 빌드

필요한 것: Node 22 이상, JDK 21, 안드로이드 SDK 36 (`ANDROID_HOME`). 안드로이드 스튜디오를 설치하면 JDK와 SDK가 함께 들어온다.

| 명령 | 결과 |
|---|---|
| `npm run app:apk` | `android/app/build/outputs/apk/debug/app-debug.apk` (시험용) |
| `npm run app:aab` | `android/app/build/outputs/bundle/release/app-release.aab` (Play 콘솔에 올리는 파일) |
| `npm run app:sync` | 게임 코드를 `android/`에 복사. 안드로이드 스튜디오에서 열기 전에 실행 |
| `npm run app:icons` | 앱 아이콘 다시 만들기 |

버전은 `package.json` 하나로 관리한다 (0.9.2 → 버전 코드 902).

## 광고 (AdMob 배너)

- 배너는 상단 광고 칸(`src/core/adSlot.js`)에 겹친다. 폰 320×50, 가로 728px 이상 728×90. 광고가 없으면 공주 문양이 보인다.
- 실제 AdMob ID가 들어 있다 (12-29). **디버그 APK는 테스트 광고, 릴리스(AAB)는 실제 광고**를 낸다.
- 릴리스 앱의 광고를 직접 누르지 않는다. 무효 클릭으로 AdMob 계정이 정지될 수 있다.
- 부트 뒤로 플레이 중을 포함한 모든 화면에 나온다. 실패하면 1분 뒤 다시 시도한다.
- **아동용 설정:** 대상 연령이 7세 이상이라 이용자 모두를 아동으로 취급한다 (`CHILD_SAFE`). 전체 이용가 광고만, 맞춤 광고 없이 낸다. 광고 식별자(AD_ID) 권한도 뺐다. 이 설정을 풀려면 나이를 묻는 화면이 먼저 필요하다.
- 동의 창(UMP)은 연결돼 있지만, 아동으로 취급하는 동안에는 보통 뜨지 않는다.

| ID | 위치 |
|---|---|
| 앱 ID (`~` 포함) | `android/app/src/main/res/values/strings.xml`의 `admob_app_id` |
| 배너 광고 단위 ID (`/` 포함) | `src/core/ads.js`의 `BANNER_ID` |

ChatGPT 광고는 ChatGPT 안에만 나온다. 외부 앱용 SDK가 없어 넣을 수 없다 (2026-12-28 확인). 다른 광고 회사는 AdMob 미디에이션으로 붙인다. 이때도 가족 정책 인증을 받은 SDK만 쓸 수 있다.

## 출시 전에 할 일

1. 앱 ID는 `com.wack2.sevenprincessmatch`로 확정 (12-28). 스토어에 올리면 바꿀 수 없다
2. AdMob ID 교체 (12-29 완료)
3. Play 콘솔의 대상 연령에서 6~8세 이상 구간을 모두 고르고 가족 정책 설문 작성. 7세부터 시작하는 구간은 없다
4. 개인정보처리방침(`docs/privacy.html`, 시행일 2026-12-30)를 웹에 올려 주소를 등록. 광고 SDK, 저장 정보, 백업 설정이 바뀌면 이 문서도 고친다. Play 콘솔의 데이터 보안과 광고 포함 여부 작성
5. `npm run app:aab`로 만든 파일을 Play 콘솔에 올린다. 올릴 때마다 `package.json` 버전을 올려야 한다

## 업로드 키

`upload.jks`와 `keystore.properties`를 `android/`에 두면 릴리스가 자동으로 서명된다. 둘 다 저장소에 올라가지 않으며 사용자가 따로 보관한다. 새 환경에서 AAB를 만들려면 이 두 파일이 필요하다. 잃어버리면 Play 콘솔에서 업로드 키 재설정을 요청한다 (Play 앱 서명 사용 시).
