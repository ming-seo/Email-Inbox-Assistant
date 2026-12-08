import { useEffect, useRef, useState } from 'react';
import { outlookAdapter } from '@/adapter';
import { api } from '@/shared/api';
import { chatHistoryStore, type ChatHistory, type ChatSource } from '@/shared/storage';
type Message = ChatHistory['messages'][number];
/** 저장해 두는 대화 길이. 서버로는 이 중 최근 21개만 보낸다. */
const MAX_SAVED_MESSAGES = 60;
const suggestions = ['이번 주까지 해야 하는 일이 뭐야?', '중요한 메일을 정리해 줘', '아직 끝내지 않은 일을 알려줘'];
export function ChatbotWidget() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [failed, setFailed] = useState<Message[] | null>(null);
  const [scope, setScope] = useState('');
  const [connection, setConnection] = useState<{ configured: boolean } | null>(null);
  const [settings, setSettings] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [opening, setOpening] = useState<string | null>(null);
  const [openError, setOpenError] = useState<{ id: string; message: string } | null>(null);
  /** 할 일 보드·우선순위 메일함과 같은 방식으로, 목록을 찾아 내려가며 원문 메일을 연다. */
  async function openSource(source: ChatSource) {
    if (opening) return;
    setOpening(source.messageId); setOpenError(null);
    try {
      const found = await outlookAdapter.revealMessage(source.messageId, { subject: source.subject, sender: source.sender, conversationId: source.conversationId });
      if (!found) setOpenError({ id: source.messageId, message: '받은 편지함에서 원문 메일을 찾지 못했습니다. 삭제되었거나 다른 폴더로 옮겨졌을 수 있습니다.' });
    } catch (e) {
      setOpenError({ id: source.messageId, message: e instanceof Error ? e.message : '원문 메일을 열지 못했습니다.' });
    } finally { setOpening(null); }
  }
  // 새로고침해도 대화를 이어 간다. 답을 받기 전에 끊긴 질문은 다시 시도할 수 있게 둔다.
  const restored = useRef(false);
  useEffect(() => {
    void chatHistoryStore.getValue().then(saved => {
      restored.current = true;
      if (!saved.messages.length) return;
      setMessages(saved.messages); setScope(saved.scope);
      if (saved.messages.at(-1)?.role === 'user') { setError('새로고침 전에 답변을 받지 못했습니다.'); setFailed(saved.messages); }
    });
  }, []);
  useEffect(() => {
    if (!restored.current) return;
    void chatHistoryStore.setValue({ messages: messages.slice(-MAX_SAVED_MESSAGES), scope });
  }, [messages, scope]);
  useEffect(() => {
    if (!open) return;
    const refresh = () => api.getChatConnection().then(c => { setConnection(c); setSettings(!c.configured); }).catch(e => setConnectionError(String(e)));
    void refresh(); window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, [open]);
  const lock = useRef(false);
  const bottom = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (open) field.current?.focus(); }, [open]);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'nearest' }); }, [messages, busy, open]);
  async function request(history: Message[]) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(''); setFailed(null);
    try {
      const result = await api.askChat(history.slice(-21).map(({ role, content }) => ({ role, content })), Intl.DateTimeFormat().resolvedOptions().timeZone, outlookAdapter.getVisibleEmails());
      const sources = result.sources.map(({ messageId, subject, sender, conversationId }) => ({ messageId, subject, sender, conversationId }));
      setMessages([...history, { role: 'assistant', content: result.answer, sources }]);
      setScope(result.scope || `메일 ${result.included}통을 참조했습니다.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : '답변 요청에 실패했습니다.'); setFailed(history);
    } finally { lock.current = false; setBusy(false); }
  }
  function submit(text: string) {
    if (!text.trim() || lock.current) return;
    if (!connection?.configured) { setSettings(true); return; }
    const history: Message[] = [...messages, { role: 'user', content: text.trim() }];
    setMessages(history); setInput(''); void request(history);
  }
  function close() { setOpen(false); launcher.current?.focus(); }
  return <>
    {open && <section className="chat__window" role="dialog" aria-label="메일 어시스턴트" onKeyDown={e => { if (e.key === 'Escape') close(); }}>
      <header className="chat__header"><span>메일 어시스턴트</span><div>
        <button className="chat__reset" disabled={busy} onClick={() => setSettings(v => !v)}>연결 설정</button>
        <button className="chat__reset" disabled={busy || !messages.length} onClick={() => { setMessages([]); setFailed(null); setError(''); setScope(''); setOpenError(null); field.current?.focus(); }}>새 대화</button>
        <button className="chat__close" onClick={close} aria-label="닫기">×</button>
      </div></header>
      {settings && <div className="chat__settings">
        <p>{connection?.configured ? '로컬 서버가 연결되어 있습니다.' : '로컬 서버를 실행하고 API 키를 설정해 주세요.'} 사용하는 동안 서버 창을 켜두세요.</p>
        <button onClick={() => { void api.openChatSettings().catch(e => setConnectionError(String(e))); }}>서버 연결 안내</button>
        {connectionError && <p role="alert">{connectionError}</p>}
      </div>}
      <div className="chat__body" role="log" aria-label="대화 내용" aria-live="polite" aria-busy={busy}>
        {!messages.length && <div><p>메일 속 할 일과 기한을 물어보세요.</p><p className="chat__muted">우선순위 메일함·할 일 보드와 같은 분석 결과를 참고합니다. 요약에 없는 세부 내용은 확인할 수 없습니다.</p>
          <div className="chat__suggestions">{suggestions.map(q => <button key={q} onClick={() => submit(q)}>{q}</button>)}</div></div>}
        {messages.map((m, i) => <article key={i} className={`chat__message chat__message--${m.role}`}>
          <strong>{m.role === 'user' ? '나' : '어시스턴트'}</strong><p>{m.content}</p>
          {!!m.sources?.length && <div className="chat__sources"><strong>근거 메일</strong><ul>{m.sources.map(source => <li key={source.messageId}>
            <button type="button" className="chat__source-link" disabled={opening !== null} title="원문 메일로 이동" onClick={() => void openSource(source)}>{opening === source.messageId ? '메일 여는 중…' : source.subject || '(제목 없음)'}</button>
            {source.sender && <span className="chat__muted"> · {source.sender}</span>}
            {openError?.id === source.messageId && <p className="chat__open-error" role="alert">{openError.message}</p>}
          </li>)}</ul></div>}
        </article>)}
        {busy && <p role="status">메일을 확인하고 답변을 작성하고 있어요…</p>}<div ref={bottom} />
      </div>
      {error && <div className="chat__error" role="alert">{error}<button disabled={busy} onClick={() => failed && void request(failed)}>다시 시도</button></div>}
      <form className="chat__form" onSubmit={e => { e.preventDefault(); submit(input); }}>
        <div className="chat__compose"><textarea id="eia-chat-input" aria-label="메일에 대해 질문하기" ref={field} value={input} maxLength={4000} rows={2} placeholder="이번 주 할 일을 알려줘" disabled={busy}
          onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(input); } }} />
          <button type="submit" disabled={busy || !input.trim()}>전송</button></div>
        <small className="chat__muted">Enter 전송 · Shift+Enter 줄바꿈</small>
      </form>
    </section>}
    <button ref={launcher} className="chat__launcher" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-label="메일 어시스턴트 열기">
      <svg className="chat__launcher-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <path fill="currentColor" d="M12 3C6.9 3 3 6.5 3 10.8c0 2.4 1.2 4.5 3.2 5.9-.2 1.3-.8 2.6-1.9 3.6 2 0 3.8-.7 5.1-1.8.8.2 1.7.3 2.6.3 5.1 0 9-3.5 9-7.9S17.1 3 12 3Z" />
        <circle cx="8" cy="11" r="1.3" fill="var(--eia-color-primary)" /><circle cx="12" cy="11" r="1.3" fill="var(--eia-color-primary)" /><circle cx="16" cy="11" r="1.3" fill="var(--eia-color-primary)" />
      </svg>
    </button>
  </>;
}
