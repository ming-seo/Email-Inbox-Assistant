import { browser } from '#imports';
import './style.css';

const SERVER = 'http://127.0.0.1:8787';
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const form = document.querySelector<HTMLFormElement>('#setup')!;
const keyInput = document.querySelector<HTMLInputElement>('#key')!;
const register = document.querySelector<HTMLButtonElement>('#register')!;
const NOT_RUNNING = '로컬 서버에 연결할 수 없습니다. 배포 폴더의 시작 파일을 먼저 실행해 주세요.';

async function check() {
  try {
    const res = await fetch(`${SERVER}/health`, { signal: AbortSignal.timeout(3000) });
    const data = await res.json();
    if (!res.ok || !data.ok) status.textContent = '서버 응답을 확인해 주세요.';
    else if (data.configured) status.textContent = '학교 AI 연결됨. Outlook에서 사용하세요.';
    else status.textContent = data.keySaved ? '서버가 중지되어 있습니다. 키를 다시 등록하거나 관리 화면에서 시작해 주세요.' : '아래에 학교 API 키를 등록해 주세요.';
  } catch { status.textContent = NOT_RUNNING; }
}

// 키는 로컬 서버로만 보낸다. 서버가 학교 AI로 확인한 뒤 저장하고, 브라우저에는 남기지 않는다.
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const apiKey = keyInput.value.trim();
  if (!apiKey) { status.textContent = '학교 API 키를 입력해 주세요.'; return; }
  register.disabled = true; status.textContent = '학교 AI로 키를 확인하고 있어요…';
  try {
    const res = await fetch(`${SERVER}/setup`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ apiKey }),
      signal: AbortSignal.timeout(60000), redirect: 'error',
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) { keyInput.value = ''; status.textContent = data.message || '학교 AI 연결 성공. Outlook에서 사용하세요.'; }
    else status.textContent = data.error || `키 등록에 실패했습니다 (HTTP ${res.status}).`;
  } catch { status.textContent = NOT_RUNNING; }
  finally { register.disabled = false; }
});

document.querySelector('#check')!.addEventListener('click', () => void check());
document.querySelector('#remove')!.addEventListener('click', async () => { await browser.storage.local.remove(['schoolApiKey', 'claudeApiKey']); status.textContent = '이전 브라우저 저장 키를 삭제했습니다.'; });
void check();
