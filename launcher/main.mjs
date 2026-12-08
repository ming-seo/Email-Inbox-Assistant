import { homedir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';
import { createLauncher } from './service.mjs';
const base = process.platform === 'win32' ? (process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local')) : join(homedir(), 'Library', 'Application Support');
try {
  const app = await createLauncher({ configPath: join(base, 'HCI Email Assistant', 'settings.json'), onQuit: () => process.exit(0) });
  app.server.on('error', e => {
    console.error(e.code === 'EADDRINUSE' ? '이미 서버가 실행 중입니다. 기존 서버 창을 닫고 다시 시작하세요.' : '실행에 실패했습니다. 다른 서버가 켜져 있는지 확인하세요.'); process.exitCode = 1;
  });
  app.server.listen(8787, '127.0.0.1', () => {
    console.log('메일 챗봇 시작 프로그램이 실행 중입니다. 이 창을 닫으면 챗봇도 종료됩니다.');
    console.log(app.keySaved ? '저장된 학교 API 키로 시작했습니다.' : 'Chrome의 확장 프로그램 설정(옵션) 화면에서 학교 API 키를 등록하세요.');
    console.log('서버 관리 화면(중지·키 삭제·종료)은 아래 주소에서 열 수 있습니다. 이 주소는 다른 사람에게 공유하지 마세요.');
    console.log(app.url);
    // 키는 확장 프로그램 설정에서 등록하므로 관리 화면은 EIA_OPEN_BROWSER=1일 때만 자동으로 연다.
    if (process.env.EIA_OPEN_BROWSER !== '1') return;
    const child = process.platform === 'win32' ? spawn('cmd.exe', ['/c', 'start', '', app.url], { windowsHide: true, stdio: 'ignore' }) : spawn('open', [app.url], { stdio: 'ignore' });
    child.on('error', () => console.log('브라우저에서 위 주소를 직접 열어주세요.'));
  });
} catch (e) { console.error(e.message); process.exitCode = 1; }
