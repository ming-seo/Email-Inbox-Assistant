// 좌측 폴더 목록에 "우선순위 편지함"을 추가하고, 클릭하면 메일 목록 위에 겹쳐서 연다.
// Outlook의 라우터와 싸우지 않고 목록 창을 덮는 방식.
import { createRoot, type Root } from 'react-dom/client';
import type { ContentScriptContext } from '#imports';
import type { OutlookAdapter } from '@/adapter';
import { api } from '@/shared/api';
import { actionItemStatusStore, analysisCacheStore, dismissedActionItemsStore } from '@/shared/storage';
import { createIsolatedRoot } from '@/shared/ui/isolated-root';
import { PriorityInbox } from './PriorityInbox';
import { isInPriorityInbox } from './deadline';
import inboxCss from './priority-inbox.css?inline';

const NAV_ID = 'priority-inbox';
const RE_INJECT_MS = 1500;
/** 처음 한 번 훑어서 채워 둘 메일 수 */
const PREFETCH_COUNT = 300;
/** Outlook 목록이 처음 그려질 때까지 기다리는 시간 */
const PREFETCH_DELAY_MS = 2500;
/** 목록이 안 보일 때 다시 시도하는 횟수 (약 2분) */
const PREFETCH_MAX_TRIES = 48;

