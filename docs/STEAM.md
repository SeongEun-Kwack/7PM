# Steam (Electron) 빌드 가이드

Electron 셸(`desktop/`) + steamworks.js. 웹 코드는 `dist/`(오프라인, `npm run build:app`)를 `app://game/` 프로토콜로 서빙한다.
가로 레이아웃은 창 비율 ≥ 1.2 면 자동 적용(기본 1600x900, 최소 1280x720).

버전: electron 45.8.1, electron-builder 26.18.0, steamworks.js 0.4.0 (모두 고정).
`ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm install` 로 바이너리 다운로드를 건너뛸 수 있다(네트워크 제한 시). 실행 전엔 `node node_modules/electron/install.js`.

## 로컬 실행 / 빌드
- 실행: `npm run desktop:dev` (Steam 클라이언트가 켜져 있으면 오버레이·업적 동작, 없으면 로그만 남기고 Steam 없이 실행)
- 빌드: `npm run desktop:dist` → `release/win-unpacked/`, `release/linux-unpacked/` (Windows 빌드는 Windows 러너/PC 권장 — CI 사용)
- 단축키: F11 / Alt+Enter 전체화면, Esc = 모달 닫기 → 런에서 타이틀 확인 → 타이틀에서 종료 확인. 창이 포커스를 잃으면 일시정지.
- 창 크기·전체화면은 `userData/settings.json` 에 기억.
- App ID: 환경변수 `STEAM_APP_ID` > `desktop/steam_appid.txt` > 480(Spacewar). **`steam_appid.txt`(480)는 개발용**이다. 릴리스 depot 에서는 제외(`depot_*.vdf` 의 FileExclusion)하고, 실제 App ID 가 정해지면 파일 내용을 바꾸거나 Steam 으로 실행한다.

## 세이브 / Steam Auto-Cloud
세이브 파일: `<userData>/save/7pm-save.json` (키-값 JSON, tmp+rename 원자적 쓰기, 300ms 디바운스).
Steamworks → Application → Cloud → Auto-Cloud 에 루트 경로를 추가한다.
- Windows: `%APPDATA%/7 Princess Match/save/` (Root: WinAppDataRoaming, Subdir `7 Princess Match/save`, Pattern `*.json`)
- Linux: `~/.config/7 Princess Match/save/` (Root: LinuxXdgConfigHome)
- 첫 실행 시 localStorage 에 기존 기록이 있으면 1회 이전한다.
- 바이트/파일 수 쿼터는 작은 JSON 한 개라 충분.

## SteamPipe 업로드
1. Steamworks 에서 App ID·Depot ID(Windows, Linux) 생성, 위 CI 아티팩트 또는 로컬 빌드를 `release/` 에 둔다.
2. `desktop/steam/*.vdf` 의 `YOUR_*` 자리표시자를 채운다.
3. `steamcmd +login <계정> +run_app_build desktop/steam/app_build.vdf +quit`
4. 처음엔 `setlive` 를 비워 두고(비공개 업로드), Steamworks 에서 beta 브랜치에 수동으로 올려 검증한다.
5. 실행 옵션(Launch Options): Windows `7 Princess Match.exe`, Linux `7-princess-match` (빌드 산출물의 실제 이름 확인).

## 업적 (Steamworks → Achievements 에 API 이름 그대로 등록)
`src/platform/achievements.js` 의 `unlock(id)` 가 호출한다. 해금 기록은 `spm.ach.<id>` 로 저장해 중복 호출을 막는다.

| API 이름 | 표시 이름 | 설명 | 시점 |
|---|---|---|---|
| FIRST_WIN | 첫 승리 | 처음으로 전투에서 승리했다. | 전투 승리 |
| STAR_1 | 별이 되다 | 카드를 ★ 진화시켰다. | 별 진화 |
| MATCH_LV5 | 갈고닦은 솜씨 | 카드를 5레벨까지 올렸다. | 레벨업 |
| ENDLESS | 끝나지 않는 무도회 | 엔들리스 모드에 들어갔다. | 엔들리스 계속 |
| CORONATION_WEALTH | 부의 대관식 | 아우렐리아로 대관식을 완수했다. | 최종일 승리 |
| CORONATION_HONOR | 명예의 대관식 | 발레리아로 대관식을 완수했다. | 〃 |
| CORONATION_BEAUTY | 아름다움의 대관식 | 로잘린으로 대관식을 완수했다. | 〃 |
| CORONATION_HOLINESS | 성스러움의 대관식 | 셀레스트로 대관식을 완수했다. | 〃 |
| CORONATION_WISDOM | 현명함의 대관식 | 미네르바로 대관식을 완수했다. | 〃 |
| CORONATION_WICKEDNESS | 사악함의 대관식 | 모르가나로 대관식을 완수했다. | 〃 |
| CORONATION_FREEDOM | 자유의 대관식 | 리베르타로 대관식을 완수했다. | 〃 |

(Steamworks 개발 중에는 App ID 480 에 업적이 없어 `unlock` 은 false 를 반환할 뿐 오류는 없다.)

## Steam Deck
- Linux 빌드(`linux-unpacked`)를 Proton 없이 네이티브로 올린다. 기본 창 1600x900 은 Deck 에서 전체화면 1280x800(비율 1.6 → 가로 레이아웃)으로 열린다.
- `--no-sandbox` 가 필요한 환경이 있으면 Launch Options 에 추가(chrome-sandbox SUID 문제).
- 컨트롤러 전용 플레이는 아직 없음(TODO S5).

## TODO
- S5 키보드/게임패드 입력 계층 (마우스 없이 1런 완주)
- S6 설정 메뉴(해상도·전체화면·음량·배속)
- 아이콘(`build.win.icon` / `build.linux.icon`), 실제 appId/App ID 확정, Windows 코드서명(선택)
- Steam 클라이언트·Windows 실기 검증
