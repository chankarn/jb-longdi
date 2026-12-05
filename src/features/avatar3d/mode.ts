// 2D / 3D avatar mode (US-39): stored choice, WebGL2 support, automatic fallback on slow devices. No three here.
import { create } from 'zustand';

export type AvatarMode = '2d' | '3d';
export const MODE_KEY = 'longdi.avatarMode';
export const AUTO_KEY = 'longdi.avatarModeAuto';

/** Stored value (anything but '2d' / '3d' counts as none) + WebGL2 support → starting mode. */
export function initialMode(stored: string | null, webgl2: boolean): { mode: AvatarMode; canUse3D: boolean } {
  if (!webgl2) return { mode: '2d', canUse3D: false };
  return { mode: stored === '2d' ? '2d' : '3d', canUse3D: true };
}

function median(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
}

/** Median frame time over the first 3 s above 50 ms (< 20 fps), once per device. */
export function shouldAutoFallback(frameMs: number[], alreadyAuto: boolean): boolean {
  if (alreadyAuto || !frameMs.length) return false;
  return median(frameMs) > 50;
}

/** `?fps=1` readout (SA_BLUEPRINT §11): fps from the median frame time; 0 with no frames. */
export function medianFps(frameMs: number[]): number {
  if (!frameMs.length) return 0;
  const m = median(frameMs);
  return m > 0 ? 1000 / m : 0;
}

const read = (k: string) => { try { return window.localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v: string) => { try { window.localStorage.setItem(k, v); } catch { /* private mode: keep in memory */ } };

function hasWebGL2(): boolean {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

interface ModeState {
  hydrated: boolean; mode: AvatarMode; canUse3D: boolean; auto: boolean; ignoreMissing: boolean;
  /** Read localStorage + WebGL2 support. Call from useEffect only. */
  hydrate: () => void;
  /** User choice: remembered. */
  setMode: (m: AvatarMode) => void;
  /** Temporary switch to 2D (load error, context lost): not remembered. */
  fallback2d: () => void;
  /** Slow device: switch to 2D, remember it, never measure again. */
  markSlow: () => void;
  setIgnoreMissing: (b: boolean) => void;
}

export const useAvatarMode = create<ModeState>((set, get) => ({
  hydrated: false, mode: '2d', canUse3D: false, auto: false, ignoreMissing: false,
  hydrate: () => {
    if (get().hydrated) return;
    set({ ...initialMode(read(MODE_KEY), hasWebGL2()), auto: read(AUTO_KEY) === '1', hydrated: true });
  },
  setMode: (m) => { if (m === '3d' && !get().canUse3D) return; write(MODE_KEY, m); set({ mode: m }); },
  fallback2d: () => set({ mode: '2d' }),
  markSlow: () => { write(MODE_KEY, '2d'); write(AUTO_KEY, '1'); set({ mode: '2d', auto: true }); },
  setIgnoreMissing: (b) => set({ ignoreMissing: b }),
}));
