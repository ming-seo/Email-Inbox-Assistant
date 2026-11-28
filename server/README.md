# server — LLM 프록시 (담당: 윤준호)

LLM API 키를 보관하고, 익스텐션 대신 LLM을 호출하는 작은 서버.

- 익스텐션 코드에는 API 키를 절대 넣지 않는다. 키는 이 폴더의 `.env`에만 둔다 (`.env.example` 참고, `.env`는 커밋 금지).
- 언어/호스팅은 담당자가 정한다.
- 서버가 준비되면 익스텐션 쪽 연결은 `extension/src/background/pipeline.ts`의 `analyze()`를 교체하는 것으로 끝나야 한다. 서버 주소는 `wxt.config.ts`의 `host_permissions`에 추가한다.
