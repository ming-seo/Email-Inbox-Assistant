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
}
