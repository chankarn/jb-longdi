// Server-safe copy of THEME_INIT_SCRIPT from src/components/ThemeProvider.tsx (that file is 'use client', so a server
// layout must not import a string constant from it). Keep the storage key 'theme' identical to ThemeProvider's STORAGE_KEY.
export const THEME_INIT_SCRIPT = `try{var t=localStorage.getItem('theme');document.documentElement.setAttribute('data-theme',t==='dark'?'dark':'light')}catch(e){}`;
