// Generates every app icon from ONE source: public/brand/logo-vinuni.png (the official wide logo).
// Square icons use the "V" mark (left part of the logo); the wide logo is used where there is room.
// Run: npm run brand:icons   (re-run whenever the logo changes, then commit the outputs)
import { writeFile } from "node:fs/promises";
import sharp from "sharp";

const SRC = "public/brand/logo-vinuni.png";
const WHITE = { r: 255, g: 255, b: 255, alpha: 1 };
const BLUE = "#35426E";

// The mark sits left of the thin vertical divider (~x 250 of 1200). Trim the transparent edge.
const meta = await sharp(SRC).metadata();
const mark = await sharp(SRC)
  .extract({ left: 0, top: 0, width: Math.round(meta.width * 0.2), height: meta.height })
  .trim()
  .toBuffer();

// White square with the mark centred at `ratio` of the side (maskable icons need a safe zone ≈ 80% circle).
async function square(size, ratio) {
  const inner = Math.round(size * ratio);
  const logo = await sharp(mark)
    .resize(inner, inner, { fit: "contain", background: { ...WHITE, alpha: 0 } })
    .toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: WHITE } })
    .composite([{ input: logo, gravity: "center" }])
    .png()
    .toBuffer();
}

// .ico that simply wraps a PNG (supported by every current browser).
function icoFromPng(png, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(1, 4); // one image
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0);
  entry.writeUInt8(size >= 256 ? 0 : size, 1);
  entry.writeUInt16LE(1, 4); // colour planes
  entry.writeUInt16LE(32, 6); // bits per pixel
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12); // data offset = 6 + 16
  return Buffer.concat([header, entry, png]);
}

const out = [
  ["public/icons/icon-192.png", await square(192, 0.72)],
  ["public/icons/icon-512.png", await square(512, 0.72)],
  ["public/icons/icon-maskable-512.png", await square(512, 0.56)],
  ["public/icons/apple-touch-icon.png", await square(180, 0.7)],
  ["src/app/icon.png", await square(64, 0.8)],
  ["src/app/favicon.ico", icoFromPng(await square(48, 0.84), 48)],
];

// Link preview (Zalo / Messenger / Teams): full logo + product name on white, brand bar at the bottom.
const wide = await sharp(SRC).resize({ width: 760 }).toBuffer();
const label = Buffer.from(
  `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
     <text x="600" y="440" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="56"
           font-weight="600" fill="${BLUE}">Schedule — Lịch học &amp; nhắc lịch</text>
     <rect x="0" y="600" width="1200" height="30" fill="${BLUE}"/>
     <rect x="0" y="594" width="1200" height="6" fill="#C4232A"/>
   </svg>`,
);
out.push([
  "src/app/opengraph-image.png",
  await sharp({ create: { width: 1200, height: 630, channels: 4, background: WHITE } })
    .composite([
      { input: wide, top: 190, left: 220 },
      { input: label, top: 0, left: 0 },
    ])
    .png()
    .toBuffer(),
]);

for (const [path, buf] of out) {
  await writeFile(path, buf);
  console.log(`wrote ${path} (${buf.length} bytes)`);
}
