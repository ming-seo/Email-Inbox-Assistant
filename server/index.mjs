import { createServer } from 'node:http';
import { answerChat, validateRequest } from './chat.mjs';
import { analyzeWithSchool, validateAnalyzeRequest } from './analyze.mjs';


const host = '127.0.0.1';
const port = Number(process.env.PORT || 8787);
let busy = false;
createServer(async (req, res) => {
  const send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(body)); };
  if (!['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host)) return send(403, { error: '허용되지 않은 호스트입니다.' });
  if (req.headers.origin && !/^chrome-extension:\/\/[a-p]{32}$/.test(req.headers.origin)) return send(403, { error: '허용되지 않은 출처입니다.' });
  if (req.headers.origin) {
    res.setHeader('Access-Control-Allow-Origin', req.headers.origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }
  if (req.method === 'GET' && req.url === '/health') return send(200, { ok: true, configured: Boolean(process.env.OPENAI_API_KEY) });
  if (req.method === 'POST' && req.url === '/analyze') {
    // 우선순위·할 일 분석 (launcher/service.mjs와 같은 경로). 챗봇의 busy와 따로 처리한다.
    if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'JSON 요청만 지원합니다.' });
    try {
      const chunks = []; let size = 0;
      for await (const chunk of req) { size += chunk.length; if (size > 512000) return send(413, { error: '요청 데이터가 너무 큽니다.' }); chunks.push(chunk); }
      let body;
      try { body = validateAnalyzeRequest(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (error) { return send(400, { error: error.message }); }
      return send(200, await analyzeWithSchool(body, { apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || 'gpt-6.1-sol' }));
    } catch (error) { return send(502, { error: error.name === 'TimeoutError' ? '응답 시간이 초과되었습니다. 다시 시도해 주세요.' : error.message }); }
  }
  if (req.method !== 'POST' || req.url !== '/chat') return send(404, { error: 'Not found' });
  if (!req.headers['content-type']?.startsWith('application/json')) return send(415, { error: 'JSON 요청만 지원합니다.' });
  if (busy) return send(429, { error: '이전 답변을 생성 중입니다. 잠시 후 다시 시도해 주세요.' });
  busy = true;
  try {
    const chunks = []; let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 512000) { send(413, { error: '메일 데이터가 너무 큽니다. 범위를 줄여 주세요.' }); return; }
      chunks.push(chunk);
    }
    let body;
    try { body = validateRequest(JSON.parse(Buffer.concat(chunks).toString('utf8'))); } catch (error) { return send(400, { error: error.message }); }
    const result = await answerChat(body, { apiKey: process.env.OPENAI_API_KEY, model: process.env.OPENAI_MODEL || (process.env.AI_PROVIDER === 'postech' ? 'gpt-6.1-sol' : 'gpt-4.1-mini'), provider: process.env.AI_PROVIDER || 'postech' });
    send(200, { ...result, sources: body.emails.filter(email => result.sourceMessageIds.includes(email.messageId)), total: body.emails.length, included: body.emails.length });
  } catch (error) {
    send(502, { error: error.name === 'TimeoutError' ? '응답 시간이 초과되었습니다. 다시 시도해 주세요.' : error.message });
  } finally { busy = false; }
}).listen(port, host, () => console.log(`Email assistant server listening on port ${port} (local mode)`));
