import { copyFile, readFile, writeFile } from 'node:fs/promises';

const read = async path => (await readFile(path, 'utf8')).replaceAll('\r\n', '\n');
const phaserRoot = 'node_modules/phaser/';
const emitterRoot = 'node_modules/eventemitter3/';
const phaser = JSON.parse(await read(phaserRoot + 'package.json'));
const emitter = JSON.parse(await read(emitterRoot + 'package.json'));
if (phaser.version !== '3.90.0' || emitter.version !== '5.0.4') {
  throw new Error('Review runtime licenses and bundled sources before changing these versions');
}

const bundle = await read(phaserRoot + 'dist/phaser-arcade-physics.js');
const emitterCode = await read(emitterRoot + 'index.js');
const emitterStart = emitterCode.indexOf('var has =');
const emitterEnd = emitterCode.indexOf('EventEmitter.EventEmitter = EventEmitter;') +
  'EventEmitter.EventEmitter = EventEmitter;'.length;
if (emitterStart < 0 || emitterEnd < emitterStart ||
    !bundle.includes(emitterCode.slice(emitterStart, emitterEnd))) {
  throw new Error('Embedded EventEmitter3 implementation has changed; review its license');
}

async function embeddedNotice(file, marker) {
  const source = await read(phaserRoot + file);
  const index = source.indexOf(marker);
  const start = source.lastIndexOf('/*', index);
  const end = source.indexOf('*/', index) + 2;
  if (index < 0 || start < 0 || end <= index || !bundle.includes(source.slice(start, end))) {
    throw new Error(`Review the embedded notice: ${file}`);
  }
  return source.slice(start, end).split('\n')
    .map(line => line.replace(/^\s*\/\*+\s?/, '').replace(/^\s*\*\/?\s?/, '')).join('\n').trim();
}

const notices = [
  ['Phaser 3.90.0 — MIT (official arcade-only build)', await read(phaserRoot + 'LICENSE.md')],
  ['EventEmitter3 5.0.4 — MIT', await read(emitterRoot + 'LICENSE')],
  ['Earcut 2.2.4 — ISC (embedded in Phaser)', await embeddedNotice('src/geom/polygon/Earcut.js', 'ISC License')],
  ['Simplify.js — BSD-2-Clause (embedded in Phaser)', await embeddedNotice('src/geom/polygon/Simplify.js', 'Copyright (c) 2017, Vladimir Agafonkin')]
];
await copyFile('LICENSE', 'dist/LICENSE.txt');
await writeFile('dist/THIRD_PARTY_NOTICES.txt',
  notices.map(([title, license]) => `${title}\n${license.trim()}\n`).join('\n'));
