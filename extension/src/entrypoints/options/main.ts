import { browser } from '#imports';
import './style.css';
const status = document.querySelector<HTMLParagraphElement>('#status')!;
async function check() {
  try { const res = await fetch('http://127.0.0.1:8787/health', { signal: AbortSignal.timeout(3000) }); const data = await res.json(); status.textContent = res.ok && data.ok ? (data.configured ? '서버 연결 완료. Outlook에서 질문하세요.' : '서버는 실행 중이지만 server/.env에 API 키 설정이 필요합니다.') : '서버 응답을 확인해 주세요.'; }
  catch { status.textContent = '서버에 연결할 수 없습니다. 실행 스크립트를 먼저 열어 주세요.'; }
}
document.querySelector('#check')!.addEventListener('click', () => void check());
document.querySelector('#remove')!.addEventListener('click', async () => { await browser.storage.local.remove('schoolApiKey'); status.textContent = '이전 브라우저 저장 키를 삭제했습니다.'; });
void check();
