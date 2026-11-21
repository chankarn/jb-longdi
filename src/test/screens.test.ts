// Static checks for screen-level stories. Visual behaviour is verified with screenshots at the checkpoint
// (375 / 1280 px, light + dark); these tests pin the source decisions that make it true.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const read = (p: string) => fs.readFileSync(path.resolve(p), 'utf8');
const appFiles: string[] = [];
const walk = (d: string) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(tsx?|css)$/.test(p)) appFiles.push(p); } };
['src/app', 'src/features', 'src/server', 'src/lib/validation.ts'].forEach((p) => (fs.statSync(p).isDirectory() ? walk(p) : appFiles.push(p)));
const pkg = JSON.parse(read('package.json'));

describe('US-01 run locally', () => {
  it('US-01 AC1, US-01 AC2: dev serves on 0.0.0.0:3500; health route exists', () => {
    expect(pkg.scripts.dev).toBe('next dev -H 0.0.0.0 -p 3500');
    expect(read('src/app/api/health/route.ts')).toContain("db: 'up'");
  });
  it('US-01 AC3: DB failures show a Thai message, not a stack trace', () => {
    const e = read('src/app/DbDown.tsx') + read('src/app/(app)/layout.tsx');
    expect(e).toContain('title="เชื่อมต่อฐานข้อมูลไม่ได้"'); expect(e).toContain('ลองรัน docker compose up -d'); expect(e).toContain('return <DbDown />');
  });
});

describe('US-07 / US-09 wardrobe grid', () => {
  const src = read('src/features/wardrobe/WardrobeScreen.tsx');
  it('US-07 AC1: photo thumb or swatch per card', () => { expect(src).toContain('photoThumbPath'); expect(src).toContain('<Swatch'); });
  it('US-07 AC2: empty wardrobe state', () => { expect(src).toContain('ตู้ยังว่าง'); expect(src).toContain('เพิ่มชิ้นแรก'); });
  it('US-07 AC3: 2 columns at 375 px, ≥ 5 at 1280 px', () => { expect(src).toMatch(/grid-cols-2\b/); expect(src).toMatch(/xl:grid-cols-5\b/); });
  it('US-09 AC1, US-09 AC2: kit MediaLightbox with arrow navigation over the filtered photos', () => {
    expect(src).toContain('<MediaLightbox'); expect(src).toContain('onIndexChange'); expect(src).toContain('items.filter((i) => i.photoPath)');
  });
});

describe('US-12 / US-18 dress-up layout', () => {
  const src = read('src/features/dress-up/DressUpScreen.tsx');
  it('US-12 AC1: stage + side picker with four tabs; match panel beside/below', () => {
    expect(src).toMatch(/top: 'เสื้อ', outer: 'ตัวนอก', bottom: 'กางเกง', shoes: 'รองเท้า'/);
    expect(src).toContain('<MatchPanel'); expect(src).toContain('xl:grid-cols-[16rem_minmax(0,1fr)_380px]');
  });
  it('US-12 AC2: on mobile the avatar is ≤ 55 % of the screen height', () => { expect(src).toContain('h-[min(55vh,480px)]'); });
  it('US-12 AC3: each tab lists the wardrobe items of that category', () => { expect(src).toContain('bySlot[tab].map'); });
  it('US-18 AC1, US-18 AC4: trial mode lists every catalog style and links to a prefilled form', () => {
    expect(src).toContain('catalog.styles.filter((x) => x.categoryKey === tab)');
    expect(read('src/features/dress-up/TrialPicker.tsx')).toContain('/wardrobe/new?');
  });
});

describe('US-30 / US-31 / US-32 theme, mobile, LAN', () => {
  it('US-30 AC1, US-30 AC3: kit theme toggle in the shell; no Tailwind dark: classes anywhere', () => {
    expect(read('src/components/AppShell.tsx')).toContain('<ThemeToggle');
    for (const f of appFiles) expect(read(f), f).not.toMatch(/\bdark:[a-z]/);
  });
  it('US-30 AC2: garment outlines use a theme token so dark garments separate from the dark stage', () => {
    expect(read('src/features/avatar/Avatar.tsx')).toContain('stroke:rgb(var(--ink-soft))');
  });
  it('US-31 AC1: swatch targets are 44 px; US-31 AC2: photo input never forces the camera [amend A1]', () => {
    expect(read('src/features/wardrobe/ColorPicker.tsx')).toContain('size-11');
    for (const f of appFiles) expect(read(f), f).not.toMatch(/\bcapture=/);
  });
  it('US-32 AC1: LAN dev origins allowed and images use relative /uploads URLs', () => {
    expect(read('next.config.ts')).toContain("allowedDevOrigins: ['192.168.*.*'");
    for (const f of appFiles) expect(read(f), f).not.toMatch(/https?:\/\/(localhost|127\.0\.0\.1)[^'"`]*\/uploads/);
  });
  it('US-32 AC2: README explains ipconfig and the firewall rule', () => {
    const readme = read('README.md');
    expect(readme).toContain('ipconfig'); expect(readme).toContain('New-NetFirewallRule');
  });
});
