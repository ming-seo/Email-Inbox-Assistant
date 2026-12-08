# 로컬 챗봇 중계 서버

Node.js 22 이상이 필요합니다. 외부 라이브러리 설치는 필요 없습니다.

루트의 Mac/Windows 실행 스크립트를 사용하거나 `.env.example`을 `.env`로 복사한 뒤 본인 키를 입력하고 `node --env-file=.env index.mjs`를 실행하세요.

학교 AI로 전달하는 헤더는 서버가 직접 구성하며 브라우저의 Origin이나 쿠키를 전달하지 않습니다. `127.0.0.1`에서만 수신하고 일반 웹사이트 출처는 거부합니다. 서버가 실행되는 동안만 챗봇을 사용할 수 있습니다.

검증: `node --test test/chat.test.mjs test/http.test.mjs`
