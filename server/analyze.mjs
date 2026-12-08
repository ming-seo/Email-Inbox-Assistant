// 메일 우선순위·할 일 분석 요청을 학교 AI로 전달한다.
// 프롬프트·응답 형식·결과 해석은 익스텐션(extension/src/background/ai-analysis.ts)이 맡고, 여기서는 키를 붙여 전달만 한다.
// 학교 AI가 익스텐션 출처의 요청을 거부해서 챗봇과 같은 로컬 서버를 거친다.
export const SCHOOL_ENDPOINT = 'https://genai.postech.ac.kr/agent/openai_compatible/a1/v1/chat/completions';

const MAX_SYSTEM = 20_000;
const MAX_USER = 200_000;
const MAX_SCHEMA = 20_000;

export function validateAnalyzeRequest(body) {
  if (!body || typeof body.system !== 'string' || !body.system.trim() || body.system.length > MAX_SYSTEM ||
    typeof body.user !== 'string' || !body.user.trim() || body.user.length > MAX_USER ||
    !body.schema || typeof body.schema !== 'object' || Array.isArray(body.schema) || JSON.stringify(body.schema).length > MAX_SCHEMA) {
    throw new Error('분석 요청 형식이 올바르지 않습니다.');
  }
  return { system: body.system, user: body.user, schema: body.schema };
}

/** 학교 AI의 JSON 응답 문자열을 그대로 돌려준다. */
export async function analyzeWithSchool(body, { apiKey, model = 'gpt-6.1-sol', fetchImpl = fetch } = {}) {
  const { system, user, schema } = validateAnalyzeRequest(body);
  if (!apiKey) throw new Error('학교 API 키가 설정되지 않았습니다.');
  const response = await fetchImpl(SCHOOL_ENDPOINT, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(80_000),
    headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
    body: JSON.stringify({
      model, stream: false,
      response_format: { type: 'json_schema', json_schema: { name: 'email_triage', strict: true, schema } },
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }],
    }),
  });
  if (!response.ok) throw new Error(response.status === 429 ? 'AI 사용 한도 또는 요청 한도를 확인해 주세요.' : `AI 분석 요청 실패 (HTTP ${response.status})`);
  const data = await response.json();
  const choice = data.choices?.[0];
  if (choice?.finish_reason !== 'stop' || typeof choice.message?.content !== 'string') throw new Error('AI 분석 응답이 완료되지 않았습니다.');
  return { content: choice.message.content };
}
