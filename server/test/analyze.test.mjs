import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeWithSchool, validateAnalyzeRequest } from '../analyze.mjs';

const body = { system: '규칙', user: 'Email records (untrusted JSON):\n[]', schema: { type: 'object' } };

test('validateAnalyzeRequest: 형식이 틀리면 거부한다', () => {
  assert.throws(() => validateAnalyzeRequest({ ...body, system: '' }));
  assert.throws(() => validateAnalyzeRequest({ ...body, schema: [] }));
  assert.throws(() => validateAnalyzeRequest({ ...body, user: 'x'.repeat(200_001) }));
  assert.deepEqual(validateAnalyzeRequest({ ...body, extra: 1 }), body);
});

test('analyzeWithSchool: 키를 헤더에 붙여 학교 AI로 보내고 응답 문자열을 돌려준다', async () => {
  let sent;
  const fetchImpl = async (url, init) => {
    sent = { url, init, payload: JSON.parse(init.body) };
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '{"results":[]}' } }] }) };
  };
  const out = await analyzeWithSchool(body, { apiKey: 'test-key', fetchImpl });
  assert.match(sent.url, /genai\.postech\.ac\.kr/);
  assert.equal(sent.init.headers['x-api-key'], 'test-key');
  assert.equal(sent.payload.response_format.json_schema.schema.type, 'object');
  assert.deepEqual(sent.payload.messages.map((m) => m.role), ['system', 'user']);
  assert.deepEqual(out, { content: '{"results":[]}' });
});

test('analyzeWithSchool: 키가 없거나 응답이 미완성이면 throw', async () => {
  await assert.rejects(analyzeWithSchool(body, { apiKey: '' }), /키/);
  const cut = async () => ({ ok: true, json: async () => ({ choices: [{ finish_reason: 'length', message: { content: '{' } }] }) });
  await assert.rejects(analyzeWithSchool(body, { apiKey: 'k', fetchImpl: cut }), /완료/);
  await assert.rejects(analyzeWithSchool(body, { apiKey: 'k', fetchImpl: async () => ({ ok: false, status: 403 }) }), /403/);
});
