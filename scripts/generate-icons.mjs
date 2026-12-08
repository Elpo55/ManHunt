// Génère les icônes PNG de l application mobile (sans dépendance) : emblème « réticule ».
// Usage : node scripts/generate-icons.mjs
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x + 0.5, y + 0.5, size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0)),
  ]);
}
// Direction « tactique » (v0.6.0) : réticule radar vert néon, point rouge.
const BG = [7, 9, 10], GREEN = [61, 255, 143], DIM = [30, 110, 66], RED = [255, 77, 77];
function mix(a, b, t) { return a.map((v, i) => Math.round(v * (1 - t) + b[i] * t)); }
// Distance d'un point au segment [a, b].
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
function emblem(scale) {
  return (x, y, size) => {
    const k = 64 / scale / size; // unités de dessin par pixel
    const u = (x / size - 0.5) * 64 / scale, v = (y / size - 0.5) * 64 / scale;
    const d = Math.hypot(u, v);
    // Couverture anticrénelée d'un trait d'épaisseur w (en unités) à la distance dist.
    const cov = (dist, w) => Math.max(0, Math.min(1, (w / 2 - dist) / k + 0.5));
    let col = BG;
    col = mix(col, DIM, cov(Math.abs(d - 15), 1.6));                       // anneau intérieur
    col = mix(col, GREEN, cov(Math.abs(d - 24), 2.4));                     // anneau extérieur
    col = mix(col, DIM, cov(segDist(u, v, 0, 0, 17, -17), 1.4));           // aiguille de balayage
    const ticks = [[0, -31, 0, -19], [0, 19, 0, 31], [-31, 0, -19, 0], [19, 0, 31, 0]];
    for (const [ax, ay, bx, by] of ticks) col = mix(col, GREEN, cov(segDist(u, v, ax, ay, bx, by), 3));
    col = mix(col, GREEN, Math.max(0, Math.min(1, (3.2 - d) / k + 0.5))); // point central
    const dr = Math.hypot(u - 12.5, v + 12.5);
    col = mix(col, RED, Math.max(0, Math.min(1, (2.6 - dr) / k + 0.5)));    // cible
    return [...col, 255];
  };
}
// Variante transparente (premier plan adaptatif / monochrome / splash).
function emblemAlpha(scale, mono = false) {
  const base = emblem(scale);
  return (x, y, size) => {
    const [r, g, b] = base(x, y, size);
    const a = Math.max(Math.abs(r - BG[0]), Math.abs(g - BG[1]), Math.abs(b - BG[2]));
    if (a < 6) return [0, 0, 0, 0];
    const alpha = Math.min(255, a * 2.2);
    return mono ? [255, 255, 255, alpha] : [r, g, b, alpha];
  };
}
const OUT = "apps/mobile/assets";
mkdirSync(OUT, { recursive: true });
writeFileSync(`${OUT}/icon.png`, png(1024, emblem(0.86)));
writeFileSync(`${OUT}/android-icon-foreground.png`, png(1024, emblemAlpha(0.62)));
writeFileSync(`${OUT}/android-icon-background.png`, png(1024, () => [...BG, 255]));
writeFileSync(`${OUT}/android-icon-monochrome.png`, png(1024, emblemAlpha(0.62, true)));
writeFileSync(`${OUT}/splash-icon.png`, png(512, emblemAlpha(0.9)));
writeFileSync(`${OUT}/favicon.png`, png(48, emblem(1)));
// Écran de démarrage natif vide (fond seul) : l'animation de lancement (LaunchIntro) construit l'emblème.
writeFileSync(`${OUT}/splash-blank.png`, png(64, () => [0, 0, 0, 0]));
console.log(`Icônes générées dans ${OUT}/`);
