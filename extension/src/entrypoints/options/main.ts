import { browser } from '#imports';
import './style.css';
const status = document.querySelector<HTMLParagraphElement>('#status')!;
async function check() {
  try { const res = await fetch('http://127.0.0.1:8787/health', { signal: AbortSignal.timeout(3000) }); const data = await res.json(); status.textContent = res.ok && data.ok ? (data.configured ? '서버 연결 완료. Outlook에서 질문하세요.' : '시작 화면에서 API 키를 입력하고 챗봇 시작을 눌러주세요.') : '서버 응답을 확인해 주세요.'; }
  catch { status.textContent = '서버에 연결할 수 없습니다. 배포 폴더의 시작 파일을 먼저 열어 주세요.'; }
}
document.querySelector('#check')!.addEventListener('click', () => void check());
document.querySelector('#remove')!.addEventListener('click', async () => { await browser.storage.local.remove('schoolApiKey'); status.textContent = '이전 브라우저 저장 키를 삭제했습니다.'; });
void check();
