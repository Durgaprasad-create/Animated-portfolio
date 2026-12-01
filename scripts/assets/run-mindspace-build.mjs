import { runBlenderPython } from './blenderRunner.mjs';

runBlenderPython('scripts/blender/build_mindspace.py', process.argv.slice(2));

runBlenderPython('scripts/blender/build_mindspace_details.py');
