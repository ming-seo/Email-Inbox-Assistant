import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreEmail } from '../src/features/priority/score.ts';

// 가짜 메일 (실제 메일 내용 아님)
const mail = (preview, receivedAt) => ({ messageId: 'x', sender: '김조교', subject: '실험 보고서', preview, receivedText: '', receivedAt });

test('어제 받은 "오늘까지" 메일은 기한이 지난 것으로 본다', () => {
  const now = new Date(2026, 11, 8, 10, 0);
  const r = scoreEmail(mail('오늘까지 제출해 주세요', new Date(2026, 11, 7, 9, 0).toISOString()), now);
  assert.equal(r.level, 'low');
  assert.equal(r.actionItems.length, 0);
});

test('오늘 받은 "내일까지" 메일은 내일 기한 할 일이 된다', () => {
  const now = new Date(2026, 11, 8, 10, 0);
  const r = scoreEmail(mail('내일까지 제출해 주세요', new Date(2026, 11, 8, 9, 0).toISOString()), now);
  assert.equal(r.actionItems.length, 1);
  assert.equal(new Date(r.actionItems[0].due).getDate(), 9);
});

test('받은 시각을 모르면 지금 기준으로 해석한다', () => {
  const now = new Date(2026, 11, 8, 10, 0);
  const r = scoreEmail(mail('오늘까지 제출해 주세요', undefined), now);
  assert.equal(new Date(r.actionItems[0].due).getDate(), 8);
});

test('"수업일수 3/4선" 같은 분수는 날짜로 보지 않는다', () => {
  const now = new Date(2026, 11, 8, 10, 0);
  const r = scoreEmail(mail('결석이 수업일수 3/4선을 넘으면 F 처리되니 출석 확인 바랍니다', new Date(2026, 11, 8, 9, 0).toISOString()), now);
  assert.equal(r.deadline, null);
});

test('분수 뒤에 나오는 진짜 날짜는 잡는다', () => {
  const now = new Date(2026, 11, 8, 10, 0);
  const r = scoreEmail(mail('수업일수 3/4선 기준, 12/15까지 사유서 제출', new Date(2026, 11, 8, 9, 0).toISOString()), now);
  assert.equal(r.deadline.getMonth(), 11);
  assert.equal(r.deadline.getDate(), 15);
});

test('참가자 대상 교육 참석 안내는 일시를 기한으로 하는 할 일이 된다', () => {
  const now = new Date(2026, 11, 8, 10, 0);
  const r = scoreEmail(
    { messageId: 'x', sender: '행정팀', subject: '[행정팀] 프로그램 사전교육 참석 안내', preview: '참가자 전체에게 발송합니다. 일시: 2026. 12. 9(수) 19:00~20:30', receivedText: '', receivedAt: new Date(2026, 11, 1, 13, 0).toISOString() },
    now,
  );
  assert.equal(r.actionItems.length, 1);
  const due = new Date(r.actionItems[0].due);
  assert.deepEqual([due.getMonth() + 1, due.getDate(), due.getHours()], [12, 9, 19]);
});
