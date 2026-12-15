import { compilePack } from '@foundryvtt/foundryvtt-cli';
import { copyFile, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const staging = resolve(root, 'dist', 'crucible-content');
await rm(staging, { recursive: true, force: true });
await mkdir(resolve(staging, 'packs'), { recursive: true });
await copyFile(resolve(root, 'module.json'), resolve(staging, 'module.json'));
await compilePack(resolve(root, 'src', 'talents'), resolve(staging, 'packs', 'talents'));
console.log('Built dist/crucible-content');
