import type { EmailAnalysis, PriorityLevel } from '../../src/shared/types';
import { sampleEmails } from './sample-emails';

interface MockSpec {
  level: PriorityLevel;
  reason: string;
  summary: string;
  tasks: { task: string; due: string | null }[];
}

const specs: Record<string, MockSpec> = {
  'sample-01': {
    level: 'high',
    reason: '마감(12/5)이 가깝고 놓치면 장학금을 받을 수 없음',
    summary: '교내장학금 신청서와 성적증명서를 12/5 18시까지 제출',
    tasks: [{ task: '장학금 신청서 작성 + 성적증명서 첨부', due: '2026-12-05T18:00:00+09:00' }],
  },
  'sample-02': {
    level: 'high',
    reason: '수업 과제 제출 기한이 있고 파일럿 준비가 필요함',
    summary: 'P6 스터디 프로토콜 12/7 제출, 12/8 파일럿 진행',
    tasks: [{ task: 'P6 스터디 프로토콜 LMS 제출', due: '2026-12-07T23:59:00+09:00' }],
  },
  'sample-03': {
    level: 'high',
    reason: '미제출 시 교환학생 선발이 취소될 수 있음',
    summary: '여권 사본·영문 재학증명서·파견 확인서를 12/10까지 제출',
    tasks: [{ task: '교환학생 최종 서류 3종 제출', due: '2026-12-10T18:00:00+09:00' }],
  },
  'sample-04': {
    level: 'medium',
    reason: '동아리 일정 조율 요청, 기한이 짧음',
    summary: '연말 공연 리허설 가능 시간을 12/4까지 투표',
    tasks: [{ task: '리허설 시간 투표', due: '2026-12-04T23:59:00+09:00' }],
  },
  'sample-05': {
    level: 'low',
    reason: '정보성 뉴스레터, 해야 할 일 없음',
    summary: '이번 주 캠퍼스 소식 모음',
    tasks: [],
  },
  'sample-06': {
    level: 'medium',
    reason: '반납 기한이 있고 연체 시 대출 정지',
    summary: '대출 도서를 12/6까지 반납',
    tasks: [{ task: '도서 반납', due: '2026-12-06T23:59:00+09:00' }],
  },
  'sample-07': {
    level: 'medium',
    reason: '시험 일정 정보, 지금 당장 할 일은 아님',
    summary: '기말고사 12/15 10시 공학관 101호, 범위 7~12장',
    tasks: [{ task: '자료구조 기말고사 (7~12장)', due: '2026-12-15T10:00:00+09:00' }],
  },
  'sample-08': {
    level: 'medium',
    reason: '팀원이 회신을 기다리는 중',
    summary: '다음 회의 가능 시간을 12/3 자정까지 입력',
    tasks: [{ task: '회의 가능 시간 입력', due: '2026-12-03T23:59:00+09:00' }],
  },
  'sample-09': {
    level: 'low',
    reason: '광고성 안내',
    summary: '학생식당 12월 특별 메뉴 안내',
    tasks: [],
  },
  'sample-10': {
    level: 'high',
    reason: '기한 내 신청하지 않으면 방학 중 거주 불가',
    summary: '기숙사 잔류 신청 + 잔류비 납부 12/9까지',
    tasks: [{ task: '기숙사 잔류 신청 및 납부', due: '2026-12-09T23:59:00+09:00' }],
  },
  'sample-11': {
    level: 'high',
    reason: '연구실이 회신을 기다리는 중, 기한이 짧음',
    summary: '학부연구생 면담 가능 시간을 12/4까지 회신',
    tasks: [{ task: '면담 가능 시간 회신', due: '2026-12-04T18:00:00+09:00' }],
  },
  'sample-12': {
    level: 'low',
    reason: '정기 안내, 기한 없음',
    summary: '포털 비밀번호 변경 권장',
    tasks: [],
  },
  'sample-13': {
    level: 'medium',
    reason: '팀 프로젝트 구현에 반영할 결정이 필요함',
    summary: '휴리스틱 평가 결과 검토 후 12/7까지 반영 여부 결정',
    tasks: [{ task: '휴리스틱 평가 이슈 정리 및 반영 여부 결정', due: '2026-12-07T23:59:00+09:00' }],
  },
  'sample-14': {
    level: 'low',
    reason: '선택 참가 행사',
    summary: '교내 해커톤 참가 신청 12/12까지 (선택)',
    tasks: [{ task: '해커톤 참가 여부 결정 (선택)', due: '2026-12-12T23:59:00+09:00' }],
  },
  'sample-15': {
    level: 'medium',
    reason: '기한은 여유 있지만 놓치면 일시납해야 함',
    summary: '등록금 분할납부 신청 12/18까지',
    tasks: [{ task: '등록금 분할납부 신청', due: '2026-12-18T23:59:00+09:00' }],
  },
  'sample-16': {
    level: 'low',
    reason: '개인 약속, 가벼운 회신 요청',
    summary: '금요일 저녁 약속 장소를 목요일까지 알려주기',
    tasks: [{ task: '약속 장소 정해서 답장', due: '2026-12-03T23:59:00+09:00' }],
  },
  'sample-17': {
    level: 'high',
    reason: '졸업과 직결되는 학과 제출 서류',
    summary: '졸업요건 확인서를 12/11까지 학과 사무실에 제출',
    tasks: [{ task: '졸업요건 확인서 제출', due: '2026-12-11T18:00:00+09:00' }],
  },
  'sample-18': {
    level: 'low',
    reason: '배송 알림, 해야 할 일 없음',
    summary: '주문 상품 발송 완료',
    tasks: [],
  },
  'sample-19': {
    level: 'medium',
    reason: '점수 확인 후 필요하면 이의신청, 기한 있음',
    summary: '과제 4 점수 확인, 이의신청 12/5 23:59까지',
    tasks: [{ task: '과제 4 점수 확인 (필요 시 이의신청)', due: '2026-12-05T23:59:00+09:00' }],
  },
  'sample-20': {
    level: 'low',
    reason: '선택 참석 행사 안내',
    summary: '12/10 16시 학과 세미나 (LLM과 UX)',
    tasks: [],
  },
};

export const mockAnalyses: EmailAnalysis[] = sampleEmails.map((email) => {
  const spec = specs[email.id];
  if (!spec) throw new Error(`mock spec missing for ${email.id}`);
  return {
    messageId: email.id,
    subject: email.subject,
    sender: email.sender,
    receivedAt: email.receivedAt,
    priority: { level: spec.level, reason: spec.reason },
    summary: spec.summary,
    actionItems: spec.tasks.map((t, i) => ({
      id: `${email.id}-task-${i + 1}`,
      task: t.task,
      due: t.due,
      status: 'not_started',
      sourceMessageId: email.id,
    })),
    analyzedAt: '2026-12-03T15:00:00+09:00',
    model: 'mock',
  };
});
