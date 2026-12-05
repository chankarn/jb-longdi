#!/usr/bin/env node
// Run a scripts/blender/*.py file in Blender without the UI (ADR-P2-1):
//   node scripts/run-blender.mjs scripts/blender/build.py -- --out public/3d [--only a,b]
// Needs BLENDER_EXE (path to blender.exe). MPFB must be enabled in the user preferences (no --factory-startup).
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [script, ...rest] = process.argv.slice(2);
const exe = process.env.BLENDER_EXE;
if (!script) { console.error('usage: node scripts/run-blender.mjs <script.py> [-- args]'); process.exit(2); }
if (!exe || !fs.existsSync(exe)) {
  console.error('BLENDER_EXE is not set or does not exist. Set it to your blender.exe, e.g. $env:BLENDER_EXE="E:\blender.exe"');
  process.exit(2);
}
const args = rest[0] === '--' ? rest.slice(1) : rest;
const r = spawnSync(exe, ['-b', '--python-exit-code', '1', '--python', path.resolve(script), '--', '--repo', process.cwd(), ...args], { stdio: 'inherit' });
process.exit(r.status ?? 1);
