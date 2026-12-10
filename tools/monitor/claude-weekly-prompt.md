<!-- 예약 작업 jamschool-claude-weekly(매주 월 11:30)의 지시문. 2026-12-10 등록. 고치면 예약 작업 SKILL.md 도 같이 고친다. -->
잠스쿨(jamschool.kr) Claude 답변 노출 주 1회 측정. 재현이 2026-12-10에 지시한 작업이다: 측정용 자동 브라우저의 claude.ai 캡처가 확인 화면에 막혀, Claude는 사용자 크롬의 claude.ai 에 주 1회 직접 묻는다(측정\.env 에 ANTHROPIC_API_KEY 가 없어 API 측정은 안 돎). 질문하지 말고 아래를 하고, 한국어 10줄 안팎으로 보고한다.

작업 폴더(Bash): `cd "/c/Users/user/Desktop/AEO&GEO/1. 제작 진행건/3. 잠스쿨/jamschool-site"`
저장 폴더: `C:/Users/user/Desktop/AEO&GEO/1. 제작 진행건/3. 잠스쿨/측정/AI검색/DATE/` (없으면 만든다)

하지 않는 것: 로그인·비밀번호 입력, API 키·토큰을 묻거나 파일에 적기, claude.ai 계정 설정 변경, 확인 화면(캡차·Cloudflare) 우회, 사이트 소스 수정·git 커밋·푸시, 지난 날짜 측정 파일 삭제·덮어쓰기. 사용자의 다른 탭은 건드리지 않고 내가 연 탭만 닫는다. 쿠키 배너는 필수 쿠키만 고른다.

1. 한국 날짜: `node -e "console.log(new Date().toLocaleString('sv-SE',{timeZone:'Asia/Seoul'}).slice(0,10))"` → DATE. 저장 폴더에 claude_*.txt 가 12개 다 있으면 4단계로 건너뛴다.
2. 질문 목록: `node -e "const q=require('./tools/monitor/queries.json').queries.filter(x=>x.chat);console.log(JSON.stringify(q.map(x=>({q:x.q,ask:x.ask}))))"` (12개). 파일 이름: q 에서 영문·숫자·밑줄·한글이 아닌 글자 덩어리를 '_' 하나로 바꾸고 앞뒤 '_' 를 뗀 것 → `claude_<이름>`. 예) "잠스쿨 3단 접이식 매트리스" → claude_잠스쿨_3단_접이식_매트리스
3. 직접 질문(사용자 크롬, Claude in Chrome)
   - ToolSearch 한 번: `select:mcp__claude-in-chrome__tabs_context_mcp,mcp__claude-in-chrome__tabs_create_mcp,mcp__claude-in-chrome__navigate,mcp__claude-in-chrome__computer,mcp__claude-in-chrome__javascript_tool,mcp__claude-in-chrome__browser_batch,mcp__claude-in-chrome__tabs_close_mcp`
   - 확장이 연결 안 돼 있으면(한 번 다시 시도 후에도) 측정하지 말고 "크롬 미연결로 Claude 측정 못 함"으로 보고하고 끝낸다.
   - 처음 한 번 tabs_create_mcp 로 새 탭을 만들고 이후 같은 탭을 쓴다. 질문마다:
     a. `https://claude.ai/new?incognito` 로 이동(임시 채팅 — 기록·메모리 안 남음). 이전 질문 대화가 그대로 보이면 오른쪽 위 X(임시 채팅 끝내기)를 누르고 `https://claude.ai/new` 로 이동한 뒤 오른쪽 위 유령 모양 버튼으로 임시 채팅을 켠다. 로그인 화면이면 멈추고 "claude.ai 로그인 필요"로 보고. 확인 화면이면 멈추고 남은 질문을 건너뛴다.
     b. 입력창(`div[contenteditable="true"]`)을 눌러 ask 를 그대로 입력하고 Return 으로 보낸다. 다른 말은 덧붙이지 않는다. 웹 검색은 자동으로 켜진다(답변에 '웹 검색함'이 보임). 설정은 바꾸지 않는다.
     c. 답변이 끝날 때까지 기다린다: 10초 간격으로 마지막 `[data-is-streaming]` 요소의 속성이 "false" 가 될 때까지(최대 3분).
     d. javascript 로 마지막 `[data-is-streaming]` 요소의 링크(a[href], claude.ai·anthropic.com 제외, 주소 중복 제거)의 `텍스트 주소` 목록과 잠스쿨 언급 수를 읽고, 잠스쿨 문장이 있으면 scrollIntoView 한 다음 computer screenshot 을 찍는다. 본문 innerText 는 결과가 2,000자 안팎에서 잘리므로 `.slice(0,1100)`, `.slice(1100,2200)` … 처럼 나눠 읽는다.
     e. 저장(Write): `claude_<이름>.txt` — 첫 줄 `질문: <ask>`, 빈 줄, 답변 본문, 빈 줄, `[출처]` 한 줄, 그 아래 `1. 제목 주소` 형식으로 한 줄에 하나(링크가 없으면 `(답변에 출처 링크 없음)`). 스크린샷은 결과에 나온 tool-results 의 `mcp-claude-in-chrome-blob-*.jpg` 파일을 `claude_<이름>.jpg` 로 복사한다.
     f. 한 질문이 실패하면 그 질문만 건너뛰고 이유를 적어 둔다.
   - 끝나면 만든 탭을 닫는다.
4. 기록: `node tools/monitor/claude-record.mjs --date DATE` (답변을 판정해 측정\AI검색\추이.csv 의 그날 claude·capture 행을 바꿔 쓰고 claude-result.json 을 남김). 이어서 상위 폴더에서 `node "C:/Users/user/Desktop/세느루 DB/saenru-db/kit/saenru.mjs" csv "잠스쿨" "측정\\AI검색\\추이.csv"` 로 db 에 넣는다(토큰 오류가 나면 보고에만 적는다).
5. 보고(10줄 안팎): 측정한 질문 수, 공식 홈(jamschool.kr)이 출처·링크로 나온 질문, 잠스쿨 이름만 나온 질문, 함께 자주 나온 경쟁 브랜드·출처, 지난번 측정(추이.csv 의 이전 claude 날짜) 대비 달라진 점, 건너뛴 질문과 이유. 같은 내용을 상위 폴더 `측정/AI검색/DATE/claude-보고.md` 에 남긴다.
