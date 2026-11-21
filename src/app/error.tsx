'use client';
// db-error screen (US-01 AC3): friendly Thai message instead of a stack trace.
import { TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui';
import { EmptyState } from '@/components/EmptyState';

const isDbDown = (e: Error & { digest?: string }) => /ECONNREFUSED|connect|database|postgres|No owner/i.test(`${e.message} ${e.name}`);

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const db = isDbDown(error);
  return (
    <main className="grid min-h-dvh place-items-center bg-paper p-6">
      <div className="max-w-md text-center">
        <TriangleAlert aria-hidden className="mx-auto mb-4 text-warn-700" size={40} />
        <EmptyState
          title={db ? 'เชื่อมต่อฐานข้อมูลไม่ได้' : 'เกิดข้อผิดพลาด'}
          description={db ? 'ลองรัน docker compose up -d แล้วกดลองใหม่ (ถ้ายังไม่ได้ seed ให้รัน npm run db:migrate และ npm run db:seed)' : 'ลองใหม่อีกครั้ง'}
          action={<Button onClick={reset}>ลองใหม่</Button>}
        />
      </div>
    </main>
  );
}
