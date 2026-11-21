// Visual QA capture for ลองดิ Phase 1 (run with the dev server on :3500 and demo data seeded).
export default {
  baseUrl: 'http://localhost:3500',
  outDir: 'docs/pipeline/screens',
  routes: [
    { path: '/', label: 'dress-up', waitFor: 'main svg[role=img]' },
    { path: '/wardrobe', label: 'wardrobe', waitFor: 'main ul' },
    { path: '/wardrobe/new', label: 'item-form', waitFor: 'main form' },
    { path: '/outfits', label: 'outfits', waitFor: 'main ul' },
    { path: '/stats', label: 'stats', waitFor: 'main' },
    { path: '/settings', label: 'settings', waitFor: 'main form' },
    { path: '/settings/styles', label: 'settings-styles', waitFor: 'main' },
    { path: '/settings/deleted', label: 'settings-deleted', waitFor: 'main' },
  ],
  setTheme: async (page, scheme) => {
    await page.evaluate((s) => { localStorage.setItem('theme', s); document.documentElement.setAttribute('data-theme', s); }, scheme);
  },
  font: 'Anuphan',
  viewports: [{ label: 'desktop', width: 1440, height: 900 }, { label: 'mobile', width: 390, height: 844 }],
  schemes: ['light', 'dark'],
  timeoutMs: 20000,
};
