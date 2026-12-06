
import { browser } from '#imports';
import type { ContentScriptContext } from '#imports';
import type { OutlookAdapter } from '@/adapter';

const OPEN_MESSAGE_TYPE = 'todo:openMessage';

// ========================================
// 사이드 패널에서 Outlook에 요청 보내기
// ========================================

export async function openSourceMessage(
  messageId: string,
): Promise<void> {
  if (!messageId) {
    throw new Error('원본 이메일 ID가 없습니다.');
  }

  const tabs = await browser.tabs.query({
    active: true,
    currentWindow: true,
  });

  const tab = tabs[0];

  if (tab?.id === undefined) {
    throw new Error('활성화된 브라우저 탭이 없습니다.');
  }

  let response: {
    ok: boolean;
    error?: string;
  } | undefined;

  try {
    response = await browser.tabs.sendMessage(
      tab.id,
      {
        type: OPEN_MESSAGE_TYPE,
        messageId,
      },
    );
  } catch {
    throw new Error(
      'Outlook 메일 화면에서 다시 시도해 주세요.',
    );
  }

  if (!response?.ok) {
    throw new Error(
      response?.error ??
      '원본 이메일을 찾을 수 없습니다.',
    );
  }
}

// ========================================
// Outlook 화면에서 요청 받기
// ========================================

export function mountOpenMessageHandler(
  ctx: ContentScriptContext,
  adapter: OutlookAdapter,
) {
  browser.runtime.onMessage.addListener(
    handleMessage,
  );

  ctx.onInvalidated(() => {
    browser.runtime.onMessage.removeListener(
      handleMessage,
    );
  });

  function handleMessage(
    message: unknown,
    _sender: unknown,
    sendResponse: (response: {
      ok: boolean;
      error?: string;
    }) => void,
  ) {
    if (
      typeof message !== 'object' ||
      message === null ||
      !('type' in message) ||
      message.type !== OPEN_MESSAGE_TYPE
    ) {
      return;
    }

    if (
      !('messageId' in message) ||
      typeof message.messageId !== 'string'
    ) {
      sendResponse({
        ok: false,
        error: '잘못된 이메일 ID입니다.',
      });

      return;
    }

    try {
      const opened = adapter.openMessage(
        message.messageId,
      );

      if (opened) {
        sendResponse({
          ok: true,
        });
      } else {
        sendResponse({
          ok: false,
          error:
            '현재 메일 목록에서 원본 이메일을 찾을 수 없습니다.',
        });
      }
    } catch (e: unknown) {
      sendResponse({
        ok: false,
        error: String(e),
      });
    }
  }
}
