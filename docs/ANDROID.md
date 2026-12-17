# Android 빌드 가이드 (Capacitor 8)

appId `com.sevenprincess.match` 는 **임시값**입니다. 스토어에 올리기 전에 `capacitor.config.json`,
`android/app/build.gradle`(applicationId/namespace), `MainActivity.java` 패키지 경로를 함께 바꾸세요.

## 로컬 빌드 (내 PC)
1. 준비: Node 22+, JDK 21, Android Studio(SDK 36 설치). `ANDROID_HOME` 설정.
2. `npm ci`
3. 디버그 APK: `npm run android:debug` → `android/app/build/outputs/apk/debug/app-debug.apk`
4. 기기 설치(USB 디버깅 켠 폰): `adb install -r android/app/build/outputs/apk/debug/app-debug.apk`
5. Android Studio 로 열기: `npx cap open android`
   (웹 코드를 고친 뒤에는 `npm run cap:sync` 로 dist 를 다시 복사)

## 릴리스 키스토어 / AAB
```
keytool -genkeypair -v -keystore release.jks -alias sevenprincess -keyalg RSA -keysize 2048 -validity 10000
```
키스토어와 비밀번호는 **절대 커밋 금지**(분실하면 업데이트 불가, 백업 필수). 로컬 빌드는 `~/.gradle/gradle.properties` 에
```
ANDROID_KEYSTORE_FILE=/절대경로/release.jks
ANDROID_KEYSTORE_PASSWORD=...
ANDROID_KEY_ALIAS=sevenprincess
ANDROID_KEY_PASSWORD=...
```
를 넣고 `npm run android:release` → `android/app/build/outputs/bundle/release/app-release.aab`.

## GitHub Actions
`.github/workflows/android.yml`: 수동 실행(workflow_dispatch) 또는 `v*` 태그 푸시 때 디버그 APK 를 아티팩트로 올립니다.
저장소 Settings → Secrets and variables → Actions 에 아래 4개를 넣으면 서명된 AAB 도 만듭니다.
- `ANDROID_KEYSTORE_BASE64` : `base64 -w0 release.jks` 결과
- `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD`

## 현재 동작
- 세로 고정, 몰입(시스템 바 숨김), 배경 #07030c. 저장은 Preferences(앱 데이터)에 보관.
- 뒤로가기: 모달 닫기 → 런에서는 "타이틀로 돌아갈까요?" 확인 → 타이틀에서는 두 번 눌러 종료.
- 앱이 백그라운드로 가면 렌더/오디오 정지.

## TODO
- 아이콘/스플래시(현재 Capacitor 기본값), 적응형 아이콘
- 태블릿·PC 가로 모드(트랙 B 레이아웃 후 매니페스트 `screenOrientation` 완화)
- Play Console: 개발자 계정, 개인정보처리방침, 데이터 보안 양식, 콘텐츠 등급, 스크린샷
- 실기기 성능 측정(저사양 폰), 필요 시 렌더 resolution 하향
