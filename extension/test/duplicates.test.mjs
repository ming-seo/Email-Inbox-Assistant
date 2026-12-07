import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeDuplicates, threadKey } from '../src/background/duplicates.ts';

// 가짜 메일 (실제 메일 내용 아님)
const mail = (messageId, subject, receivedAt, tasks, sender = '행정팀', level = 'medium') => ({
  messageId, subject, sender, receivedAt, summary: '', analyzedAt: '', model: 'ai-v5',
  priority: { level, reason: '' },
  actionItems: tasks.map(([task, due = null, status = 'not_started'], i) => ({ id: `${messageId}-${i + 1}`, task, due, status, sourceMessageId: messageId })),
});

test('threadKey: 회신·전달·리마인드 표시를 뗀다', () => {
  assert.equal(threadKey('RE: FW: 과제 안내'), threadKey('과제 안내'));
  assert.equal(threadKey('[리마인드] 과제 안내'), threadKey('과제 안내'));
  assert.equal(threadKey('(재안내) 과제  안내'), threadKey('과제 안내'));
});

test('같은 제목의 메일은 최근 메일 하나에 할 일을 모은다', () => {
  const out = mergeDuplicates([
    mail('old', '[공지] 졸업 안내', '2026-11-19T00:00:00Z', [['(대학원생) 보고서 제출하기', '2026-12-31'], ['도서 반납하기']], '학사팀'),
    mail('new', 'FW: [공지] 졸업 안내', '2026-11-21T00:00:00Z', [['대학원생 보고서 제출하기', '2026-12-31']], '학과 행정팀'),
  ]);
  const [old, recent] = out;
  assert.equal(old.actionItems.length, 0);
  assert.equal(old.priority.level, 'low');
  assert.deepEqual(recent.actionItems.map((t) => t.id), ['new-1', 'old-2']);
});

test('제목이 달라도 같은 사람이 보낸 같은 할 일·기한은 하나만 남기고, 진행 상태는 이어받는다', () => {
  const out = mergeDuplicates([
    mail('a', '세미나 안내 (1)', '2026-12-02T01:00:00Z', [['세미나 신청하기', null, 'in_progress']]),
    mail('b', '세미나 안내 (2)', '2026-12-02T02:00:00Z', [['세미나 신청하기']]),
    mail('c', '다른 공지', '2026-12-02T03:00:00Z', [['세미나 신청하기']], '다른 부서'),
  ]);
  assert.equal(out[0].actionItems.length, 0);
  assert.equal(out[1].actionItems[0].status, 'in_progress');
  assert.equal(out[2].actionItems.length, 1);
});

test('할 일이 없는 메일과 중복 없는 메일은 그대로 둔다', () => {
  const out = mergeDuplicates([mail('x', '안내', '2026-12-01T00:00:00Z', [], '행정팀', 'high'), mail('y', '다른 안내', '2026-12-01T00:00:00Z', [['신청하기']])]);
  assert.equal(out[0].priority.level, 'high');
  assert.equal(out[1].actionItems.length, 1);
});
