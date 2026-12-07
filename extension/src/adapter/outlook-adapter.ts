import type { VisibleEmail } from '@/shared/types';
import { hashString } from '@/shared/utils/hash';
import type { CalendarDayCell, MessageHint, NavItemOptions, OutlookAdapter } from './types';

// outlook.cloud.microsoft 목록 화면 기준으로 확인함 (2026-12-03, 한국어 UI). Outlook이 바뀌면 여기만 고친다.
//
// 메일 행 안의 텍스트 span 구성 (아이콘·체크박스·버튼 제외, 문서 순서):
//   [이니셜?]  보낸 사람(title=이메일 주소)  제목  시각(title="수 2026-12-02 오후 9:15")  미리보기(서버 미리보기 약 250자)
const SELECTORS = {
  messageRow: '[role="listbox"] [role="option"]',
  // 개별 메일 id를 먼저 쓴다. data-convid는 "대화" 단위라 같은 스레드의 메일이 서로 겹친다.
  rowIdAttributes: ['data-item-id', 'id', 'data-convid'],
  nonContent: '[role="checkbox"], button, [data-fui-icon]',
  // 좌측 폴더 목록. 클래스 이름은 빌드마다 바뀌므로 role만 쓴다.
  navTree: '[role="tree"]',
  navItem: '[role="treeitem"]',
  listPane: '[role="listbox"]',
  // 읽기 창 (2026-12-08 확인, 한국어 UI). 본문은 role="document" aria-label="메시지 본문"인 요소.
  messageBody: '[id^="UniqueMessageBody"]',
  openSubject: '[id^="CONV_"][id$="_SUBJECT"]',
};

// [확인 필요] 영어 UI는 "Wed 2026-12-02 9:15 PM" 형식일 것으로 가정
const DATE_TITLE = /(\d{4})-(\d{2})-(\d{2})\s+(?:(오전|오후|AM|PM)\s+)?(\d{1,2}):(\d{2})(?:\s*(AM|PM))?/i;

const INJECTED_ATTR = 'data-eia-slot';
const NAV_ATTR = 'data-eia-nav';
const CHANGE_DEBOUNCE_MS = 300;
// 창이 작으면 한 번에 보이는 행이 적어 300개를 모으려면 여유가 필요하다.
const MAX_SCROLL_STEPS = 60;
const SCROLL_SETTLE_MS = 250;
const CLICK_SETTLE_MS = 60;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * 실제 마우스 클릭처럼 이벤트를 순서대로 보낸다.
 * React 목록은 click만으로는 선택이 안 되는 경우가 있어 pointer/mouse까지 함께 보낸다.
 * 체크박스·압정 같은 보조 버튼을 누르면 선택만 되고 메일이 열리지 않으므로
 * 제목이 들어있는 요소를 노린다.
 */
/**
 * 주소를 바꿔서 메일을 연다. 클릭을 흉내 내는 것보다 훨씬 안정적이다.
 * Outlook 주소는 /mail/<폴더>/id/<대화 id> 형태다.
 * 먼저 SPA 내비게이션을 시도하고, 라우터가 안 받아주면 실제 이동으로 넘어간다.
 */
async function openByUrl(conversationId: string): Promise<boolean> {
  // 분석 대상은 받은 편지함뿐이라 지금 보고 있는 폴더와 상관없이 받은 편지함 경로로 연다.
  // [확인 필요] 메일이 다른 폴더로 옮겨진 경우에도 이 주소로 열리는지
  const target = `/mail/inbox/id/${encodeURIComponent(conversationId)}`;
  if (location.pathname === target) return true;

  history.pushState({}, '', target);
  window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  await delay(700);

  // 라우터가 주소를 되돌렸다면 SPA 이동이 실패한 것이다.
  if (location.pathname === target) return true;

  location.assign(target); // 실제 이동 (화면이 한 번 새로고침된다)
  return true;
}

