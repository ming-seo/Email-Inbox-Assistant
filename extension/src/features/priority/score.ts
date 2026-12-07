// 규칙 기반 우선순위 산정 (담당: 성준용).
// 본문 없이 제목·발신인·미리보기만으로 판단한다. OAuth 연결 후 본문이 들어오면
// scoreEmail의 입력에 body를 더하고 가중치만 조정하면 된다.
import type { ActionItem, PriorityLevel, VisibleEmail } from '@/shared/types';

/**
 * 우선순위 편지함에서 아예 빼는 발신인.
 * 점수를 깎는 것(SERVICE_SENDER)과 달리 무조건 '낮음'으로 두고 할 일도 만들지 않는다.
 * 새로 제외할 발신인은 여기에 추가한다.
 */
const EXCLUDED_SENDERS: RegExp[] = [/교내회보\s*메일\s*서비스/];

/** 위 목록에 해당하는 발신인인지 */
export function isExcludedSender(sender: string): boolean {
  return EXCLUDED_SENDERS.some((re) => re.test(sender));
}

/** 사람이 아니라 시스템이 보낸 메일로 보이는 발신인 */
const SERVICE_SENDER = /no-?reply|donotreply|mailer|newsletter|notification|자동|메일서비스|회보|spam|스팸|quarantine|postmaster/i;

/** 스팸 리포트·격리 알림처럼 처리할 일이 없는 시스템 알림 제목. [확인 필요] 실제 제목 형식 */
const SYSTEM_NOTICE_SUBJECT = /spam\s*(report|notification)|스팸|quarantine|격리/i;

/** 제목 앞머리의 대량 발송 꼬리표 */
const BULLETIN_TAG = /^\s*\[(교내회보|공지|안내|홍보|뉴스레터|광고|학사)/;

/** 내가 무언가 해야 한다는 신호 */
const ACTION_KEYWORD =
  /마감|제출|신청|등록|접수|회신|응답|답변|확인\s*요망|필수|승인|서명|투표|예약|면접|납부|반납|기한|참석|이수|오리엔테이션|deadline|due|rsvp|respond|submit|required|attend/i;

/** 읽기만 하면 되는 정보성 신호 */
const INFO_KEYWORD = /세미나|특강|소식|뉴스|홍보|채용\s*공고|이벤트|초대|newsletter|digest/i;

/** 하고 싶은 사람만 하면 되는 일 */
const OPTIONAL_HINT = /관심\s*(이\s*)?있는|희망자|원하는\s*(분|학생)|희망하는|자율\s*참여|선택\s*사항/;

const URGENT_KEYWORD = /긴급|urgent|오늘\s*까지|마감\s*임박|즉시|asap/i;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** 월/일 표기. 앞뒤가 숫자·점·슬래시로 이어지면(버전 번호, 소수, 전화번호 등) 잡지 않는다. */
const MONTH_DAY = /(?<![\d./])(\d{1,2})\s*([/.]|월)\s*(\d{1,2})(?![\d./])\s*일?/g;

/** 숫자/숫자 바로 뒤에 오면 날짜가 아니라 분수·비율로 보는 말 */
const NOT_A_DATE_AFTER = /^\s*(?:선(?![착발정거])|이상|이하|이내|미만|초과|지점|등분|배|%|퍼센트|점(?![검심])|만점|학점)/;

/**
 * 텍스트에서 날짜를 찾는다. 연도가 없으면 가장 가까운 미래로 본다.
 * [확인 필요] 본문이 없어 제목·미리보기에 드러난 날짜만 잡을 수 있다.
 */
export function extractDate(text: string, now = new Date()): Date | null {
  if (/오늘\s*까지|today/i.test(text)) return endOfDay(now);
  if (/내일\s*까지|tomorrow/i.test(text)) return endOfDay(addDays(now, 1));
  if (/모레\s*까지/.test(text)) return endOfDay(addDays(now, 2));

  // "2026-12-09", "2026.12.9", "2026. 12. 9(수)"
  const iso = text.match(/(20\d{2})\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})/);
  if (iso) return withTime(new Date(+iso[1]!, +iso[2]! - 1, +iso[3]!), text);

  // 11/20, 11.20, 11월 20일. 앞에서부터 날짜로 볼 수 있는 첫 번째 것을 쓴다.
  for (const md of text.matchAll(MONTH_DAY)) {
    const [whole, m, sep, d] = md;
    // "3/4선", "1/2 이상", "2.5배"처럼 분수·비율·소수는 날짜가 아니다. ("11월 20일"은 해당 없음)
    if (sep !== '월' && NOT_A_DATE_AFTER.test(text.slice(md.index! + whole.length))) continue;
    const month = +m! - 1;
    const day = +d!;
    if (month < 0 || month > 11 || day < 1 || day > 31) continue;
    let date = new Date(now.getFullYear(), month, day);
    if (date.getMonth() !== month) continue; // 2/31 같은 없는 날짜
    // 이미 많이 지난 날짜면 내년 일정으로 본다.
    if (date.getTime() < now.getTime() - 30 * 86_400_000) date = new Date(now.getFullYear() + 1, month, day);
    return withTime(date, text);
  }
  return null;
}

function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * 86_400_000);
}

function endOfDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59);
}

