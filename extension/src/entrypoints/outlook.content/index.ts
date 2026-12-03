import '@/shared/ui/tokens.css';
import { outlookAdapter } from '@/adapter';
import { mountChatbot } from '@/features/chatbot';
import { mountPriorityInbox } from '@/features/priority';
import { mountPriorityNav } from '@/features/priority/nav-mount';
import { mountCalendarChips } from '@/features/todo/calendar-chips';

export default defineContentScript({
  matches: ['https://outlook.cloud.microsoft/*'],
  cssInjectionMode: 'ui',
  async main(ctx) {
    mountPriorityInbox(ctx, outlookAdapter);
    mountPriorityNav(ctx, outlookAdapter);
    mountCalendarChips(ctx, outlookAdapter);
    await mountChatbot(ctx);
  },
});