export function mountPriorityNav(ctx: ContentScriptContext, adapter: OutlookAdapter) {
  let open = false;
  let removeNav: (() => void) | null = null;
  let overlayHost: HTMLElement | null = null;
  let overlayRoot: Root | null = null;
  let highCount = 0;
  let unreadIds: ReadonlySet<string> = new Set();

  const renderOverlay = () => {
    overlayRoot?.render(
      <PriorityInbox unreadIds={unreadIds} onOpen={(id, hint) => adapter.revealMessage(id, hint)} />,
    );
  };

  const positionOverlay = () => {
    const rect = adapter.getListPaneRect();
    if (!overlayHost || !rect) return;
    Object.assign(overlayHost.style, {
      position: 'fixed',
      top: `${rect.top}px`,
      left: `${rect.left}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      zIndex: 'var(--eia-z-overlay, 2147483000)',
      overflow: 'auto',
      background: 'var(--eia-color-bg, #fff)',
      borderRight: '1px solid var(--eia-color-border, #dfe1e6)',
    });
  };

  const openOverlay = () => {
    if (!overlayHost) {
      const { host, container } = createIsolatedRoot('eia-priority-inbox', inboxCss);
      overlayHost = host;
      overlayRoot = createRoot(container);
      document.body.append(host);
      renderOverlay();
    }
    overlayHost.style.display = 'block';
    positionOverlay();
    open = true;
    adapter.setNavItemActive(NAV_ID, true);
  };

  const closeOverlay = () => {
    if (overlayHost) overlayHost.style.display = 'none';
    open = false;
    adapter.setNavItemActive(NAV_ID, false);
  };

  // Outlook이 폴더 목록을 다시 그리면 우리 항목이 사라지므로 주기적으로 다시 넣는다.
  const ensureNav = () => {
    try {
      // 메일을 열면 창 너비가 달라지므로 위치를 다시 맞춘다.
      if (open) positionOverlay();
      injectNav();
    } catch (e) {
      console.error('[priority] 좌측 메뉴 삽입 실패', e);
    }
  };

  const injectNav = () => {
    const result = adapter.injectNavItem(NAV_ID, {
      label: '우선순위 편지함',
      count: highCount,
      onClick: () => (open ? closeOverlay() : openOverlay()),
    });
    if (result === null) {
      console.warn('[priority] 좌측 폴더 목록을 찾지 못했습니다. 다음 주기에 다시 시도합니다.');
      return;
    }
    if (!document.querySelector(`[data-eia-nav="${NAV_ID}"]`)) {
      console.warn('[priority] 항목을 넣었지만 바로 사라졌습니다 (Outlook이 다시 그림).');
    }
    removeNav = result;
    if (open) adapter.setNavItemActive(NAV_ID, true);
  };

  const refreshCount = async () => {
    const all = await api.getAllAnalyses();
    // 편지함에 실제로 보이는 것과 같은 기준으로 센다.
    highCount = all.filter((a) => isInPriorityInbox(a)).length;
  };

  // 읽음 여부는 화면 DOM에만 있으므로 목록이 바뀔 때마다 다시 읽는다.
  const refreshUnread = () => {
    const visible = adapter.getVisibleEmails();
    const next = new Set(visible.filter((e) => e.isUnread).map((e) => e.messageId));
    const changed = next.size !== unreadIds.size || [...next].some((id) => !unreadIds.has(id));
    unreadIds = next;
    if (changed && open) renderOverlay();
  };

  // 다른 폴더를 누르면 우리 화면은 닫는다.
  const onDocumentClick = (e: MouseEvent) => {
    const target = e.target as HTMLElement | null;
    if (!open || !target) return;
    if (target.closest('[data-eia-nav]')) return;
    if (target.closest('[role="treeitem"]')) closeOverlay();
  };

  // 사용자가 직접 스크롤하기 전에도 편지함이 차 있도록 최근 메일을 미리 모아 분석한다.
  // 받은 편지함이 아닌 곳에서 열었으면 받은 편지함으로 올 때까지 기다린다.
  // 모은 목록으로 분석 캐시를 맞춘다(목록에서 사라진 메일·오래된 결과 정리).
  // 창을 막 열면 Outlook이 목록을 늦게 그리기도 하므로, 목록이 보일 때까지 다시 시도한다.
  let prefetchTries = 0;
  const retryPrefetch = () => {
    if (++prefetchTries > PREFETCH_MAX_TRIES) {
      console.warn('[priority] 메일 목록을 찾지 못해 미리 분석을 건너뜀');
      return;
    }
    prefetchTimer = setTimeout(() => void prefetch().catch(console.error), PREFETCH_DELAY_MS);
  };
  const prefetch = async () => {
    // 다른 폴더에 있으면 받은 편지함으로 올 때까지 계속 기다린다.
    if (!adapter.isInboxView()) {
      prefetchTimer = setTimeout(() => void prefetch().catch(console.error), PREFETCH_DELAY_MS);
      return;
    }
    if (adapter.getVisibleEmails().length === 0) {
      retryPrefetch();
      return;
    }
    const emails = await adapter.collectRecentEmails(PREFETCH_COUNT);
    if (emails.length === 0) {
      retryPrefetch();
      return;
    }
    await api.syncInbox(emails);
    await refreshCount();
    ensureNav();
    refreshUnread();
    if (open) renderOverlay();
    const all = await api.getAllAnalyses();
    const by = (lv: string) => all.filter((a) => a.priority.level === lv).length;
    console.info(
      `[priority] 최근 메일 ${emails.length}건 수집, 분석 결과 ${all.length}건 ` +
        `(높음 ${by('high')} / 보통 ${by('medium')} / 낮음 ${by('low')})`,
    );
  };

  let prefetchTimer = setTimeout(() => void prefetch().catch(console.error), PREFETCH_DELAY_MS);

  console.info('[priority] nav mount 시작');
  document.addEventListener('click', onDocumentClick, true);
  const timer = setInterval(ensureNav, RE_INJECT_MS);
  const onResize = () => open && positionOverlay();
  window.addEventListener('resize', onResize);

  const stopObserving = adapter.observeListChanges(refreshUnread);
  // 분석은 목록이 바뀐 뒤 몇 초 걸려 끝나므로, 개수는 분석 결과가 저장될 때 다시 센다.
  const recount = () => void refreshCount().then(ensureNav).catch(console.error);
  const stopWatches = [analysisCacheStore.watch(recount), actionItemStatusStore.watch(recount), dismissedActionItemsStore.watch(recount)];
  const stopCacheWatch = () => stopWatches.forEach((stop) => stop());

  refreshUnread();
  void refreshCount().then(ensureNav).catch(console.error);

  ctx.onInvalidated(() => {
    clearInterval(timer);
    clearTimeout(prefetchTimer);
    stopObserving();
    stopCacheWatch();
    document.removeEventListener('click', onDocumentClick, true);
    window.removeEventListener('resize', onResize);
    removeNav?.();
    overlayRoot?.unmount();
    overlayHost?.remove();
  });
}
