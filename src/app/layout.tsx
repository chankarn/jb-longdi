import type { Metadata } from 'next';
import './globals.css';
import { getLang } from '@/lib/i18n/server';
import { I18nProvider } from '@/lib/i18n/client';
import { FeedbackHost } from '@/components/feedback';
import { ThemeProvider } from '@/components/ThemeProvider';
import { THEME_INIT_SCRIPT } from '@/lib/theme-init';
import { BRAND_CSS } from '@/lib/brand';

export const metadata: Metadata = { title: 'ลองดิ' };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <style id="brand" dangerouslySetInnerHTML={{ __html: BRAND_CSS }} />
      </head>
      <body>
        <I18nProvider lang={lang}>
          <ThemeProvider>
            {children}
            <FeedbackHost />
          </ThemeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