/** 같은 문장에 시각이 있으면 반영하고, 없으면 그날 끝으로 본다. */
function withTime(date: Date, text: string): Date {
  const hm = text.match(/(오전|오후)?\s*(\d{1,2})\s*(?::|시)\s*(\d{2})?/);
  if (!hm) return endOfDay(date);
  let hour = +hm[2]!;
  if (hm[1] === '오후' && hour < 12) hour += 12;
  if (hm[1] === '오전' && hour === 12) hour = 0;
  if (hour > 23) return endOfDay(date);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), hour, hm[3] ? +hm[3] : 0);
}

function daysBetween(a: Date, b: Date): number {
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((startOf(b) - startOf(a)) / 86_400_000);
}

export interface Scored {
  level: PriorityLevel;
  reason: string;
  deadline: Date | null;
  actionItems: ActionItem[];
}

/** 제목·발신인·미리보기만으로 우선순위를 매긴다. */
export function scoreEmail(email: VisibleEmail, now = new Date()): Scored {
  // 제외 대상은 점수 계산 자체를 건너뛴다. 할 일이 없으니 편지함에도 안 들어간다.
  // DOM 파싱이 밀려 보낸사람이 제목 자리에 들어가는 경우가 있어 제목까지 함께 본다.
  if (isExcludedSender(`${email.sender} ${email.subject}`)) {
    return { level: 'low', reason: '우선순위 편지함에서 제외한 발신인', deadline: null, actionItems: [] };
  }

  const haystack = `${email.subject} ${email.preview}`;
  const reasons: string[] = [];
  let score = 0;

  // "오늘까지·내일까지"나 연도 없는 날짜는 메일을 받은 날 기준으로 해석한다.
  // 분석한 날 기준으로 하면 어제 받은 "오늘까지" 메일이 오늘 마감으로 잡힌다.
  const received = email.receivedAt ? new Date(email.receivedAt) : null;
  const base = received && !Number.isNaN(received.getTime()) ? received : now;
  const deadline =
    ACTION_KEYWORD.test(haystack) || URGENT_KEYWORD.test(haystack) ? extractDate(haystack, base) : null;

  // 기한이 지난 메일은 끝난 일로 보고 우선순위·할 일에서 뺀다.
  if (deadline && deadline.getTime() < now.getTime()) {
    const label = `${deadline.getMonth() + 1}/${deadline.getDate()}`;
    return { level: 'low', reason: `기한(${label})이 이미 지남`, deadline, actionItems: [] };
  }

  if (deadline) {
    const days = daysBetween(now, deadline);
    const label = `${deadline.getMonth() + 1}/${deadline.getDate()}`;
    if (days <= 1) {
      score += 4;
      reasons.push(`기한이 ${days === 0 ? '오늘' : '내일'}(${label})`);
    } else if (days <= 3) {
      score += 3;
      reasons.push(`기한까지 ${days}일 남음(${label})`);
    } else if (days <= 7) {
      score += 2;
      reasons.push(`이번 주 안에 기한(${label})`);
    } else {
      score += 1;
      reasons.push(`기한 ${label}`);
    }
  }

  // 받은 날이 지난 메일의 "오늘까지·긴급"은 이미 지난 이야기다.
  if (URGENT_KEYWORD.test(haystack) && daysBetween(base, now) === 0) {
    score += 2;
    reasons.push('긴급 표현이 있음');
  }

  const hasAction = ACTION_KEYWORD.test(haystack);
  if (hasAction) {
    score += 2;
    reasons.push('내가 처리해야 할 요청이 있음');
  }

  // 자동 발송 메일(스팸 리포트·noreply 등)은 처리 요청 단어가 있어도 할 일로 만들지 않는다.
  // 공지성 메일([공지]·[학사] 등)은 점수만 깎고, 처리 요청이 있으면 할 일로 만든다(필요 여부는 사용자가 판단).
  const isAutomated = SERVICE_SENDER.test(email.sender) || SYSTEM_NOTICE_SUBJECT.test(email.subject);
  const isAnnouncement = BULLETIN_TAG.test(email.subject);
  const isService = isAutomated || isAnnouncement;
  if (isService) {
    score -= 3;
    reasons.push('단체 발송 메일');
  }

  if (!hasAction && INFO_KEYWORD.test(haystack)) {
    score -= 1;
    reasons.push('정보성 안내');
  }

  if (email.isUnread) score += 1;

  const level: PriorityLevel = score >= 4 ? 'high' : score >= 2 ? 'medium' : 'low';

  const actionItems: ActionItem[] =
    (hasAction || deadline) && !isAutomated
      ? [
          {
            id: `${email.messageId}-1`,
            task: `${OPTIONAL_HINT.test(haystack) ? '(선택) ' : ''}${email.subject.trim() || '(제목 없음)'}`,
            due: deadline ? toLocalIso(deadline) : null,
            status: 'not_started',
            sourceMessageId: email.messageId,
          },
        ]
      : [];

  return {
    level,
    reason: reasons.length > 0 ? reasons.join(', ') : '특별한 처리 요청이 없음',
    deadline,
    actionItems,
  };
}

/** 로컬 시간대를 유지한 ISO-8601 (팀 계약이 ISO 문자열이라서) */
function toLocalIso(d: Date): string {
  const offset = -d.getTimezoneOffset();
  const sign = offset >= 0 ? '+' : '-';
  const abs = Math.abs(offset);
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}