async function pressRow(row: HTMLElement): Promise<boolean> {
  const dispatchAt = (target: HTMLElement) => {
    const rect = target.getBoundingClientRect();
    const base = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      button: 0,
      clientX: rect.left + rect.width / 2,
      clientY: rect.top + rect.height / 2,
    };
    const pointer = { ...base, pointerId: 1, pointerType: 'mouse', isPrimary: true };
    target.dispatchEvent(new PointerEvent('pointerdown', { ...pointer, buttons: 1 }));
    target.dispatchEvent(new MouseEvent('mousedown', { ...base, buttons: 1 }));
    target.dispatchEvent(new PointerEvent('pointerup', pointer));
    target.dispatchEvent(new MouseEvent('mouseup', base));
    target.dispatchEvent(new MouseEvent('click', base));
  };

  // React는 상태를 비동기로 반영하므로 바로 확인하면 항상 실패로 보인다.
  const opened = async () => {
    for (let i = 0; i < 6; i++) {
      await delay(CLICK_SETTLE_MS);
      if (row.getAttribute('aria-selected') === 'true' || !row.isConnected) return true;
    }
    return false;
  };

  // 1순위: 행 자체 (React는 위임 처리라 보통 이걸로 열린다)
  dispatchAt(row);
  if (await opened()) return true;

  console.warn('[priority] 행 클릭이 먹지 않음. 보조 요소로 재시도', {
    label: row.getAttribute('aria-label')?.slice(0, 60),
    hasExpander: row.querySelector('[aria-expanded]') !== null,
    ariaExpanded: row.querySelector('[aria-expanded]')?.getAttribute('aria-expanded'),
    attrs: Object.fromEntries(Array.from(row.attributes).map((a) => [a.name, a.value.slice(0, 30)])),
    childRoles: Array.from(row.querySelectorAll('[role]')).map((el) => el.getAttribute('role')),
  });

  // 2순위: 글자가 가장 많은 요소 = 제목/미리보기 영역. 체크박스·압정은 글자가 없어 걸리지 않는다.
  const textNode = Array.from(row.querySelectorAll<HTMLElement>('span, div'))
    .filter((el) => (el.textContent ?? '').trim().length > 3 && el.getBoundingClientRect().width > 40)
    .sort((a, b) => (b.textContent ?? '').length - (a.textContent ?? '').length)[0];
  if (textNode) dispatchAt(textNode);

  const success = await opened();
  if (!success) {
    console.error('[priority] 메일 열기 실패', {
      label: row.getAttribute('aria-label')?.slice(0, 60),
      textNode: textNode?.tagName,
      textNodeText: textNode?.textContent?.slice(0, 40),
    });
  }
  return success;
}

/**
 * 메일 목록에서 실제로 스크롤되는 요소.
 * CSS나 scrollHeight로 추측하면 가상 스크롤 목록에서 자주 틀리므로,
 * 실제로 scrollTop을 밀어 보고 값이 남는 요소를 고른다.
 */
function findListScroller(): HTMLElement | null {
  const pane = document.querySelector<HTMLElement>(SELECTORS.listPane);
  if (!pane) return null;

  const canScroll = (el: HTMLElement): boolean => {
    const before = el.scrollTop;
    el.scrollTop = before + 120;
    const moved = el.scrollTop !== before;
    el.scrollTop = before; // 원래대로
    return moved;
  };

  let el: HTMLElement | null = pane;
  while (el && el !== document.documentElement) {
    if (canScroll(el)) return el;
    el = el.parentElement;
  }
  // 목록 안쪽에 스크롤 컨테이너가 있는 경우
  return Array.from(pane.querySelectorAll<HTMLElement>('div')).find(canScroll) ?? null;
}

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

