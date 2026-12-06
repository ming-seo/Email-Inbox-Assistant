import { handlers } from '@/background/handlers';
import { registerMessageHandlers } from '@/background/router';

export default defineBackground(() => {
  // 서비스 워커는 수시로 꺼졌다 켜지므로 리스너는 여기서 동기적으로 등록하고, 상태는 storage에만 둔다.
  const storageReady = browser.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
  const guarded = Object.fromEntries(Object.entries(handlers).map(([name, handler]) => [name, async (request: never) => { await storageReady; return handler(request); }])) as typeof handlers;
  registerMessageHandlers(guarded);
  browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
});
