import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeBatchWithAI, isLocalServerReady, parseDue, toAnalyses } from '../src/background/ai-analysis.ts';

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

test('analyzeBatchWithAI: 로컬 서버로 프롬프트·형식을 보내고 키는 보내지 않는다', async () => {
  let sent;
  const fetchImpl = async (url, init) => {
    sent = { url, init, body: JSON.parse(init.body) };
    const content = JSON.stringify({ results: [{ messageId: 'm2', priority: 'low', reason: '공지', summary: '행사 안내', tasks: [] }] });
    return { ok: true, json: async () => ({ content }) };
  };
  const out = await analyzeBatchWithAI(emails, fetchImpl);
  assert.equal(sent.url, 'http://127.0.0.1:8787/analyze');
  assert.equal(sent.init.headers['x-api-key'], undefined);
  assert.equal(typeof sent.body.system, 'string');
  assert.match(sent.body.user, /과제 3 안내/);
  assert.equal(sent.body.schema.type, 'object');
  assert.equal(out.length, 1);
  assert.equal(out[0].actionItems.length, 0);
});

test('analyzeBatchWithAI: 서버 오류·연결 실패면 throw', async () => {
  await assert.rejects(analyzeBatchWithAI(emails, async () => ({ ok: false, status: 503, json: async () => ({ error: '시작 전' }) })), /503/);
  await assert.rejects(analyzeBatchWithAI(emails, async () => { throw new TypeError('fetch failed'); }), /로컬 서버/);
});

test('isLocalServerReady: 서버가 켜져 있고 키로 연결됐을 때만 true', async () => {
  const health = (body, ok = true) => async () => ({ ok, json: async () => body });
  assert.equal(await isLocalServerReady(health({ ok: true, configured: true })), true);
  assert.equal(await isLocalServerReady(health({ ok: true, configured: false })), false);
  assert.equal(await isLocalServerReady(async () => { throw new TypeError('fetch failed'); }), false);
});
