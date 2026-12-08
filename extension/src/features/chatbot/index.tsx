import { createRoot } from 'react-dom/client';
import { createShadowRootUi, type ContentScriptContext } from '#imports';
import { ChatbotWidget } from './ChatbotWidget';
import './chatbot.css';

export async function mountChatbot(ctx: ContentScriptContext) {
  const ui = await createShadowRootUi(ctx, {
    name: 'eia-chatbot',
    position: 'inline',
    anchor: 'body',
    onMount(container) {
      const root = createRoot(container);
      root.render(<ChatbotWidget />);
      return root;
    },
    onRemove(root) {
      root?.unmount();
    },
  });
  ui.mount();
  // Shadow DOM 밖에서는 이벤트 대상이 입력칸이 아니라 호스트로 보여서, Outlook이 챗봇 입력을 단축키로 처리한다.
  // 챗봇 안에서 누른 키는 호스트에서 멈춰 Outlook까지 올라가지 않게 한다. React는 그보다 안쪽에서 이미 처리했다.
  for (const type of ['keydown', 'keyup', 'keypress'] as const) {
    ui.shadowHost.addEventListener(type, (e) => e.stopPropagation());
  }
}
