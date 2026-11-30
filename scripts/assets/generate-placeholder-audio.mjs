import fs from 'node:fs';
import path from 'node:path';

const outputDir = path.resolve(import.meta.dirname, '../../public/audio');
fs.mkdirSync(outputDir, { recursive: true });

function writeMonoWav(filePath, sampleRate, durationSec, sampleFn) {
  const numSamples = Math.floor(sampleRate * durationSec);
  const dataSize = numSamples * 2;
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16); // PCM chunk size
  buffer.writeUInt16LE(1, 20); // PCM format
  buffer.writeUInt16LE(1, 22); // mono
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numSamples; i++) {
    const t = i / sampleRate;
    const raw = Math.max(-1, Math.min(1, sampleFn(t, durationSec)));
    buffer.writeInt16LE(Math.round(raw * 32767), 44 + i * 2);
  }

  fs.writeFileSync(filePath, buffer);
}

// 1. Peaceful morning street ambience (8.0s seamless loop):
// soft morning foliage breeze + distant quiet birds + warm subtle ambient pad
let noiseState = 1234567;
let lp1 = 0;
let lp2 = 0;
const birdWindows = [
  { t0: 1.15, dur: 0.14, f0: 2680, f1: 3420 },
  { t0: 1.36, dur: 0.11, f0: 3120, f1: 2850 },
  { t0: 4.55, dur: 0.16, f0: 2450, f1: 3180 },
  { t0: 4.78, dur: 0.12, f0: 2980, f1: 3550 },
  { t0: 4.95, dur: 0.1, f0: 2820, f1: 2620 },
];

writeMonoWav(path.join(outputDir, 'morning-ambient.wav'), 22050, 8.0, (t, dur) => {
  noiseState = (Math.imul(noiseState, 1664525) + 1013904223) >>> 0;
  const white = noiseState / 2147483648 - 1.0;

  // Dual-pole low-pass filtered soft wind air rustle modulated by slow morning gust
  lp1 += 0.045 * (white - lp1);
  lp2 += 0.025 * (lp1 - lp2);
  const gust = 0.65 + 0.35 * Math.sin((2 * Math.PI * t) / dur + 0.4);
  const breeze = lp2 * 0.16 * gust;

  // Very quiet warm cinematic morning chord underneath (loop-aligned frequencies)
  const breath = 0.72 + 0.28 * Math.sin((2 * Math.PI * t) / dur);
  const pad =
    (0.018 * Math.sin(2 * Math.PI * 196.0 * t) +
      0.013 * Math.sin(2 * Math.PI * 246.94 * t) +
      0.011 * Math.sin(2 * Math.PI * 293.66 * t)) *
    breath;

  // Distant serene neighborhood bird chirps (softly attenuated for street depth)
  let birds = 0;
  for (const b of birdWindows) {
    if (t >= b.t0 && t <= b.t0 + b.dur) {
      const u = (t - b.t0) / b.dur;
      const env = Math.sin(Math.PI * u) ** 2;
      const freq = b.f0 + (b.f1 - b.f0) * u;
      birds += Math.sin(2 * Math.PI * freq * t) * env * 0.032;
    }
  }

  // Seamless crossfade loop ends over first/last 0.08s
  const edgeFade = Math.min(1, t / 0.08, (dur - t) / 0.08);
  return (breeze + pad + birds) * edgeFade;
});

// 2. Gentle two-note smartphone notification chime (0.55s)
writeMonoWav(path.join(outputDir, 'notification-chime.wav'), 22050, 0.55, (t) => {
  const firstNote =
    t < 0.28 ? Math.sin(2 * Math.PI * 659.25 * t) * Math.exp(-t * 10) * Math.min(1, t * 80) : 0;
  const t2 = t - 0.14;
  const secondNote =
    t2 >= 0 ? Math.sin(2 * Math.PI * 880 * t2) * Math.exp(-t2 * 8) * Math.min(1, t2 * 80) : 0;
  return 0.25 * (firstNote + secondNote);
});

// 3. Soft UI confirmation tap (0.18s)
writeMonoWav(path.join(outputDir, 'ui-confirm.wav'), 22050, 0.18, (t) => {
  const env = Math.exp(-t * 24) * Math.min(1, t * 120);
  return 0.22 * Math.sin(2 * Math.PI * 523.25 * t) * env;
});

console.log('Generated morning ambience and WAV cues in public/audio/');
