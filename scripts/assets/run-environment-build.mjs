import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { repoRoot, runBlenderPython } from './blenderRunner.mjs';

const paintScript = path.join(
  repoRoot,
  'scripts',
  'assets',
  'paint-anime-environment-textures.mjs',
);
const rawDir = path.join(repoRoot, 'artwork', 'textures', 'environment', 'raw');
const requiredRaw = [
  'sky-morning.png',
  'distant-horizon.png',
  'foliage-cluster.png',
  'gouache-road.png',
  'gouache-sidewalk.png',
  'gouache-brick.png',
  'gouache-stucco.png',
  'gouache-roof.png',
  'storefront-signs.png',
  'storefront-interior.png',
  'vending-machine.png',
];

const needsPaint = requiredRaw.some((file) => !fs.existsSync(path.join(rawDir, file)));
if (needsPaint || process.argv.includes('--repaint')) {
  execFileSync(process.execPath, [paintScript], { stdio: 'inherit' });
}

runBlenderPython('scripts/blender/build_environment_asset.py');
