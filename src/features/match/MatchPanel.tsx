'use client';
// MatchPanel (new, UXUI §4.1): US-22 – US-26. Advice only; collapsible, remembered in localStorage.
import * as React from 'react';
import { ChevronDown, ChevronUp, CircleCheck, Info, TriangleAlert } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { cn } from '@/lib/utils';
import { runMatch, type Outfit } from './index';

const KEY = 'longdi:matchPanel:collapsed';

type Tone = 'ok' | 'warn' | 'info';
function Row({ tone, title, children }: { tone: Tone; title: string; children: React.ReactNode }) {
  const Icon = tone === 'ok' ? CircleCheck : tone === 'warn' ? TriangleAlert : Info;
  return (
    <li className={cn('flex gap-2.5 rounded-xl px-3 py-2 text-sm', tone === 'ok' && 'bg-ok-50 text-ok-700', tone === 'warn' && 'bg-warn-50 text-warn-700', tone === 'info' && 'bg-ink/[0.04] text-ink-soft')}>
      <Icon aria-hidden size={16} className="mt-0.5 shrink-0" />
      <span className="min-w-0"><span className="block text-xs font-semibold opacity-80">{title}</span>{children}</span>
    </li>
  );
}

export function MatchPanel({ outfit, className }: { outfit: Outfit; className?: string }) {
  const [collapsed, setCollapsed] = React.useState(false);
  React.useEffect(() => { try { setCollapsed(localStorage.getItem(KEY) === '1'); } catch { /* storage blocked */ } }, []);
  const toggle = () => setCollapsed((c) => { try { if (c) localStorage.removeItem(KEY); else localStorage.setItem(KEY, '1'); } catch { /* ignore */ } return !c; });

  const r = runMatch(outfit);
  const warnings = (r.color.level === 'warn' ? 1 : 0) + r.clashes.length + (r.formality.level === 'warn' ? 1 : 0);
  const summary = r.empty ? 'เลือกชิ้นงานเพื่อดูคำแนะนำ' : r.allGood ? 'ชุดนี้ดูเข้ากันดี' : `มีคำแนะนำ ${warnings} ข้อ`;

  return (
    <Card className={cn('space-y-3', className)} aria-live="polite">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-base text-ink">
          {r.empty ? <Info aria-hidden size={18} className="text-ink-mute" /> : r.allGood ? <CircleCheck aria-hidden size={18} className="text-ok-700" /> : <TriangleAlert aria-hidden size={18} className="text-warn-700" />}
          {summary}
        </h2>
        <Button variant="ghost" size="sm" className="size-10 shrink-0 p-0" onClick={toggle} aria-expanded={!collapsed} aria-label={collapsed ? 'ขยายคำแนะนำ' : 'ย่อคำแนะนำ'}>
          {collapsed ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        </Button>
      </div>
      {!collapsed && !r.empty && (
        <ul className="space-y-2">
          {r.allGood && <Row tone="ok" title="สรุป">ชุดนี้ดูเข้ากันดี</Row>}
          <Row tone={r.color.level} title={`สี · กลาง ${r.color.neutral} · เด่น ${r.color.accent}`}>{r.color.message}</Row>
          <Row tone="info" title="ความกลมกลืนของสี">{r.harmony.message}</Row>
          {r.clashes.map((c) => <Row key={c.ruleId} tone="warn" title="ทรง">{c.message}</Row>)}
          {r.formality.level === 'warn' && <Row tone="warn" title="ความทางการ">{r.formality.message}</Row>}
          {r.formality.level === 'ok' && <Row tone="ok" title="ความทางการ">ระดับใกล้เคียงกัน</Row>}
        </ul>
      )}
    </Card>
  );
}
