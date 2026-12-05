import { browser } from '#imports';
import './style.css';
const field = document.querySelector<HTMLInputElement>('#key')!;
const status = document.querySelector<HTMLParagraphElement>('#status')!;
const ready = browser.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });
async function refresh() {
  await ready;
  const data = await browser.storage.local.get('schoolApiKey');
  status.textContent = data.schoolApiKey ? 'API 키가 저장되어 있습니다. (연결 성공 여부는 질문 시 확인됩니다.)' : '저장된 API 키가 없습니다.';
}
void refresh().catch(() => { status.textContent = '설정을 불러오지 못했습니다.'; });
document.querySelector('#settings')!.addEventListener('submit', async event => {
  event.preventDefault();
  const key = field.value.trim();
  if (!key || /\s/.test(key)) { status.textContent = '공백 없이 API 키를 입력하세요.'; return; }
  try { await ready; await browser.storage.local.set({ schoolApiKey: key }); field.value = ''; await refresh(); }
  catch { status.textContent = '키 저장에 실패했습니다. 다시 시도하세요.'; }
});
document.querySelector('#remove')!.addEventListener('click', async () => {
  try { await ready; await browser.storage.local.remove('schoolApiKey'); field.value = ''; await refresh(); }
  catch { status.textContent = '키 삭제에 실패했습니다.'; }
});
