import { useEffect, useRef, useState } from 'react';
import { outlookAdapter } from '@/adapter';
import { api } from '@/shared/api';
import type { EmailAnalysis } from '@/shared/types';
type Message = { role: 'user' | 'assistant'; content: string; sources?: EmailAnalysis[] };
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
      setMessages([...history, { role: 'assistant', content: result.answer, sources: result.sources }]);
      setScope(result.scope || `현재 화면에서 확보한 ${result.included}통의 미리보기를 참조했습니다.`);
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
        <button className="chat__reset" disabled={busy || !messages.length} onClick={() => { setMessages([]); setFailed(null); setError(''); setScope(''); field.current?.focus(); }}>새 대화</button>
        <button className="chat__close" onClick={close} aria-label="닫기">×</button>
      </div></header>
      <p className="chat__notice">현재 화면의 메일 제목·보낸 사람·미리보기를 본인 컴퓨터의 로컬 서버를 통해 학교 AI 서비스로 보내 답변합니다. 메일 본문 전체와 첨부파일은 읽지 않습니다.</p>
      {settings && <div className="chat__settings">
        <p>{connection?.configured ? '로컬 서버가 연결되어 있습니다.' : '로컬 서버를 실행하고 API 키를 설정해 주세요.'} 사용하는 동안 서버 창을 켜두세요.</p>
        <button onClick={() => { void api.openChatSettings().catch(e => setConnectionError(String(e))); }}>서버 연결 안내</button>
        {connectionError && <p role="alert">{connectionError}</p>}
      </div>}
      <div className="chat__body" role="log" aria-label="대화 내용" aria-live="polite" aria-busy={busy}>
        {!messages.length && <div><p>메일 속 할 일과 기한을 물어보세요.</p><p className="chat__muted">확인할 메일이 목록에 보이도록 검색하거나 스크롤한 뒤 질문해 주세요. 미리보기에 없는 기한이나 완료 여부는 확인할 수 없습니다.</p>
          <div className="chat__suggestions">{suggestions.map(q => <button key={q} onClick={() => submit(q)}>{q}</button>)}</div></div>}
        {messages.map((m, i) => <article key={i} className={`chat__message chat__message--${m.role}`}>
          <strong>{m.role === 'user' ? '나' : '어시스턴트'}</strong><p>{m.content}</p>
          {!!m.sources?.length && <div className="chat__sources"><strong>근거 메일</strong>{m.sources.map(source => <details key={source.messageId}>
            <summary>{source.subject}</summary><p>{source.sender}</p><p>{source.summary}</p>
            {source.actionItems.map(task => <p key={task.id}>{task.task} · {task.due ? new Date(task.due).toLocaleString('ko-KR') : '기한 없음'} · {task.status === 'done' ? '완료' : task.status === 'in_progress' ? '진행 중' : '미시작'}</p>)}
            {source.model === 'microsoft-graph' && <p>{source.bodyTruncated ? '본문 일부 생략/미확보' : '본문 참조'} · 첨부파일 제외</p>}
            {source.webLink && /^https:\/\/(outlook\.office\.com|outlook\.office365\.com|outlook\.live\.com|outlook\.cloud\.microsoft)\//.test(source.webLink) && <a href={source.webLink} target="_blank" rel="noopener noreferrer">Outlook 원문 열기</a>}
            <small>{source.model === 'microsoft-graph' ? 'Microsoft Graph' : '목록 미리보기 · 원문 전체 아님'}{source.model === 'mock' ? ' · 샘플/임시 데이터' : ''}</small>
          </details>)}</div>}
        </article>)}
        {busy && <p role="status">메일을 확인하고 답변을 작성하고 있어요…</p>}<div ref={bottom} />
      </div>
      {scope && <p className="chat__scope">{scope}</p>}
      {error && <div className="chat__error" role="alert">{error}<button disabled={busy} onClick={() => failed && void request(failed)}>다시 시도</button></div>}
      <form className="chat__form" onSubmit={e => { e.preventDefault(); submit(input); }}>
        <label className="chat__label" htmlFor="eia-chat-input">메일에 대해 질문하기</label>
        <div className="chat__compose"><textarea id="eia-chat-input" ref={field} value={input} maxLength={4000} rows={2} placeholder="이번 주 할 일을 알려줘" disabled={busy}
          onChange={e => setInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(input); } }} />
          <button type="submit" disabled={busy || !input.trim()}>전송</button></div>
        <small className="chat__muted">Enter 전송 · Shift+Enter 줄바꿈</small>
      </form>
    </section>}
    <button ref={launcher} className="chat__launcher" onClick={() => setOpen(v => !v)} aria-expanded={open} aria-label="메일 어시스턴트 열기">AI</button>
  </>;
}
