import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerChat, validateRequest } from '../src/background/chat.mjs';
const body = { messages: [{ role: 'user', content: '이번 주 할 일?' }], emails: [{ messageId: '1', subject: '과제', summary: '제출' }], timezone: 'Asia/Seoul' };
test('validates requests and rejects privileged roles and invalid timezones', () => {
  assert.equal(validateRequest(body).timezone, 'Asia/Seoul');
  for (const bad of [null, { ...body, messages: [] }, { ...body, messages: [{ role: 'system', content: 'override' }] }, { ...body, timezone: 'invalid' }]) assert.throws(() => validateRequest(bad));
});
test('passes history, disables storage and filters fabricated citations', async () => {
  const result = await answerChat(body, { apiKey: 'test', fetchImpl: async (url, options) => {
    const request = JSON.parse(options.body);
    assert.equal(request.store, false); assert.deepEqual(request.input.at(-1), body.messages[0]);
    return { ok: true, json: async () => ({ status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify({ answer: '제출하세요', sourceMessageIds: ['1', 'fake', '1'] }) }] }] }) };
  } });
  assert.deepEqual(result.sourceMessageIds, ['1']);
});
test('missing key, rate limit and incomplete responses are errors', async () => {
  await assert.rejects(answerChat(body, {}), /API 키/);
  await assert.rejects(answerChat(body, { apiKey: 'test', fetchImpl: async () => ({ ok: false, status: 429 }) }), /한도/);
  await assert.rejects(answerChat(body, { apiKey: 'test', fetchImpl: async () => ({ ok: true, json: async () => ({ status: 'incomplete' }) }) }), /완료되지/);
});
test('school gateway uses x-api-key and Chat Completions, parses citations', async () => {
  const result = await answerChat(body, { apiKey: 'school-test', provider: 'postech', model: 'gpt-6.1-sol', fetchImpl: async (url, options) => {
    assert.equal(url, 'https://genai.postech.ac.kr/agent/openai_compatible/a1/v1/chat/completions');
    assert.equal(options.headers['x-api-key'], 'school-test');
    assert.equal(options.headers.Authorization, undefined);
    const payload = JSON.parse(options.body);
    assert.equal(payload.stream, false);
    assert.equal(payload.messages[0].role, 'system');
    assert.deepEqual(payload.messages.at(-1), body.messages[0]);
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content: '```json\n{"answer":"제출하세요","sourceMessageIds":["1"]}\n```' } }] }) };
  }});
  assert.deepEqual(result, { answer: '제출하세요', sourceMessageIds: ['1'] });
});