// [확인 필요] 읽음 여부 판별. aria-label을 1순위로 보고, 없으면 제목의 굵기로 추정한다.
function detectUnread(row: HTMLElement): boolean | undefined {
  // aria-label에 행 전체 내용이 들어 있다 (보낸사람·제목·시각·미리보기, 안 읽음이면 표시 포함).
  const label = `${row.getAttribute('aria-label') ?? ''} ${row.getAttribute('title') ?? ''}`;
  if (/unread|읽지 않음|안 읽음/i.test(label)) return true;
  if (/\bread\b|읽음/i.test(label)) return false;

  const bold = Array.from(row.querySelectorAll<HTMLElement>('span')).some((el) => {
    const weight = getComputedStyle(el).fontWeight;
    return (el.textContent ?? '').trim().length > 2 && Number(weight) >= 600;
  });
  return bold || undefined;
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
    isUnread: detectUnread(row),
    conversationId: row.getAttribute('data-convid') ?? undefined,
  };
}

function getRowId(row: HTMLElement, fallbackKey: string): string {
  for (const attr of SELECTORS.rowIdAttributes) {
    const value = row.getAttribute(attr);
    if (value) return `ol-${value}`;
  }
  return `dom-${hashString(fallbackKey)}`;
}

function findRow(messageId: string, hint?: MessageHint): HTMLElement | null {
  const rows = getRows().map((row) => ({ row, parsed: parseRow(row) }));
  const byId = rows.find((r) => r.parsed?.messageId === messageId);
  if (byId) return byId.row;
  if (!hint?.subject) return null;
  // id가 바뀐 메일(예: 오래된 캐시)은 제목·발신인으로 다시 찾는다.
  const subject = hint.subject.trim();
  const sender = hint.sender?.trim();
  return (
    rows.find((r) => r.parsed?.subject.trim() === subject && (!sender || r.parsed?.sender.trim() === sender))?.row ??
    rows.find((r) => r.parsed?.subject.trim() === subject)?.row ??
    null
  );
}

/** 폴더 하나가 들어있는 래퍼(보통 treeitem을 한 겹 감싼다) */
function navWrapperOf(item: HTMLElement): HTMLElement {
  return item.parentElement ?? item;
}

/** Inbox·Archive·Drafts가 나란히 들어있는 묶음. 새 항목도 같은 깊이로 여기에 넣는다. */
function findNavGroup(): HTMLElement | null {
  const tree = document.querySelector<HTMLElement>(SELECTORS.navTree);
  if (!tree) return null;
  const items = Array.from(tree.querySelectorAll<HTMLElement>(SELECTORS.navItem));
  const inbox = items.find((el) => /^(inbox|받은 편지함)$/i.test(navLabelOf(el)));
  return navWrapperOf(inbox ?? items[0] ?? tree).parentElement;
}

/** treeitem에 보이는 폴더 이름 */
function navLabelOf(item: HTMLElement): string {
  const span = Array.from(item.querySelectorAll<HTMLElement>('span')).find(
    (el) => el.children.length === 0 && !el.className.includes('screenReader'),
  );
  return (span?.textContent ?? '').trim();
}

/** 하위 폴더를 펼치는 화살표가 달려 있는지 */
function hasExpander(item: HTMLElement): boolean {
  return item.hasAttribute('aria-expanded') || item.querySelector('[aria-expanded]') !== null;
}

/**
 * 기존 폴더 항목을 복제해서 Outlook의 생김새를 그대로 물려받는다.
 * 직접 만들면 빌드마다 바뀌는 클래스 이름을 따라가야 한다.
 * 선택 상태가 아닌 항목을 본으로 쓴다 (선택 상태 클래스가 묻어오지 않도록).
 */
function findNavTemplate(): HTMLElement | null {
  const group = findNavGroup();
  const scope = group ?? document.querySelector<HTMLElement>(SELECTORS.navTree);
  if (!scope) return null;
  const items = Array.from(scope.querySelectorAll<HTMLElement>(SELECTORS.navItem)).filter(
    (el) => !el.closest(`[${NAV_ATTR}]`),
  );
  // 화살표가 없고(하위 폴더 없음) 선택 상태도 아닌 항목이 본으로 가장 안전하다.
  return (
    items.find((el) => !hasExpander(el) && !el.querySelector('.screenReaderOnly')) ??
    items.find((el) => !hasExpander(el)) ??
    items[0] ??
    null
  );
}

