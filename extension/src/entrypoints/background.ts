import { handlers } from '@/background/handlers';
import { registerMessageHandlers } from '@/background/router';

export default defineBackground(() => {
  // 서비스 워커는 수시로 꺼졌다 켜지므로 리스너는 여기서 동기적으로 등록하고, 상태는 storage에만 둔다.
  registerMessageHandlers(handlers);
  browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
});
