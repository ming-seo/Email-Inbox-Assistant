import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createLauncher } from '../service.mjs';
test('first setup, rejected keys, protected controls, preview chat, persistence and removal', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'hci-test-'));
  const port = 18879, base = `http://127.0.0.1:${port}`; const path = join(dir,'settings.json'); let calls = 0;
  const app = await createLauncher({ port, configPath:path, answer:async (body,opts) => {
    calls++; if(opts.apiKey==='bad') throw new Error('AI 요청 실패 (HTTP 403)');
    assert.equal(opts.provider,'postech');
    assert.equal(body.emails[0]?.body,undefined);
    return {answer:'OK',sourceMessageIds:body.emails.map(e=>e.messageId)};
  }});
  app.server.listen(port,'127.0.0.1'); await once(app.server,'listening');
  const post = (route,body,headers={})=>fetch(base+route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
  const token = app.url.split('#')[1]; const auth={Authorization:`Bearer ${token}`,Origin:base};
  try {
    assert.equal((await (await fetch(base+'/health')).json()).configured,false);
    assert.equal((await post('/control',{action:'start',apiKey:'key'})).status,403);
    assert.equal((await post('/control',{action:'start',apiKey:'key'},{...auth,Origin:'https://evil.example'})).status,403);
    assert.equal((await post('/control',{action:'start',apiKey:'key'},{...auth,Origin:'chrome-extension://'+'a'.repeat(32)})).status,403);
    assert.equal(calls,0);
    assert.equal((await post('/control',{action:'start',apiKey:'bad'},auth)).status,502);
    await assert.rejects(readFile(path));
    const start=await post('/control',{action:'start',apiKey:'personal-test-key'},auth);
    assert.equal(start.status,200); assert.equal((await start.json()).running,true);
    assert.equal(JSON.parse(await readFile(path,'utf8')).apiKey,'personal-test-key');
    if(process.platform!=='win32')assert.equal((await stat(path)).mode&0o777,0o600);
    assert.ok(!(await (await fetch(base+'/health')).text()).includes('personal-test-key'));
    const chat=await post('/chat',{messages:[{role:'user',content:'hi'}],emails:[{messageId:'1',subject:'subject',summary:'preview',body:'must not reach AI'}]},{Origin:'chrome-extension://'+'b'.repeat(32)});
    assert.equal(chat.status,200); assert.equal((await chat.json()).answer,'OK');
    await post('/control',{action:'stop'},auth);
    assert.equal((await post('/chat',{})).status,503);
    assert.equal((await post('/control',{action:'start'},auth)).status,200);
    await post('/control',{action:'delete'},auth); await assert.rejects(readFile(path));
    assert.equal((await (await fetch(base+'/health')).json()).keySaved,false);
    assert.equal((await post('/control',{action:'start'},auth)).status,400);
  } finally { await new Promise(r=>app.server.close(r)); await rm(dir,{recursive:true,force:true}); }
});

test('analyze: 시작 전에는 503, 시작 뒤에는 키를 붙여 분석을 전달한다', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'hci-test-'));
  const port = 18880, base = `http://127.0.0.1:${port}`; let seen;
  const app = await createLauncher({ port, configPath: join(dir, 'settings.json'),
    answer: async () => ({ answer: 'OK', sourceMessageIds: [] }),
    analyze: async (body, opts) => { seen = { body, opts }; return { content: '{"results":[]}' }; } });
  app.server.listen(port, '127.0.0.1'); await once(app.server, 'listening');
  const post = (route, body, headers = {}) => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const auth = { Authorization: `Bearer ${app.url.split('#')[1]}`, Origin: base };
  const ext = { Origin: 'chrome-extension://' + 'c'.repeat(32) };
  const req = { system: '규칙', user: '메일', schema: { type: 'object' } };
  try {
    assert.equal((await post('/analyze', req, ext)).status, 503);
    assert.equal((await post('/control', { action: 'start', apiKey: 'personal-test-key' }, auth)).status, 200);
    assert.equal((await post('/analyze', { ...req, system: '' }, ext)).status, 400);
    const res = await post('/analyze', req, ext);
    assert.equal(res.status, 200);
    assert.equal((await res.json()).content, '{"results":[]}');
    assert.equal(seen.opts.apiKey, 'personal-test-key');
    assert.equal((await post('/analyze', req, { Origin: 'https://evil.example' })).status, 403);
  } finally { await new Promise((r) => app.server.close(r)); await rm(dir, { recursive: true, force: true }); }
});

test('setup: 확장 프로그램 설정에서만 키를 등록하고, 저장된 키로 다음 실행에 바로 시작한다', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'hci-test-'));
  const port = 18881, base = `http://127.0.0.1:${port}`; const path = join(dir, 'settings.json');
  const answer = async (body, opts) => { if (opts.apiKey === 'bad') throw new Error('AI 요청 실패 (HTTP 403)'); return { answer: 'OK', sourceMessageIds: [] }; };
  const post = (route, body, headers = {}) => fetch(base + route, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
  const ext = { Origin: 'chrome-extension://' + 'd'.repeat(32) };
  let app = await createLauncher({ port, configPath: path, answer });
  app.server.listen(port, '127.0.0.1'); await once(app.server, 'listening');
  try {
    assert.equal(app.keySaved, false);
    assert.equal((await post('/setup', { apiKey: 'personal-test-key' })).status, 403);
    assert.equal((await post('/setup', { apiKey: 'personal-test-key' }, { Origin: base })).status, 403);
    assert.equal((await post('/setup', { apiKey: 'personal-test-key' }, { Origin: 'https://evil.example' })).status, 403);
    assert.equal((await post('/setup', { apiKey: 'bad' }, ext)).status, 502);
    await assert.rejects(readFile(path));
    const res = await post('/setup', { apiKey: 'personal-test-key' }, ext);
    assert.equal(res.status, 200); const data = await res.json();
    assert.equal(data.configured, true); assert.ok(!JSON.stringify(data).includes('personal-test-key'));
    assert.equal(JSON.parse(await readFile(path, 'utf8')).apiKey, 'personal-test-key');
  } finally { await new Promise((r) => app.server.close(r)); }
  app = await createLauncher({ port, configPath: path, answer });
  app.server.listen(port, '127.0.0.1'); await once(app.server, 'listening');
  try {
    assert.equal(app.keySaved, true);
    assert.equal((await (await fetch(base + '/health')).json()).configured, true);
    assert.equal((await post('/chat', { messages: [{ role: 'user', content: 'hi' }], emails: [] }, ext)).status, 200);
  } finally { await new Promise((r) => app.server.close(r)); await rm(dir, { recursive: true, force: true }); }
});
