'use client';
// settings-deleted screen (UXUI §4.8): US-11 AC2/AC3, US-21.
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Trash, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { DataTable, type Column } from '@/components/admin/kit';
import { EmptyState } from '@/components/EmptyState';
import { confirmDialog, toast } from '@/components/feedback';
import { formatDate } from '@/lib/utils';
import { Swatch } from '@/features/avatar/Swatch';
import { purgeItemAction, restoreItemAction } from '@/server/actions/items';
import type { ItemView } from '@/server/services/items';

type Row = ItemView & { outfitCount: number };

export function DeletedList({ rows }: { rows: Row[] }) {
  const router = useRouter();
  async function restore(r: Row) {
    const x = await restoreItemAction(r.id);
    if (!x.ok) return toast.error(x.error.message);
    toast.success('กู้คืนแล้ว', { description: r.label });
    router.refresh();
  }
  async function purge(r: Row) {
    if (!(await confirmDialog(`ลบ ${r.label} ถาวร?`, { danger: true, description: 'ลบถาวรแล้วกู้คืนไม่ได้ รูปจะถูกลบด้วย', confirmLabel: 'ลบถาวร' }))) return;
    const x = await purgeItemAction(r.id);
    if (!x.ok) return toast.error(x.error.message);
    toast.success('ลบถาวรแล้ว');
    router.refresh();
  }
  if (!rows.length) return <EmptyState card title="ไม่มีชิ้นที่ลบ" description="ชิ้นที่ลบจากตู้จะมาอยู่ที่นี่ กู้คืนได้" />;
  const columns: Column<Row>[] = [
    {
      key: 'item', header: 'ชิ้นงาน',
      render: (r) => (
        <span className="flex min-w-0 items-center gap-3">
          <span className="block h-12 w-10 shrink-0 overflow-hidden rounded-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {r.photoThumbPath ? <img src={`/uploads/${r.photoThumbPath}`} alt="" className="h-full w-full object-cover" /> : <Swatch primary={r.color.hex} secondary={r.secondary?.hex} pattern={r.pattern} material={r.material} label={r.color.nameTh} />}
          </span>
          <span className="min-w-0"><span className="block truncate font-medium text-ink">{r.label}</span><span className="block text-xs text-ink-mute">{r.styleNameTh}</span></span>
        </span>
      ),
    },
    { key: 'at', header: 'ลบเมื่อ', className: 'w-28', render: (r) => <span className="text-sm text-ink-soft">{r.deletedAt ? formatDate(r.deletedAt) : '—'}</span> },
    { key: 'n', header: 'อยู่ในลุค', className: 'w-20', render: (r) => <span className="text-sm tabular-nums">{r.outfitCount} ลุค</span> },
    {
      key: 'act', header: '', className: 'w-48',
      render: (r) => (
        <span className="flex flex-wrap justify-end gap-2">
          <Button size="sm" variant="outline" onClick={() => void restore(r)}><Undo2 size={14} /> กู้คืน</Button>
          <Button size="sm" variant="ghost" className="text-danger-700 hover:bg-danger-50" onClick={() => void purge(r)}><Trash size={14} /> ลบถาวร</Button>
        </span>
      ),
    },
  ];
  return <DataTable columns={columns} rows={rows} />;
}
