const token = location.hash.slice(1);
const status = document.querySelector('#status');
const key = document.querySelector('#key');
let ended = false;
const buttons = [...document.querySelectorAll('button')];
function show(data) {
  document.querySelector('#saved').textContent = data.keySaved ? '저장된 키가 있습니다. 빈칸으로 두고 시작하거나 새 키를 입력하세요.' : '학교 AI 사이트에서 발급받은 본인의 키를 입력하세요.';
  status.textContent = data.running ? '학교 AI 연결 성공. Outlook에서 AI 버튼을 눌러 질문하세요.' : '시작 버튼을 누르면 학교 AI 연결을 확인합니다.';
}
async function control(action) {
  if (ended) return;
  buttons.forEach(b => b.disabled = true);
  status.textContent = action === 'start' ? '학교 AI 연결을 확인하고 있어요…' : '처리 중…';
  const inputKey = key.value;
  key.value = '';
  try {
    const response = await fetch('/control', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ action, ...(action === 'start' ? { apiKey: inputKey } : {}) }), signal: AbortSignal.timeout(55000) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error || '요청에 실패했습니다.');
    if (action === 'quit') { ended = true; status.textContent = data.message; } else show(data);
  } catch(e) { status.textContent = e.name === 'TypeError' ? '프로그램 연결이 끊겼습니다. 실행 파일을 다시 열어주세요.' : e.message; }
  finally { buttons.forEach(b => b.disabled = ended); }
}
document.querySelector('#setup').addEventListener('submit', event => { event.preventDefault(); void control('start'); });
for (const action of ['stop','delete','quit']) document.querySelector('#'+action).addEventListener('click', () => void control(action));
if (!/^[a-f0-9]{64}$/.test(token)) { status.textContent = '실행 파일을 통해 열린 설정 화면을 사용하세요.'; buttons.forEach(b=>b.disabled=true); }
else fetch('/health').then(r=>r.json()).then(show).catch(()=>{status.textContent='프로그램 연결을 확인하세요.';});
