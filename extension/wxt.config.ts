import { resolve } from 'node:path';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Email Inbox Assistant',
    description: 'Outlook 웹에서 메일 우선순위·할 일·질의응답을 제공하는 CSED356 HCI 팀프로젝트 익스텐션',
    permissions: ['storage', 'sidePanel'],
    host_permissions: ['https://genai.postech.ac.kr/*', 'https://api.anthropic.com/*'],
    action: { default_title: 'To-Do Board 열기' },
  },
  webExt: {
    // dev 브라우저 프로필을 유지해서 Outlook 로그인·API 키가 매번 풀리지 않게 한다.
    // (--user-data-dir 인자는 web-ext가 임시 프로필로 덮어써서 효과가 없었다)
    chromiumProfile: resolve('.wxt/chrome-data'),
    keepProfileChanges: true,
    // dev 브라우저가 뜨면 Outlook을 바로 연다.
    startUrls: ['https://outlook.cloud.microsoft/mail/'],
  },
});
