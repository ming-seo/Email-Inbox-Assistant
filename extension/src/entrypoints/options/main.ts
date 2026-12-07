import { browser } from '#imports';
import './style.css';

const ready = browser.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' });

/** 키 하나(학교·Claude)를 저장·삭제하는 폼을 연결한다. */
function setupKeyForm(prefix: 'school' | 'claude', storageKey: 'schoolApiKey' | 'claudeApiKey', savedText: string) {
  const field = document.querySelector<HTMLInputElement>(`#${prefix}-key`)!;
  const status = document.querySelector<HTMLParagraphElement>(`#${prefix}-status`)!;

  async function refresh() {
    await ready;
    const data = await browser.storage.local.get(storageKey);
    status.textContent = data[storageKey] ? savedText : '저장된 API 키가 없습니다.';
  }
  void refresh().catch(() => { status.textContent = '설정을 불러오지 못했습니다.'; });

  document.querySelector(`#${prefix}`)!.addEventListener('submit', async (event) => {
    event.preventDefault();
    const key = field.value.trim();
    if (!key || /\s/.test(key)) { status.textContent = '공백 없이 API 키를 입력하세요.'; return; }
    try { await ready; await browser.storage.local.set({ [storageKey]: key }); field.value = ''; await refresh(); }
    catch { status.textContent = '키 저장에 실패했습니다. 다시 시도하세요.'; }
  });
  document.querySelector(`#${prefix}-remove`)!.addEventListener('click', async () => {
    try { await ready; await browser.storage.local.remove(storageKey); field.value = ''; await refresh(); }
    catch { status.textContent = '키 삭제에 실패했습니다.'; }
  });
}

setupKeyForm('school', 'schoolApiKey', 'API 키가 저장되어 있습니다. (연결 성공 여부는 질문 시 확인됩니다.)');
setupKeyForm('claude', 'claudeApiKey', 'API 키가 저장되어 있습니다. Outlook을 새로고침하면 메일 분석에 쓰입니다.');
