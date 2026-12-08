import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

test('real HTTP server: health, validation, origin protection and missing key', async () => {
  const child = spawn(process.execPath, ['index.mjs'], { cwd: new URL('../', import.meta.url), env: { ...process.env, PORT: '18787', OPENAI_API_KEY: '' }, stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    await Promise.race([once(child.stdout, 'data'), once(child, 'exit').then(() => { throw new Error('Server failed to start'); }), new Promise((_, reject) => { const timer = setTimeout(() => reject(new Error('Server startup timeout')), 5000); timer.unref(); })]);
    const base = 'http://127.0.0.1:18787';
    assert.deepEqual(await (await fetch(base + '/health')).json(), { ok: true, configured: false });
    const request = (body, headers = {}) => fetch(base + '/chat', { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
    assert.equal((await request({}, { Origin: 'https://example.com' })).status, 403);
    assert.equal((await request({})).status, 400);
    const res = await request({ messages: [{ role: 'user', content: '할 일?' }], emails: [], timezone: 'Asia/Seoul' }, { Origin: 'chrome-extension://' + 'a'.repeat(32) });
    assert.equal(res.status, 502);
    assert.match((await res.json()).error, /OPENAI_API_KEY/);
  } finally { if (child.exitCode === null && child.signalCode === null) { child.kill(); await once(child, 'exit'); } }
});