/** 복제본에서 글자가 들어있는 첫 span (폴더 이름 자리) */
function findLabelSpan(root: HTMLElement): HTMLElement | null {
  return (
    Array.from(root.querySelectorAll<HTMLElement>('span')).find(
      (el) => el.children.length === 0 && (el.textContent ?? '').trim().length > 0 && !el.className.includes('screenReader'),
    ) ?? null
  );
}

function isOwnMutation(m: MutationRecord): boolean {
  const nodes = [...Array.from(m.addedNodes), ...Array.from(m.removedNodes)];
  return nodes.length > 0 && nodes.every((n) => n instanceof Element && n.hasAttribute(INJECTED_ATTR));
}

/** 대화(스레드)의 메일 본문 여러 개를 이을 때 쓰는 구분선 */
const BODY_SEPARATOR = '\n\n---\n\n';

export const outlookAdapter: OutlookAdapter = {
  getOpenMessage() {
    const id = /\/id\/([^/?#]+)/.exec(location.pathname)?.[1];
    if (!id) return null;
    const body = Array.from(document.querySelectorAll<HTMLElement>(SELECTORS.messageBody))
      .map((el) => (el.innerText ?? '').trim())
      .filter(Boolean)
      .join(BODY_SEPARATOR);
    if (!body) return null;
    const subjectEl = document.querySelector<HTMLElement>(SELECTORS.openSubject);
    return {
      conversationId: decodeURIComponent(id),
      subject: (subjectEl?.getAttribute('title') || subjectEl?.textContent || '').trim(),
      body,
    };
  },

  isInboxView() {
    // [확인 필요] 받은 편지함 주소: /mail/, /mail/inbox, /mail/inbox/id/..., 계정 번호가 붙은 /mail/0/inbox
    return /^\/mail\/(?:\d+\/)?(?:inbox(?:\/|$)|$)/i.test(location.pathname);
  },

  getVisibleEmails() {
    return getRows()
      .map(parseRow)
      .filter((e): e is VisibleEmail => e !== null);
  },

  async collectRecentEmails(limit) {
    const readVisible = () =>
      getRows()
        .map(parseRow)
        .filter((e): e is VisibleEmail => e !== null);

    // 목록은 기본이 최신순이라 위에서부터 모으면 최근 메일이 먼저 들어온다.
    const seen = new Map<string, VisibleEmail>();
    const harvest = () => {
      for (const email of readVisible()) if (!seen.has(email.messageId)) seen.set(email.messageId, email);
    };

    const firstRow = getRows()[0];
    harvest();

    // 어느 요소가 스크롤되는지 알아낼 필요 없이, 마지막 행을 화면으로 끌어오면
    // 브라우저가 알아서 해당 컨테이너를 스크롤하고 가상 목록이 다음 행을 그린다.
    const scroller = findListScroller();
    console.info('[priority] 스크롤 요소', scroller ? `${scroller.tagName}.${scroller.className.slice(0, 30)}` : '없음');

    const scrollDown = (): void => {
      if (scroller) scroller.scrollTop += scroller.clientHeight * 0.85;
      else getRows().at(-1)?.scrollIntoView({ block: 'end' });
    };

    let stagnant = 0;
    for (let step = 0; step < MAX_SCROLL_STEPS && seen.size < limit; step++) {
      scrollDown();
      await delay(SCROLL_SETTLE_MS);

      const before = seen.size;
      harvest();
      // 새 행이 안 나오면 목록 끝이거나 로딩 중. 몇 번 더 기다려 본다.
      stagnant = seen.size === before ? stagnant + 1 : 0;
      if (stagnant >= 4) break;
    }

    if (scroller) scroller.scrollTop = 0;
    else firstRow?.scrollIntoView({ block: 'start' });
    console.info(`[priority] 목록에서 ${seen.size}건 수집`);
    return [...seen.values()].slice(0, limit);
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

  hasRow(messageId) {
    return findRow(messageId) !== null;
  },

  async revealMessage(messageId, hint) {
    // 가장 확실한 방법: Outlook은 /mail/<폴더>/id/<대화 id> 주소로 메일을 연다.
    if (hint?.conversationId && (await openByUrl(hint.conversationId))) return true;

    const clickRow = async (row: HTMLElement) => {
      row.scrollIntoView({ block: 'center' });
      return pressRow(row);
    };

    const here = findRow(messageId, hint);
    if (here) return clickRow(here);


    let stagnant = 0;
    let seenCount = getRows().length;
    for (let step = 0; step < MAX_SCROLL_STEPS; step++) {
      const rows = getRows();
      const last = rows[rows.length - 1];
      if (!last) break;
      last.scrollIntoView({ block: 'end' });
      await delay(SCROLL_SETTLE_MS);

      const row = findRow(messageId, hint);
      if (row) return clickRow(row);

      const count = getRows().length;
      stagnant = count === seenCount ? stagnant + 1 : 0;
      seenCount = count;
      if (stagnant >= 3) break;
    }
    return false;
  },

  injectNavItem(id: string, { label, count = 0, onClick }: NavItemOptions) {
    const existing = document.querySelector<HTMLElement>(`[${NAV_ATTR}="${id}"]`);
    if (existing?.isConnected) return () => existing.remove();

    const template = findNavTemplate();
    // 폴더 항목은 보통 한 겹 감싸는 div 안에 들어있다. 그 래퍼째 복제해서 같은 자리에 넣는다.
    const wrapper = template?.parentElement;
    // 즐겨찾기 묶음에 넣는다 (폴더 트리가 아니라 바로가기 성격이므로). 없으면 본래 묶음.
    const group = findNavGroup() ?? wrapper?.parentElement;
    if (!template || !wrapper || !group) return null;

    const clone = wrapper.cloneNode(true) as HTMLElement;
    const item = clone.querySelector<HTMLElement>(SELECTORS.navItem) ?? clone;
    clone.setAttribute(NAV_ATTR, id);
    item.setAttribute('title', count > 0 ? `${label} - ${count}건` : label);
    item.removeAttribute('aria-selected');
    // 본으로 쓴 폴더의 "selected" 같은 보조 텍스트는 지운다.
    clone.querySelectorAll('.screenReaderOnly').forEach((el) => el.remove());
    // 본에 하위 폴더 화살표가 딸려 왔으면 떼어낸다. 우리 항목은 펼칠 것이 없다.
    // 글자가 들어있는 요소는 폴더 이름까지 같이 지워지므로 건드리지 않고 속성만 뗀다.
    item.removeAttribute('aria-expanded');
    clone.querySelectorAll<HTMLElement>('[aria-expanded]').forEach((el) => {
      if ((el.textContent ?? '').trim() === '') el.remove();
      else el.removeAttribute('aria-expanded');
    });

    const labelSpan = findLabelSpan(clone);
    if (labelSpan) labelSpan.textContent = count > 0 ? `${label} (${count})` : label;

    // 복제본에는 React 내부 프로퍼티가 복사되지 않으므로 Outlook의 핸들러는 붙지 않는다.
    clone.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      onClick();
    });

    group.append(clone);
    return () => clone.remove();
  },

  setNavItemActive(id, active) {
    const clone = document.querySelector<HTMLElement>(`[${NAV_ATTR}="${id}"]`);
    const item = clone?.querySelector<HTMLElement>(SELECTORS.navItem) ?? clone;
    if (!item) return;
    // 선택 상태는 Outlook 클래스를 흉내 내지 않고 우리 스타일로만 표시한다.
    item.style.fontWeight = active ? '700' : '';
    item.style.background = active ? 'rgba(15, 108, 189, 0.12)' : '';
  },

  getListPaneRect() {
    const pane = document.querySelector<HTMLElement>(SELECTORS.listPane);
    if (!pane) return null;
    // 목록 칸만 덮는다. 위로 더 올라가면 읽기 창까지 가려서 메일이 안 보인다.
    const scroller = findListScroller();
    const rect = (scroller ?? pane).getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 ? rect : pane.getBoundingClientRect();
  },
};
