import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, runBlenderPython } from './blenderRunner.mjs';

const fetchScript = path.join(repoRoot, 'scripts', 'assets', 'fetch-character-base.mjs');
const baseVrm = path.join(repoRoot, 'artwork', 'blender', 'sources', 'HairSample_Male.vrm');

if (!fs.existsSync(baseVrm)) {
  execFileSync(process.execPath, [fetchScript], { stdio: 'inherit' });
}

runBlenderPython('scripts/blender/build_character_asset.py');
