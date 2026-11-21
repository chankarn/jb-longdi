export type AppErrorCode = 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'IN_USE' | 'IMAGE_DECODE' | 'IMAGE_TOO_LARGE' | 'INTERNAL' | 'DB_DOWN';
export interface AppError { code: AppErrorCode; message: string; fields?: Record<string, string> }
export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: AppError };

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const fail = (code: AppErrorCode, message: string, fields?: Record<string, string>): ActionResult<never> => ({ ok: false, error: { code, message, fields } });

export class AppFailure extends Error {
  constructor(public code: AppErrorCode, message: string, public fields?: Record<string, string>) { super(message); }
}

/** Run an action body; AppFailure → typed error, anything else → INTERNAL (logged, never thrown to the client). */
export async function guard<T>(name: string, fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    return ok(await fn());
  } catch (e) {
    if (e instanceof AppFailure) return fail(e.code, e.message, e.fields);
    console.error(`[action ${name}]`, e);
    return fail('INTERNAL', 'บันทึกไม่สำเร็จ ลองอีกครั้ง');
  }
}
