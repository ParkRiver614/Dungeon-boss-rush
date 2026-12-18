import { defineConfig } from '@playwright/test';

// E2E: 실제 브라우저에서 게임을 열고 키보드·마우스로 조작해 확인한다.
// 브라우저는 따로 내려받지 않고 PC에 깔린 Edge 를 쓴다.
export default defineConfig({
  testDir: 'e2e',
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'msedge',
    viewport: { width: 1280, height: 720 },
  },
  webServer: {
    command: 'npx serve -l 4173 .',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
  },
});
