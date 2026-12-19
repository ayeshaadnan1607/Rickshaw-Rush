/**
 * Builds the app icon PNG from simple shapes, with no libraries.
 * Run it with: node tools/make-icon.mjs assets/icons/icon.png
 */
import { deflateSync } from "node:zlib";
import { writeFileSync } from "node:fs";

const S = 512;
const SS = 2;
const W = S * SS;
const buf = new Uint8ClampedArray(W * W * 4);

const hex = (c) => [
  parseInt(c.slice(1, 3), 16),
  parseInt(c.slice(3, 5), 16),
  parseInt(c.slice(5, 7), 16),
];

function blend(x, y, rgb, a = 1) {
  if (x < 0 || y < 0 || x >= W || y >= W) return;
  const i = (y * W + x) * 4;
  buf[i] = buf[i] * (1 - a) + rgb[0] * a;
  buf[i + 1] = buf[i + 1] * (1 - a) + rgb[1] * a;
  buf[i + 2] = buf[i + 2] * (1 - a) + rgb[2] * a;
  buf[i + 3] = Math.max(buf[i + 3], 255 * a + buf[i + 3] * (1 - a));
}

function roundRect(x0, y0, w, h, r, color, alpha = 1) {
  const c = hex(color);
  for (let y = Math.floor(y0 * SS); y < Math.ceil((y0 + h) * SS); y += 1) {
    for (let x = Math.floor(x0 * SS); x < Math.ceil((x0 + w) * SS); x += 1) {
      const px = x / SS;
      const py = y / SS;
      const cx = Math.min(Math.max(px, x0 + r), x0 + w - r);
      const cy = Math.min(Math.max(py, y0 + r), y0 + h - r);
      const d = Math.hypot(px - cx, py - cy);
      if (d <= r) blend(x, y, c, Math.min(1, Math.max(0, r - d + 0.5)) * alpha);
    }
  }
}

function circle(cx, cy, r, color, alpha = 1) {
  const c = hex(color);
  for (let y = Math.floor((cy - r) * SS); y < Math.ceil((cy + r) * SS); y += 1) {
    for (let x = Math.floor((cx - r) * SS); x < Math.ceil((cx + r) * SS); x += 1) {
      const d = Math.hypot(x / SS - cx, y / SS - cy);
      if (d <= r) blend(x, y, c, Math.min(1, Math.max(0, r - d + 0.5)) * alpha);
    }
  }
}

function ellipse(cx, cy, rx, ry, color, alpha) {
  const c = hex(color);
  for (let y = Math.floor((cy - ry) * SS); y < Math.ceil((cy + ry) * SS); y += 1) {
    for (let x = Math.floor((cx - rx) * SS); x < Math.ceil((cx + rx) * SS); x += 1) {
      const d = Math.hypot((x / SS - cx) / rx, (y / SS - cy) / ry);
      if (d <= 1) blend(x, y, c, Math.min(1, (1 - d) * rx + 0.5) * alpha);
    }
  }
}

// Rounded square, gold ring, then a small rickshaw seen from the front.
roundRect(8, 8, 496, 496, 108, "#16211d");
roundRect(24, 24, 464, 464, 94, "#f2b134");
roundRect(38, 38, 436, 436, 82, "#16211d");
ellipse(256, 430, 150, 22, "#0b100e", 0.55);

roundRect(126, 150, 260, 100, 40, "#f2b134");
roundRect(150, 168, 212, 18, 9, "#ffe08a");
roundRect(160, 200, 192, 82, 10, "#1d3a44");
roundRect(140, 292, 232, 92, 18, "#e9eef5");
roundRect(140, 328, 232, 26, 13, "#2fbf71");
circle(256, 320, 20, "#ffd75e");
circle(256, 320, 11, "#fff6c9");
circle(166, 398, 46, "#1b1f24");
circle(166, 398, 20, "#8d98a6");
circle(346, 398, 46, "#1b1f24");
circle(346, 398, 20, "#8d98a6");

// Downsample 2x2 to 512x512.
const out = Buffer.alloc(S * S * 4);
for (let y = 0; y < S; y += 1) {
  for (let x = 0; x < S; x += 1) {
    let r = 0;
    let g = 0;
    let b = 0;
    let a = 0;
    for (let dy = 0; dy < SS; dy += 1) {
      for (let dx = 0; dx < SS; dx += 1) {
        const i = ((y * SS + dy) * W + x * SS + dx) * 4;
        const alpha = buf[i + 3] / 255;
        r += buf[i] * alpha;
        g += buf[i + 1] * alpha;
        b += buf[i + 2] * alpha;
        a += alpha;
      }
    }
    const o = (y * S + x) * 4;
    const alpha = a / (SS * SS);
    out[o] = alpha > 0 ? Math.round(r / a) : 0;
    out[o + 1] = alpha > 0 ? Math.round(g / a) : 0;
    out[o + 2] = alpha > 0 ? Math.round(b / a) : 0;
    out[o + 3] = Math.round(alpha * 255);
  }
}

// PNG file: signature, IHDR, IDAT, IEND.
const raw = Buffer.alloc((S * 4 + 1) * S);
for (let y = 0; y < S; y += 1) {
  raw[y * (S * 4 + 1)] = 0;
  out.copy(raw, y * (S * 4 + 1) + 1, y * S * 4, (y + 1) * S * 4);
}

function crc32(data) {
  let crc = 0xffffffff;
  for (let n = 0; n < data.length; n += 1) {
    let c = (crc ^ data[n]) & 0xff;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0);
ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8;
ihdr[9] = 6;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

writeFileSync(process.argv[2], png);
console.log("wrote", process.argv[2], png.length, "bytes");
