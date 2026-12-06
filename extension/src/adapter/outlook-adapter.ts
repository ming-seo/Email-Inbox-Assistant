import type { VisibleEmail } from '@/shared/types';
import { hashString } from '@/shared/utils/hash';
import type { CalendarDayCell, OutlookAdapter } from './types';

// outlook.cloud.microsoft 목록 화면 기준으로 확인함 (2026-12-03, 한국어 UI). Outlook이 바뀌면 여기만 고친다.
//
// 메일 행 안의 텍스트 span 구성 (아이콘·체크박스·버튼 제외, 문서 순서):
//   [이니셜?]  보낸 사람(title=이메일 주소)  제목  시각(title="수 2026-12-02 오후 9:15")  미리보기(서버 미리보기 약 250자)
const SELECTORS = {
  messageRow: '[role="listbox"] [role="option"]',
  rowIdAttributes: ['data-convid', 'id'],
  nonContent: '[role="checkbox"], button, [data-fui-icon]',
};

// [확인 필요] 영어 UI는 "Wed 2026-12-02 9:15 PM" 형식일 것으로 가정
const DATE_TITLE = /(\d{4})-(\d{2})-(\d{2})\s+(?:(오전|오후|AM|PM)\s+)?(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i;

const INJECTED_ATTR = 'data-eia-slot';
const CHANGE_DEBOUNCE_MS = 300;

function getRows(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(SELECTORS.messageRow));
}

/** 행 안의 텍스트를 가진 가장 안쪽 span들. 우리가 넣은 UI는 Shadow DOM 안이라 잡히지 않는다. */
function textSpans(row: HTMLElement): HTMLElement[] {
  return Array.from(row.querySelectorAll<HTMLElement>('span')).filter(
    (s) => !s.closest(SELECTORS.nonContent) && !s.querySelector('span') && (s.textContent ?? '').trim() !== '',
  );
}

function parseDateTitle(title: string): string | undefined {
  const m = DATE_TITLE.exec(title);
  if (!m) return undefined;
  const [, y, mo, d, ampmBefore, h, min, ampmAfter] = m;
  const ampm = (ampmBefore ?? ampmAfter ?? '').toUpperCase();
  let hour = Number(h);
  if ((ampm === '오후' || ampm === 'PM') && hour < 12) hour += 12;
  if ((ampm === '오전' || ampm === 'AM') && hour === 12) hour = 0;
  return new Date(Number(y), Number(mo) - 1, Number(d), hour, Number(min)).toISOString();
}

function parseRow(row: HTMLElement): VisibleEmail | null {
  const spans = textSpans(row);
  const text = (el: HTMLElement | undefined) => (el?.textContent ?? '').trim();

  const senderIdx = spans.findIndex((s) => s.title.includes('@'));
  const timeIdx = spans.findIndex((s, i) => i > senderIdx && DATE_TITLE.test(s.title));
  if (senderIdx < 0 || timeIdx < 0) return null;

  const sender = spans[senderIdx]!;
  const time = spans[timeIdx]!;
  const subject = text(spans.slice(senderIdx + 1, timeIdx).find((s) => !s.title));
  const preview = text(spans.slice(timeIdx + 1).find((s) => !s.title));

  return {
    messageId: getRowId(row, `${sender.title}|${subject}|${time.title}`),
    sender: text(sender),
    senderAddress: sender.title,
    subject,
    preview,
    receivedText: text(time),
    receivedAt: parseDateTitle(time.title),
  };
}

function getRowId(row: HTMLElement, fallbackKey: string): string {
  for (const attr of SELECTORS.rowIdAttributes) {
    const value = row.getAttribute(attr);
    if (value) return `ol-${value}`;
  }
  return `dom-${hashString(fallbackKey)}`;
}

function findRow(messageId: string): HTMLElement | null {
  return getRows().find((row) => parseRow(row)?.messageId === messageId) ?? null;
}

function isOwnMutation(m: MutationRecord): boolean {
  const nodes = [...Array.from(m.addedNodes), ...Array.from(m.removedNodes)];
  return nodes.length > 0 && nodes.every((n) => n instanceof Element && n.hasAttribute(INJECTED_ATTR));
}

export const outlookAdapter: OutlookAdapter = {
  getVisibleEmails() {
    return getRows()
      .map(parseRow)
      .filter((e): e is VisibleEmail => e !== null);
  },

  observeListChanges(cb) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const observer = new MutationObserver((mutations) => {
      if (mutations.every(isOwnMutation)) return;
      clearTimeout(timer);
      timer = setTimeout(cb, CHANGE_DEBOUNCE_MS);
    });
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      clearTimeout(timer);
      observer.disconnect();
    };
  },

  injectIntoRow(messageId, el, slot) {
    const row = findRow(messageId);
    if (!row) return false;
    row.querySelector(`[${INJECTED_ATTR}="${slot}"]`)?.remove();
    el.setAttribute(INJECTED_ATTR, slot);
    // [확인 필요] 행 안 어디에 넣어야 레이아웃이 안 깨지는지 실제 화면에서 조정
    row.append(el);
    return true;
  },

  reorder() {
    // TODO: Outlook 목록은 가상 스크롤이라 DOM 순서만 바꾸면 다시 덮어써질 수 있다. 방식 검토 필요.
    console.warn('[outlook-adapter] reorder()는 아직 구현되지 않았습니다.');
  },

  getCalendarDayCells(): CalendarDayCell[] {
    // TODO: 캘린더 화면 셀렉터 확인 후 구현
    return [];
  },

  openMessage(messageId) {
    const row = findRow(messageId);
    if (!row) return false;
    row.click();
    return true;
  },
};
