# 학교 AI 호출 모듈

로컬 서버(`launcher/`)가 불러 쓰는 모듈입니다. 따로 실행하지 않습니다.

- `chat.mjs` — 챗봇 질문을 검증하고 학교 AI로 답변을 받습니다. AI에 보낼 메일 기록은 `chatRecords`로 필요한 필드만 남깁니다.
- `analyze.mjs` — 확장 프로그램의 우선순위·할 일 분석 요청을 학교 AI로 전달합니다.

학교 AI로 가는 헤더는 서버가 직접 구성하며 브라우저의 Origin이나 쿠키를 전달하지 않습니다.

테스트(저장소 루트에서): `node --test server/test/chat.test.mjs server/test/analyze.test.mjs`
