import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeBatchWithSchool as analyzeBatchWithAI, parseDue, toAnalyses } from '../src/background/ai-analysis.ts';

// 가짜 메일 (실제 메일 내용 아님)
const emails = [
  { messageId: 'm1', sender: '김교수', senderAddress: 'prof@example.ac.kr', subject: '과제 3 안내', preview: '12/20까지 제출 바랍니다.', receivedText: '', receivedAt: '2026-12-08T01:00:00.000Z' },
  { messageId: 'm2', sender: '학생지원팀', subject: '[공지] 겨울 행사', preview: '많은 참여 바랍니다.', receivedText: '' },
];
const now = new Date(2026, 11, 8, 12, 0);

test('parseDue: 날짜만 있으면 그날 23:59, 형식이 틀리면 null', () => {
  assert.equal(new Date(parseDue('2026-12-20')).getHours(), 23);
  assert.equal(new Date(parseDue('2026-12-20T14:30')).getMinutes(), 30);
  assert.equal(parseDue('12월 20일'), null);
  assert.equal(parseDue('2026-02-31'), null);
  assert.equal(parseDue(null), null);
});

test('toAnalyses: 결과를 EmailAnalysis로 바꾸고 모르는 id·잘못된 등급·지난 기한은 버린다', () => {
  const out = toAnalyses({ results: [
    { messageId: 'm1', priority: 'high', reason: '과제 제출', summary: '과제 3 제출 안내', tasks: [
      { task: '과제 3 제출하기', due: '2026-12-20' },
      { task: '지난 일', due: '2026-12-01' },
    ] },
    { messageId: 'm2', priority: 'urgent', reason: '', summary: '', tasks: [] },
    { messageId: 'unknown', priority: 'low', reason: '', summary: '', tasks: [] },
  ] }, emails, now);
  assert.equal(out.length, 1);
  assert.equal(out[0].priority.level, 'high');
  assert.equal(out[0].model, 'ai-v5');
  assert.deepEqual(out[0].actionItems.map((a) => a.task), ['과제 3 제출하기']);
  assert.equal(out[0].actionItems[0].sourceMessageId, 'm1');
  assert.equal(out[0].actionItems[0].status, 'not_started');
});

test('analyzeBatchWithAI: 키를 헤더로 보내고 응답 JSON을 읽는다', async () => {
  let sent;
  const fetchImpl = async (url, init) => {
    sent = { url, init };
    const content = JSON.stringify({ results: [{ messageId: 'm2', priority: 'low', reason: '공지', summary: '행사 안내', tasks: [] }] });
    return { ok: true, json: async () => ({ choices: [{ finish_reason: 'stop', message: { content } }] }) };
  };
  const out = await analyzeBatchWithAI(emails, 'test-key', fetchImpl);
  assert.equal(sent.init.headers['x-api-key'], 'test-key');
  assert.match(sent.url, /genai\.postech\.ac\.kr/);
  assert.equal(out.length, 1);
  assert.equal(out[0].actionItems.length, 0);
});

test('analyzeBatchWithAI: HTTP 오류면 throw', async () => {
  const fetchImpl = async () => ({ ok: false, status: 429 });
  await assert.rejects(analyzeBatchWithAI(emails, 'k', fetchImpl), /429/);
});

test('analyzeBatchWithClaude: Sonnet 5.5·structured outputs로 요청하고 결과를 읽는다', async () => {
  const { analyzeBatchWithClaude } = await import('../src/background/ai-analysis.ts');
  let params;
  const client = { beta: { messages: { create: async (p) => {
    params = p;
    const text = JSON.stringify({ results: [{ messageId: 'm1', priority: 'medium', reason: '과제', summary: '과제 안내', tasks: [{ task: '과제 3 제출하기', due: '2099-12-20' }] }] });
    return { stop_reason: 'end_turn', content: [{ type: 'text', text }] };
  } } } };
  const out = await analyzeBatchWithClaude(emails, 'k', client);
  assert.equal(params.model, 'claude-sonnet-5-5');
  assert.equal(params.output_config.format.type, 'json_schema');
  assert.equal(params.fallbacks, 'default');
  assert.equal(out[0].actionItems[0].task, '과제 3 제출하기');
});

test('analyzeBatchWithClaude: 거절이면 throw', async () => {
  const { analyzeBatchWithClaude } = await import('../src/background/ai-analysis.ts');
  const client = { beta: { messages: { create: async () => ({ stop_reason: 'refusal', content: [] }) } } };
  await assert.rejects(analyzeBatchWithClaude(emails, 'k', client), /거절/);
});
