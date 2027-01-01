// Render the toolbar glyph with an 8x supersampled mask, no runtime dependencies.
const fs = require('node:fs'),
  zlib = require('node:zlib');
const int = (n) => {
  let b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
};
function chunk(t, b) {
  let c = -1,
    data = Buffer.concat([Buffer.from(t), b]);
  for (const a of data) {
    c ^= a;
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return Buffer.concat([int(b.length), data, int(~c)]);
}
const clamp = (x) => Math.max(0, Math.min(1, x));
function dist(x, y, a, b, c, d) {
  const u = clamp(((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2));
  return Math.hypot(x - a - u * (c - a), y - b - u * (d - b));
}
fs.mkdirSync('extension/icons', { recursive: true });
for (const n of [16, 32, 48, 128]) {
  const bytes = [];
  for (let j = 0; j < n; j++) {
    bytes.push(0);
    for (let i = 0; i < n; i++) {
      let r = 0,
        g = 0,
        b = 0,
        count = 0;
      for (let sy = 0; sy < 8; sy++)
        for (let sx = 0; sx < 8; sx++) {
          const x = ((i + (sx + 0.5) / 8) * 32) / n,
            y = ((j + (sy + 0.5) / 8) * 32) / n;
          if (Math.hypot(Math.max(Math.abs(x - 16) - 8, 0), Math.max(Math.abs(y - 16) - 8, 0)) > 8)
            continue;
          const tick = Math.min(dist(x, y, 9, 17, 14, 22), dist(x, y, 14, 22, 24, 10)) < 2.05;
          const bar = dist(x, y, 8, 9, 14, 9) < 1.6;
          const rgb = tick ? [255, 255, 255] : bar ? [124, 237, 193] : [4, 131 - y, 123 - y * 0.7];
          r += rgb[0];
          g += rgb[1];
          b += rgb[2];
          count++;
        }
      bytes.push(r / count || 0, g / count || 0, b / count || 0, (count / 64) * 255);
    }
  }
  fs.writeFileSync(
    'extension/icons/' + n + '.png',
    Buffer.concat([
      Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
      chunk('IHDR', Buffer.concat([int(n), int(n), Buffer.from([8, 6, 0, 0, 0])])),
      chunk('IDAT', zlib.deflateSync(Buffer.from(bytes))),
      chunk('IEND', Buffer.alloc(0)),
    ])
  );
}
