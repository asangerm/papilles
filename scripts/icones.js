#!/usr/bin/env node
// Génère icons/icon-{180,192,512}.png et icons/icon.svg (aucune dépendance).
// Dessin : une assiette, un citron et une feuille sur fond vert sauge.

import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const dossier = join(dirname(fileURLToPath(import.meta.url)), '..', 'icons');
mkdirSync(dossier, { recursive: true });

// Formes dans un repère 512×512, de l'arrière vers l'avant.
const FORMES = [
  { type: 'rect', couleur: '#3E6A48' },
  { type: 'ellipse', cx: 256, cy: 262, rx: 172, ry: 172, angle: 0, couleur: '#FBF8F3' },
  { type: 'ellipse', cx: 256, cy: 262, rx: 138, ry: 138, angle: 0, couleur: '#F2EADC' },
  { type: 'ellipse', cx: 312, cy: 168, rx: 58, ry: 24, angle: -38, couleur: '#7FAE68' },
  { type: 'ellipse', cx: 250, cy: 270, rx: 104, ry: 76, angle: -18, couleur: '#F4BE2C' },
  { type: 'ellipse', cx: 160, cy: 300, rx: 18, ry: 14, angle: -18, couleur: '#F4BE2C' },
  { type: 'ellipse', cx: 340, cy: 240, rx: 18, ry: 14, angle: -18, couleur: '#F4BE2C' },
  { type: 'ellipse', cx: 222, cy: 246, rx: 40, ry: 18, angle: -18, couleur: '#FAD96E' },
];

const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

function dedans(f, x, y) {
  if (f.type === 'rect') return true;
  const a = (f.angle * Math.PI) / 180;
  const dx = x - f.cx, dy = y - f.cy;
  const u = dx * Math.cos(a) + dy * Math.sin(a);
  const v = -dx * Math.sin(a) + dy * Math.cos(a);
  return (u * u) / (f.rx * f.rx) + (v * v) / (f.ry * f.ry) <= 1;
}

function couleurEn(x, y) {
  for (let i = FORMES.length - 1; i >= 0; i--) if (dedans(FORMES[i], x, y)) return hex(FORMES[i].couleur);
  return [0, 0, 0];
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function bloc(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(taille) {
  const SS = 4; // sur-échantillonnage pour lisser les bords
  const brut = Buffer.alloc(taille * (taille * 3 + 1));
  const echelle = 512 / taille;
  for (let y = 0; y < taille; y++) {
    brut[y * (taille * 3 + 1)] = 0;
    for (let x = 0; x < taille; x++) {
      const somme = [0, 0, 0];
      for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
        const c = couleurEn((x + (sx + 0.5) / SS) * echelle, (y + (sy + 0.5) / SS) * echelle);
        somme[0] += c[0]; somme[1] += c[1]; somme[2] += c[2];
      }
      const o = y * (taille * 3 + 1) + 1 + x * 3;
      for (let k = 0; k < 3; k++) brut[o + k] = Math.round(somme[k] / (SS * SS));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(taille, 0); ihdr.writeUInt32BE(taille, 4);
  ihdr[8] = 8; ihdr[9] = 2; // 8 bits, RVB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', ihdr), bloc('IDAT', deflateSync(brut, { level: 9 })), bloc('IEND', Buffer.alloc(0)),
  ]);
}

for (const t of [180, 192, 512]) {
  writeFileSync(join(dossier, `icon-${t}.png`), png(t));
  console.log(`icons/icon-${t}.png`);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
${FORMES.map((f) => (f.type === 'rect'
    ? `  <rect width="512" height="512" rx="112" fill="${f.couleur}"/>`
    : `  <ellipse cx="${f.cx}" cy="${f.cy}" rx="${f.rx}" ry="${f.ry}" transform="rotate(${f.angle} ${f.cx} ${f.cy})" fill="${f.couleur}"/>`)).join('\n')}
</svg>
`;
writeFileSync(join(dossier, 'icon.svg'), svg);
console.log('icons/icon.svg');
