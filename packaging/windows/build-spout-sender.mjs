#!/usr/bin/env node
// Build the Windows Spout2 sender helper. Non-Windows builds intentionally skip it.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC_DIR = path.join(ROOT, 'packaging', 'windows', 'spout-sender');
const OUT_DIR = path.join(ROOT, 'build');
const OUT_BIN = path.join(OUT_DIR, 'folia-spout-sender.exe');

if (process.platform !== 'win32') {
  console.log('[spout-sender] non-Windows host, skipping build');
  process.exit(0);
}

mkdirSync(OUT_DIR, { recursive: true });
execFileSync('cargo', ['build', '--release'], { stdio: 'inherit', cwd: SRC_DIR });
copyFileSync(path.join(SRC_DIR, 'target', 'release', 'folia-spout-sender.exe'), OUT_BIN);
console.log(`[spout-sender] built ${OUT_BIN}`);
