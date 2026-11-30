import { runBlenderPython } from './blenderRunner.mjs';

runBlenderPython('scripts/blender/build_mindspace.py', process.argv.slice(2));
