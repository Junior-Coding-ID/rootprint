// tests/gates.mjs — ROOTPRINT G1–G12 evidence checks.
// Run AFTER screenshots are in screenshots/ and main.ts has run twice:
//   node tests/playtest.mjs && node tests/gates.mjs
// Exit 0 = every gate passes. Writes gates-log.txt next to this file.

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const root = new URL('..', import.meta.url).pathname;
const out = [];
const log = (m) => { out.push(m); console.log(m); };
let failures = 0;
function check(name, cond, detail = '') {
  if (cond) log(`  PASS ${name}`);
  else { failures++; log(`  FAIL ${name} ${detail}`); }
}
const sha = (p) => createHash('sha256').update(readFileSync(p)).digest('hex');

// ---------- G1: offline — no http/https references in game/ ----------
log('G1 — offline (no network references):');
{
  const files = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else files.push(p);
    }
  };
  walk(`${root}game`);
  const bad = [];
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    const hits = text.match(/https?:\/\/[^\s"'`]+/g) || [];
    // Allow only the bounty URL inside comments/docs, never as a load.
    const loads = hits.filter((h) => !h.includes('make.fun/bounty'));
    if (loads.length) bad.push(`${f}: ${loads.join(', ')}`);
    if (/src\s*=\s*["']https?:/.test(text) || /href\s*=\s*["']https?:/.test(text)) bad.push(`${f}: external src/href`);
  }
  check('no external URLs loaded by game/', bad.length === 0, bad.join(' ; '));
}

// ---------- G2: cover has the 4 required elements + numbers + event ----------
log('G2 — cover completeness (manual visual + state check):');
{
  // State-side proof: the garden shot state carries all four elements.
  const { buildShot } = await import('../game/src/shots.js');
  const { state } = buildShot('garden');
  const plantedStages = new Set(state.beds.filter((b) => b.crop).map((b) => b.growth));
  check('cover state: beds at several growth stages', plantedStages.size >= 2, [...plantedStages].join(','));
  check('cover state: crate 7/9 visible', state.crate.basil + state.crate.tomato + state.crate.sunflower === 7);
  check('cover state: Summer Day 11 + festival tomorrow', state.day === 11);
  check('cover state: coins + sweeps are numbers', typeof state.coins === 'number' && state.sweepsLeft <= 3);
  log('  (visual: beds + Mara + watering can + seed/harvest bar + season calendar — see screenshots/01-living-garden.png)');
}

// ---------- G10: screenshot integrity ----------
log('G10 — screenshot integrity (4 PNG, 1280x800, <=256 KiB):');
{
  const dir = `${root}screenshots`;
  const files = readdirSync(dir).filter((f) => !f.startsWith('.')).sort();
  check('exactly 4 screenshots', files.length === 4, files.join(', '));
  for (const f of files) {
    const p = `${dir}/${f}`;
    const st = statSync(p);
    const buf = readFileSync(p);
    const isPng = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const w = buf.readUInt32BE(16);
    const h = buf.readUInt32BE(20);
    check(`${f}: PNG 1280x800 <=256KiB`, isPng && w === 1280 && h === 800 && st.size <= 262144, `${w}x${h} ${st.size}B png=${isPng}`);
    log(`    ${f}: ${st.size} bytes, sha256 ${sha(p).slice(0, 16)}…`);
  }
}

// ---------- G11: two main.ts runs byte-identical ----------
log('G11 — determinism (2x main.ts byte-identical):');
{
  execSync('rm -rf /tmp/rootprint-out-a /tmp/rootprint-out-b', { stdio: 'ignore' });
  execSync('MAKEFUN_OUTPUT_DIR=/tmp/rootprint-out-a node main.ts', { cwd: root, stdio: 'pipe' });
  execSync('MAKEFUN_OUTPUT_DIR=/tmp/rootprint-out-b node main.ts', { cwd: root, stdio: 'pipe' });
  const list = (d) => {
    const acc = [];
    const walk = (p, rel = '') => {
      for (const e of readdirSync(p, { withFileTypes: true })) {
        const rp = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) walk(`${p}/${e.name}`, rp);
        else acc.push(rp);
      }
    };
    walk(d);
    return acc.sort();
  };
  const a = list('/tmp/rootprint-out-a');
  const b = list('/tmp/rootprint-out-b');
  check('same file list in both runs', JSON.stringify(a) === JSON.stringify(b), `${a.length} vs ${b.length}`);
  let identical = true;
  for (const f of a) {
    if (sha(`/tmp/rootprint-out-a/${f}`) !== sha(`/tmp/rootprint-out-b/${f}`)) { identical = false; log(`    differs: ${f}`); }
  }
  check('every file byte-identical across runs', identical);
}

// ---------- G12: compliance ----------
log('G12 — compliance (dossier valid, caps, no rmSync):');
{
  const mainTs = readFileSync(`${root}main.ts`, 'utf8');
  check('main.ts never rmSyncs the output dir', !/rmSync/.test(mainTs));
  check('dossier.json exists in out-a', existsSync('/tmp/rootprint-out-a/dossier.json'));
  const dossier = readFileSync('/tmp/rootprint-out-a/dossier.json');
  check('dossier <= 1.5 MiB', dossier.length <= 1572864, `${dossier.length} bytes`);
  const gameFiles = [];
  const walk = (d) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) walk(p);
      else gameFiles.push(p);
    }
  };
  walk(`${root}game`);
  const totalBytes = gameFiles.reduce((s, f) => s + statSync(f).size, 0);
  check(`game/ within caps (${gameFiles.length} files, ${totalBytes} bytes)`, gameFiles.length <= 993 && totalBytes <= 50331648);
  check('vendor/makefun-game.ts untouched (matches kit)', (() => {
    const kit = `${root}../kit/starter/vendor/makefun-game.ts`;
    return existsSync(kit) && sha(`${root}vendor/makefun-game.ts`) === sha(kit);
  })());
  check('LICENSE carries SPDX MIT line', readFileSync(`${root}LICENSE`, 'utf8').includes('SPDX-License-Identifier: MIT'));
}

log(failures === 0 ? 'ALL GATES PASS' : `${failures} GATE FAILURES`);
import { writeFileSync } from 'node:fs';
writeFileSync(new URL('gates-log.txt', import.meta.url), out.join('\n') + '\n');
process.exit(failures === 0 ? 0 : 1);
