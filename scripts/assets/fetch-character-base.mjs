import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const SOURCE_URL =
  'https://github.com/madjin/vrm-samples/raw/master/vroid/beta/HairSample_Male.vrm';
const EXPECTED_SHA256 = '7AECA142DABBC26BA0F5B9C998C8F3CB6DF341287D67788427AC837223785A3F';

const repoRoot = path.resolve(import.meta.dirname, '../..');
const targetPath = path.join(repoRoot, 'artwork', 'blender', 'sources', 'HairSample_Male.vrm');

fs.mkdirSync(path.dirname(targetPath), { recursive: true });

if (fs.existsSync(targetPath)) {
  const digest = crypto
    .createHash('sha256')
    .update(fs.readFileSync(targetPath))
    .digest('hex')
    .toUpperCase();
  if (digest === EXPECTED_SHA256) {
    console.log(`CC0 base model verified at ${targetPath}`);
    process.exit(0);
  }
}

console.log(`Downloading CC0 base model from ${SOURCE_URL}...`);
const response = await fetch(SOURCE_URL);
if (!response.ok) {
  throw new Error(`Failed to fetch CC0 base model: HTTP ${response.status}`);
}

const arrayBuffer = await response.arrayBuffer();
const buffer = Buffer.from(arrayBuffer);
const digest = crypto.createHash('sha256').update(buffer).digest('hex').toUpperCase();

if (digest !== EXPECTED_SHA256) {
  throw new Error(`SHA-256 mismatch: expected ${EXPECTED_SHA256}, got ${digest}`);
}

fs.writeFileSync(targetPath, buffer);
console.log(`Saved CC0 base model (${buffer.length} bytes) to ${targetPath}`);
