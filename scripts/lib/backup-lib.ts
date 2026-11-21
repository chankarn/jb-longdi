// Pure helpers for backup/restore (US-33), unit-tested.
export const KEEP = 8;

/** backups/longdi-YYYYMMDD-HHmm.zip in local time */
export function backupName(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `longdi-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.zip`;
}

/** Which old backup files to delete so that only the newest KEEP remain (names sort chronologically). */
export function toPrune(names: string[], keep = KEEP): string[] {
  return names.filter((n) => /^longdi-\d{8}-\d{4}\.zip$/.test(n)).sort().reverse().slice(keep);
}

/** Upload paths to include: everything except the tmp folder. */
export const includeUpload = (rel: string) => !rel.split(/[\\/]/).includes('tmp');
