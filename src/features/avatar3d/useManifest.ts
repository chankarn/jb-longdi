'use client';
// public/3d/manifest.json as React state (loaded once per page, shared through loadManifest's cache).
import * as React from 'react';
import { loadManifest, type Manifest3D } from './manifest';

export function useManifest(enabled: boolean): { manifest: Manifest3D | null; error: boolean } {
  const [state, setState] = React.useState<{ manifest: Manifest3D | null; error: boolean }>({ manifest: null, error: false });
  React.useEffect(() => {
    if (!enabled || state.manifest) return;
    let live = true;
    setState((st) => (st.error ? { manifest: null, error: false } : st)); // a new attempt clears the old error
    loadManifest().then((m) => live && setState({ manifest: m, error: false })).catch(() => live && setState({ manifest: null, error: true }));
    return () => { live = false; };
  }, [enabled, state.manifest]);
  return state;
}
