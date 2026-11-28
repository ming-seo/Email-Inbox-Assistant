// Chatbot (담당: 윤준호) — 시작 지점. 지금은 우측 하단 버튼과 빈 채팅창만 있다.
import { useEffect, useState } from 'react';
import { api } from '@/shared/api';

export function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    if (!open) return;
    api
      .getAllAnalyses()
      .then((a) => setCount(a.length))
      .catch(console.error);
  }, [open]);

  return (
    <>
      {open && (
        <div className="chat__window" role="dialog" aria-label="메일 어시스턴트">
          <header className="chat__header">
            메일 어시스턴트
            <button className="chat__close" onClick={() => setOpen(false)} aria-label="닫기">
              ×
            </button>
          </header>
          <div className="chat__body">
            <p>분석된 메일 {count ?? '…'}통</p>
          </div>
        </div>
      )}
      <button className="chat__launcher" onClick={() => setOpen((v) => !v)} aria-label="메일 어시스턴트 열기">
        AI
      </button>
    </>
  );
}
