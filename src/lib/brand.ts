// Brand colors [primary, secondary?, accent?]. Server-safe: does not import '@/lib/ci-store' (it imports useSyncExternalStore,
// which a server component cannot import). Same output as ciStyleCss({ colors, harmonize: true, active: true }).
import { ciTheme, ciThemeCss, parseHex, toHex } from '@/lib/ci-theme';
import { chartThemeCss } from '@/lib/chart-palette';

export const BRAND_COLORS: string[] = ['#9A4F2E','#6B7A4F','#D9A441'];

const norm = (s: string | undefined) => (s && parseHex(s) ? toHex(parseHex(s)!) : undefined);

function brandCss(colors: string[]): string {
  const [primary, secondary, decor] = colors.slice(0, 3).map(norm);
  if (!primary) return '';
  const theme = ciTheme({ primary, secondary, decor, harmonize: true });
  return `${ciThemeCss(theme)}\n${chartThemeCss({ primary, secondary: theme.info.secondary, decor: theme.info.decor })}`;
}

export const BRAND_CSS = brandCss(BRAND_COLORS);
