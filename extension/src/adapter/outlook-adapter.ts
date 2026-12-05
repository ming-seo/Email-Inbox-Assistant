import type { VisibleEmail } from '@/shared/types';
import { hashString } from '@/shared/utils/hash';
import type { CalendarDayCell, OutlookAdapter } from './types';

// [확인 필요] 실제 Outlook 웹 DOM에서 아직 검증하지 않은 셀렉터. Outlook이 바뀌면 여기만 고친다.
const SELECTORS = {
  messageRow: '[role="listbox"] [role="option"]',
  rowIdAttributes: ['data-convid', 'data-item-id', 'id'],
};

const INJECTED_ATTR = 'data-eia-slot';
const CHANGE_DEBOUNCE_MS = 300;

function getRows(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(SELECTORS.messageRow));
}

// [확인 필요] 행 텍스트 순서를 "보낸 사람 / 제목 / 시각 / 미리보기"로 가정했다.
function parseRow(row: HTMLElement): VisibleEmail | null {
  // 우리가 넣은 UI는 Shadow DOM 안에 있어서 innerText에 섞이지 않는다.
  const lines = (row.innerText || '')
    .split('\n')
    .map((s) => s.trim())
    .filter((line) => Boolean(line) && !/^[\uE000-\uF8FF\s]+$/.test(line));
  if (lines.length < 2) return null;

  const [sender = '', subject = '', receivedText = '', ...rest] = lines;
  return {
    messageId: getRowId(row, `${sender}|${subject}|${receivedText}`),
    sender,
    subject,
    receivedText,
    preview: row.getAttribute('aria-label') || row.textContent?.trim() || rest.join(' '),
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
