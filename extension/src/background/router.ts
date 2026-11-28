import { browser } from '#imports';
import type { Envelope, Handlers, MessageType, RequestOf } from '@/shared/protocol';

export function registerMessageHandlers(handlers: Handlers) {
  browser.runtime.onMessage.addListener((message: unknown, _sender, sendResponse) => {
    const type = (message as { type?: string } | null)?.type;
    if (!type || !(type in handlers)) return false;

    const handler = handlers[type as MessageType] as (req: RequestOf<MessageType>) => Promise<unknown>;
    handler(message as RequestOf<MessageType>).then(
      (data) => sendResponse({ ok: true, data } satisfies Envelope<unknown>),
      (error: unknown) => sendResponse({ ok: false, error: String(error) } satisfies Envelope<unknown>),
    );
    return true;
  });
}
