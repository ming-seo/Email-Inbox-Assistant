import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerChat, chatRecords, validateRequest } from '../chat.mjs';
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
  await assert.rejects(answerChat(body, {}), /OPENAI_API_KEY/);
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
test('accepts up to 300 analyzed records and keeps only safe fields', () => {
  const many = Array.from({ length: 300 }, (_, i) => ({ messageId: String(i), subject: 's', summary: 'p' }));
  assert.doesNotThrow(() => validateRequest({ ...body, emails: many }));
  assert.throws(() => validateRequest({ ...body, emails: [...many, many[0]] }));
  const [analyzed, preview] = chatRecords([
    { messageId: 'a', subject: '과제', sender: '교수', receivedAt: '2026-12-01T00:00:00Z', summary: '제출', body: 'secret', model: 'ai-v5',
      priority: { level: 'high', reason: '마감 임박' }, actionItems: [{ id: 'x', task: '보고서 제출', due: '2026-12-12T14:59:00Z', status: 'done', evidence: 'e' }] },
    { messageId: 'b', subject: '공지', summary: '미리보기', model: 'outlook-preview', actionItems: [{ task: 'should drop' }] },
  ]);
  assert.equal(analyzed.body, undefined);
  assert.deepEqual(analyzed.priority, { level: 'high', reason: '마감 임박' });
  assert.deepEqual(analyzed.actionItems, [{ task: '보고서 제출', due: '2026-12-12T14:59:00Z', status: 'done' }]);
  assert.equal(analyzed.model, 'analyzed');
  assert.deepEqual(preview.actionItems, []); assert.equal(preview.priority, undefined); assert.equal(preview.model, 'outlook-preview');
});
