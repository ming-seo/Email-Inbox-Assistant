import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Email Inbox Assistant',
    description: 'Outlook 웹에서 메일 우선순위·할 일·질의응답을 제공하는 CSED356 HCI 팀프로젝트 익스텐션',
    permissions: ['storage', 'sidePanel'],
    host_permissions: ['https://genai.postech.ac.kr/*'],
    action: { default_title: 'To-Do Board 열기' },
  },
  webExt: {
    // dev 브라우저 프로필을 유지해서 Outlook 로그인이 매번 풀리지 않게 한다.
    chromiumArgs: ['--user-data-dir=./.wxt/chrome-data'],
    // dev 브라우저가 뜨면 Outlook을 바로 연다.
    startUrls: ['https://outlook.cloud.microsoft/mail/'],
  },
});
