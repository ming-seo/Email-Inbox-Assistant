import test from 'node:test';
import assert from 'node:assert/strict';
import { getDeadline, isInPriorityInbox } from '../src/features/priority/deadline.ts';

const now = new Date(2026, 11, 8, 12, 0);
const item = (id, due, status = 'not_started') => ({ id, task: id, due, status, sourceMessageId: 'm' });
const mail = (actionItems, level = 'medium') => ({
  messageId: 'm', subject: 's', sender: 'x', receivedAt: '', summary: '', analyzedAt: '', model: 'ai-v3',
  priority: { level, reason: '' }, actionItems,
});

test('완료했거나 기한이 지난 할 일만 있으면 우선순위 편지함에서 빠진다', () => {
  assert.equal(isInPriorityInbox(mail([item('a', '2026-12-01T23:59:00+09:00')]), now), false);
  assert.equal(isInPriorityInbox(mail([item('a', '2026-12-20T23:59:00+09:00', 'done')]), now), false);
  assert.equal(isInPriorityInbox(mail([item('a', '2026-12-20T23:59:00+09:00')]), now), true);
});

test('기한은 남은 할 일 중 가장 이른 것', () => {
  const d = getDeadline(mail([item('a', '2026-12-01T23:59:00+09:00'), item('b', '2026-12-15T23:59:00+09:00'), item('c', '2026-12-10T23:59:00+09:00', 'done')]), now);
  assert.equal(d.getDate(), 15);
});

test('할 일이 없으면 높음일 때만 들어간다', () => {
  assert.equal(isInPriorityInbox(mail([], 'high'), now), true);
  assert.equal(isInPriorityInbox(mail([], 'medium'), now), false);
});

test('손대지 않은 (선택) 할 일만 있으면 우선순위 편지함에서 빠지고, 진행 중으로 옮기면 들어간다', () => {
  const optional = (status) => ({ id: 'o', task: '(선택) 특강 신청하기', due: '2026-12-10T23:59:00+09:00', status, sourceMessageId: 'm' });
  assert.equal(isInPriorityInbox(mail([optional('not_started')], 'high'), now), false);
  assert.equal(isInPriorityInbox(mail([optional('in_progress')]), now), true);
  // 선택 사항의 기한은 편지함의 기한으로 쓰지 않는다
  const d = getDeadline(mail([optional('not_started'), item('a', '2026-12-15T23:59:00+09:00')]), now);
  assert.equal(d.getDate(), 15);
});
