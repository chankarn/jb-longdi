// db-error screen (US-01 AC3), rendered on the server when the database does not answer.
import { EmptyState } from '@/components/EmptyState';

export function DbDown() {
  return (
    <main className="grid min-h-dvh place-items-center bg-paper p-6">
      <div className="max-w-md text-center">
        <EmptyState
          title="เชื่อมต่อฐานข้อมูลไม่ได้"
          description="ลองรัน docker compose up -d แล้วโหลดหน้านี้ใหม่ (ถ้ายังไม่ได้ seed ให้รัน npm run db:migrate และ npm run db:seed)"
          action={<a href="" className="inline-flex h-12 items-center rounded-pill bg-brand-600 px-6 text-sm font-semibold text-white hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">ลองใหม่</a>}
        />
      </div>
    </main>
  );
}
