import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const repoRoot = path.resolve(import.meta.dirname, '../..');

export function findBlenderExecutable() {
  if (process.env.BLENDER_EXECUTABLE && fs.existsSync(process.env.BLENDER_EXECUTABLE)) {
    return process.env.BLENDER_EXECUTABLE;
  }

  const candidates = [
    'C:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe',
    'C:\\Program Files\\Blender Foundation\\Blender 5.0\\blender.exe',
    'C:\\Program Files\\Blender Foundation\\Blender 4.4\\blender.exe',
    'C:\\Program Files\\Blender Foundation\\Blender 4.3\\blender.exe',
    '/Applications/Blender.app/Contents/MacOS/Blender',
    '/usr/bin/blender',
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }

  return 'blender';
}

export function runBlenderPython(relativeScriptPath, args = []) {
  const scriptPath = path.join(repoRoot, relativeScriptPath);
  const blenderExe = findBlenderExecutable();
  console.log(`Using Blender executable: ${blenderExe}`);

  execFileSync(
    blenderExe,
    [
      '--background',
      '--factory-startup',
      '--python-exit-code',
      '1',
      '--python',
      scriptPath,
      '--',
      ...args,
    ],
    {
      stdio: 'inherit',
    },
  );
}
