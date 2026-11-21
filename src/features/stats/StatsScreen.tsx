'use client';
// stats screen (UXUI §4.5): US-29.
import Link from 'next/link';
import { Layers, PackageOpen, Shirt } from 'lucide-react';
import { Button } from '@/components/ui';
import { AdminPageHeader, StatCard } from '@/components/admin/kit';
import { ChartCard } from '@/components/charts/ChartCard';
import { DonutChart } from '@/components/charts/DonutChart';
import { RankList } from '@/components/charts/RankList';
import { EmptyState } from '@/components/EmptyState';
import type { Stats } from '@/server/services/stats';

const pct = (v: number, t: number) => (t ? Math.round((v / t) * 100) : 0);

/** Share by primary color with the garment's real hex (kit DonutChart only supports palette slots → [design][DEVIATION]). */
function ColorShare({ data, total }: { data: Stats['byColor']; total: number }) {
  const top = data.slice(0, 8);
  const rest = data.slice(8).reduce((a, b) => a + b.value, 0);
  return (
    <div className="space-y-3">
      <div className="flex h-6 w-full overflow-hidden rounded-pill border border-ink/10" role="img" aria-label={top.map((c) => `${c.label} ${pct(c.value, total)}%`).join(', ')}>
        {top.map((c) => <span key={c.id} style={{ width: `${pct(c.value, total)}%`, backgroundColor: c.hex }} className="h-full border-r border-surface last:border-r-0" />)}
        {rest > 0 && <span style={{ width: `${pct(rest, total)}%` }} className="h-full bg-ink-mute" />}
      </div>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-3">
        {top.map((c) => (
          <li key={c.id} className="flex min-w-0 items-center gap-2">
            <span aria-hidden className="size-3 shrink-0 rounded-full border border-ink/15" style={{ backgroundColor: c.hex }} />
            <span className="truncate text-ink-soft">{c.label}</span>
            <span className="ml-auto tabular-nums text-ink">{pct(c.value, total)}%</span>
          </li>
        ))}
        {rest > 0 && <li className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-full bg-ink-mute" /><span className="text-ink-soft">อื่นๆ</span><span className="ml-auto tabular-nums">{pct(rest, total)}%</span></li>}
      </ul>
    </div>
  );
}

export function StatsScreen({ stats }: { stats: Stats }) {
  if (stats.items === 0) {
    return (
      <div className="space-y-5">
        <AdminPageHeader title="สถิติตู้" />
        <EmptyState card title="ยังไม่มีข้อมูลสถิติ" description="เพิ่มเสื้อผ้าในตู้ก่อน" action={<Link href="/wardrobe/new"><Button size="sm">เพิ่มชิ้นแรก</Button></Link>} />
      </div>
    );
  }
  return (
    <div className="space-y-5">
      <AdminPageHeader title="สถิติตู้" />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="ชิ้นทั้งหมด" value={stats.items} icon={<Shirt size={18} />} />
        <StatCard label="ลุคทั้งหมด" value={stats.outfits} icon={<Layers size={18} />} />
        <StatCard label="ยังไม่เคยอยู่ในลุค" value={stats.unused} icon={<PackageOpen size={18} />} tone={stats.unused ? 'warn' : 'default'} />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title="สัดส่วนตามหมวด" table={{ columns: ['หมวด', 'ชิ้น'], rows: stats.byCategory.map((c) => [c.label, String(c.value)]) }}>
          <DonutChart data={stats.byCategory.map((c, i) => ({ label: c.label, value: c.value, slot: i }))} centerLabel="ชิ้น" centerValue={String(stats.items)} valueFormat={(n) => `${n} ชิ้น`} />
        </ChartCard>
        <ChartCard title="สัดส่วนตามสีหลัก" table={{ columns: ['สี', 'ชิ้น'], rows: stats.byColor.map((c) => [c.label, String(c.value)]) }}>
          <ColorShare data={stats.byColor} total={stats.items} />
        </ChartCard>
        <ChartCard title="ใช้ในลุคบ่อยที่สุด" empty={!stats.mostUsed.length} emptyText="ยังไม่มีลุค">
          <RankList items={stats.mostUsed.map((r) => ({ label: r.label, value: r.value }))} valueFormat={(n) => `${n} ลุค`} />
        </ChartCard>
        <ChartCard title="ใช้น้อยที่สุด / ยังไม่เคยใช้">
          <RankList items={stats.leastUsed.map((r) => ({ label: r.label, value: r.value }))} valueFormat={(n) => `${n} ลุค`} slot={3} />
        </ChartCard>
      </div>
    </div>
  );
}
