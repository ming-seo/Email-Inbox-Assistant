import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, mkdir, rename, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { answerChat, chatRecords, validateRequest } from '../server/chat.mjs';
import { analyzeWithSchool, validateAnalyzeRequest } from '../server/analyze.mjs';

/** 메일 분석은 익스텐션이 여러 묶음을 동시에 보낸다. 챗봇과 따로 세어 동시에 이만큼까지 받는다. */
const MAX_ANALYZE = 3;

export async function createLauncher({ port = 8787, configPath, answer = answerChat, analyze = analyzeWithSchool, onQuit = () => {} }) {
  const token = randomBytes(32).toString('hex');
  const origin = `http://127.0.0.1:${port}`;
  let apiKey = '', running = false, busy = false, analyzing = 0;
  // 저장된 키가 있으면 바로 시작한다. 키는 등록할 때 이미 학교 AI로 확인했다.
  try { const saved = JSON.parse(await readFile(configPath, 'utf8')); if (typeof saved.apiKey === 'string') { apiKey = saved.apiKey; running = Boolean(apiKey); } }
  catch (e) { if (e.code !== 'ENOENT') throw new Error('저장된 설정을 읽지 못했습니다. 설정 파일 권한을 확인하세요.'); }
  const send = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
  const status = () => ({ ok: true, app: 'hci-chatbot-launcher', configured: Boolean(apiKey) && running, keySaved: Boolean(apiKey), running });
  const auth = req => {
    const actual = Buffer.from(req.headers.authorization || ''); const expected = Buffer.from(`Bearer ${token}`);
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  };
  async function json(req, max) {
    if (!req.headers['content-type']?.startsWith('application/json')) throw Object.assign(new Error('JSON 요청만 지원합니다.'), { status: 415 });
    const chunks = []; let size = 0;
    for await (const chunk of req) { size += chunk.length; if (size > max) throw Object.assign(new Error('요청 데이터가 너무 큽니다.'), { status: 413 }); chunks.push(chunk); }
    try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { throw Object.assign(new Error('잘못된 요청 형식입니다.'), { status: 400 }); }
  }
  async function save(key) {
    await mkdir(dirname(configPath), { recursive: true, mode: 0o700 });
    const temp = `${configPath}.${randomBytes(6).toString('hex')}.tmp`;
    try { await writeFile(temp, JSON.stringify({ apiKey: key }), { mode: 0o600, flag: 'wx' }); await rename(temp, configPath); }
    finally { await unlink(temp).catch(() => {}); }
  }
  /** 키를 학교 AI로 확인한 뒤 저장하고 시작한다. */
  async function start(res, requested) {
    const key = typeof requested === 'string' && requested.trim() ? requested.trim() : apiKey;
    if (!key || key.length > 4096 || /\s/.test(key)) return send(res, 400, { error: '학교에서 발급받은 API 키를 입력하세요.' });
    // Verify the actual provider before persisting a new key or enabling chat.
    await answer({ messages: [{ role: 'user', content: '연결 확인입니다. OK라고만 답하세요.' }], emails: [], timezone: 'Asia/Seoul' }, { apiKey: key, provider: 'postech', model: 'gpt-6.1-sol' });
    await save(key); apiKey = key; running = true;
    return send(res, 200, { ...status(), message: '학교 AI 연결 성공. Outlook에서 질문하세요.' });
  }
  const server = createServer(async (req, res) => {
    if (req.headers.host !== `127.0.0.1:${port}`) return send(res, 403, { error: '허용되지 않은 호스트입니다.' });
    const requestOrigin = req.headers.origin;
    const extension = /^chrome-extension:\/\/[a-p]{32}$/.test(requestOrigin || '');
    if (requestOrigin && requestOrigin !== origin && !extension) return send(res, 403, { error: '허용되지 않은 출처입니다.' });
    if (requestOrigin) { res.setHeader('Access-Control-Allow-Origin', requestOrigin); res.setHeader('Vary', 'Origin'); }
    res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization'); res.writeHead(204); res.end(); return;
    }
    if (req.method === 'GET' && req.url === '/health') return send(res, 200, status());
    const assets = { '/': ['index.html', 'text/html'], '/app.js': ['app.js', 'text/javascript'], '/style.css': ['style.css', 'text/css'] };
    if (req.method === 'GET' && assets[req.url]) {
      const [name, type] = assets[req.url];
      res.writeHead(200, { 'Content-Type': `${type}; charset=utf-8`, 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'" });
      return res.end(await readFile(join(fileURLToPath(new URL('./public/', import.meta.url)), name)));
    }
    if (req.method === 'POST' && req.url === '/analyze') {
      // 우선순위·할 일 분석. 챗봇 답변을 막지 않도록 busy와 따로 센다.
      if (!running) return send(res, 503, { error: '확장 프로그램 설정에서 학교 API 키를 등록해 주세요.' });
      if (analyzing >= MAX_ANALYZE) return send(res, 429, { error: '분석 요청이 많습니다. 잠시 후 다시 시도하세요.' });
      analyzing++;
      try {
        const data = await json(req, 512000);
        let body;
        try { body = validateAnalyzeRequest(data); } catch (e) { return send(res, 400, { error: e.message }); }
        return send(res, 200, await analyze(body, { apiKey, model: 'gpt-6.1-sol' }));
      } catch (e) { return send(res, e.status || 502, { error: e.name === 'TimeoutError' ? '연결 시간이 초과되었습니다. 다시 시도하세요.' : e.message }); }
      finally { analyzing--; }
    }
    if (req.method !== 'POST' || !['/chat','/control','/setup'].includes(req.url)) return send(res, 404, { error: 'Not found' });
    if (req.url === '/control' && (!auth(req) || extension || (requestOrigin && requestOrigin !== origin))) return send(res, 403, { error: '시작 프로그램에서 열린 설정 화면을 사용하세요.' });
    if (busy) return send(res, 429, { error: '이전 요청을 처리 중입니다. 잠시 후 다시 시도하세요.' });
    busy = true;
    try {
      const data = await json(req, req.url === '/chat' ? 512000 : 8192);
      // 익스텐션 설정 화면에서 키를 등록한다. 키를 읽거나 지우는 동작은 없고, 학교 AI가 받아들이는 키만 저장된다.
      if (req.url === '/setup') {
        if (!extension) return send(res, 403, { error: '확장 프로그램 설정 화면에서 등록하세요.' });
        return await start(res, typeof data.apiKey === 'string' ? data.apiKey : '');
      }
      if (req.url === '/control') {
        if (data.action === 'start') return await start(res, data.apiKey);
        if (data.action === 'stop') { running = false; return send(res, 200, status()); }
        if (data.action === 'delete') { await unlink(configPath).catch(e => { if (e.code !== 'ENOENT') throw e; }); apiKey = ''; running = false; return send(res, 200, status()); }
        if (data.action === 'quit') { running = false; send(res, 200, { message: '프로그램을 종료했습니다. 이 창을 닫아도 됩니다.' }); server.close(); setTimeout(onQuit, 100).unref(); return; }
        return send(res, 400, { error: '지원하지 않는 동작입니다.' });
      }
      if (!running) return send(res, 503, { error: '확장 프로그램 설정에서 학교 API 키를 등록해 주세요.' });
      let body;
      try { body = validateRequest(data); } catch (e) { return send(res, 400, { error: e.message }); }
      body.emails = chatRecords(body.emails);
      const result = await answer(body, { apiKey, provider: 'postech', model: 'gpt-6.1-sol' });
      return send(res, 200, { ...result, total: body.emails.length, included: body.emails.length });
    } catch (e) { send(res, e.status || 502, { error: e.name === 'TimeoutError' ? '연결 시간이 초과되었습니다. 다시 시도하세요.' : e.code ? '설정을 저장하거나 읽지 못했습니다. 사용자 폴더 권한을 확인하세요.' : e.message }); }
    finally { busy = false; }
  });
  // 메일 분석은 학교 AI 응답이 길어 챗봇보다 오래 걸릴 수 있다.
  server.requestTimeout = 100000;
  return { server, url: `${origin}/#${token}`, keySaved: Boolean(apiKey) };
}
