# 던전 보스러쉬 — 작업 규칙

saaskr 게임 어워드 출품작. 탑뷰 픽셀 보스러쉬, 캔버스 + 순수 JS (빌드 없음), Vercel 정적 배포.

## 역할
- 보스 패턴 설계, 플레이 테스트, 수치 조정은 사용자가 한다. 코드 작성은 AI가 한다.
- 사용자는 보스 패턴 코드를 한 줄씩 설명할 수 있어야 한다. 보스를 하나 끝낼 때마다 패턴 코드 설명을 같이 준다.

## 코드
- 게임 수치는 전부 `src/data.js` 한 곳에 둔다 (SSOT). 다른 파일에 숫자를 박지 않는다.
- 남의 그림·소리·캐릭터는 쓰지 않는다. 픽셀 그림은 `src/sprites.js`에 글자 지도로 직접 그린다.
- 보스 이름: 땅 골렘, 바람 정령, 불 악마, 전기 마법사, 검사.
- 보스 공격은 `src/patterns.js`의 함수를 조합해 만든다 (마지막 보스가 앞 보스 패턴을 재사용).
- 모든 보스 공격은 바닥에 빨간 예고를 먼저 보여 준다.

## Git
- `main`에 직접 push하지 않는다. 기능마다 브랜치 → PR → merge 커밋으로 병합한다.
  - 보스는 `boss/<이름>` 브랜치, 보스마다 이슈 하나 (PR에 `Closes #n`).
  - 그 밖에 `feat/…`, `fix/…`, `test/…`, `docs/…`.
- 커밋 메시지는 Conventional Commits 형식: `feat:` `fix:` `test:` `docs:` `refactor:` `chore:` 접두어 + 요약, 빈 줄, 본문(무엇을, 왜). 한국어.
- 커밋 메시지에 `Claude-Session:` 줄을 절대 넣지 않는다 (`.claude/settings.json`의 `attribution.sessionUrl: false` 유지).
- README는 사용자가 직접 쓴다. 만들거나 고치지 않는다.

## QA
- 기능을 추가하거나 바꾸면 `docs/test-cases.md`에 테스트 케이스를 추가·갱신한다 (ID, 사전 조건, 절차, 기대 결과, 자동화, 결과).
- 버그는 `.github/ISSUE_TEMPLATE/bug_report.md` 양식으로 이슈를 만든다. 재현 테스트가 실패하는 것을 먼저 확인하고 고친 뒤, PR에 `Fixes #n`을 붙인다.
- PR 전에 둘 다 통과시킨다:
  - `npm test`: 단위 테스트 (node --test, `test/`)
  - `npm run test:e2e`: Playwright E2E (`e2e/`, 설치된 Edge 사용, 주소에 `?e2e`를 붙이면 `window.__game`으로 상태를 읽음)
- 특정 보스부터 테스트하려면 주소에 `?boss=<id>`를 붙인다 (`BOSS_ORDER`의 id, 예: `?boss=wind`).
- E2E에서 시간을 고정값으로 기다리지 말고 `waitForFunction`으로 조건을 기다린다.

## 범위
- 꼭: 플레이어, 땅 골렘, 바람 정령, 불 악마, 업그레이드 3택1, 일반/하드코어 모드, 보물방 엔딩.
- 여유 있으면: 전기 마법사, 검사.
- 마감: 12/19 저녁 Vercel 배포 후 saaskr 제출 (닉네임 RiverPark).
