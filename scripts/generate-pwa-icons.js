// 由 public/favicon.png 產生 PWA 圖示（更換網站圖示後執行 yarn generate-pwa-icons）
import path from "path";
import { fileURLToPath } from "url";
import fs from "fs";
import sharp from "sharp";

const publicDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../public",
);
const source = path.join(publicDir, "favicon.png");
const outDir = path.join(publicDir, "pwa");
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };

// ratio：圖案佔畫布的比例。maskable 會被系統裁成圓形等形狀，圖案需縮在安全區內；
// iOS 會把透明處填黑，因此 apple-touch-icon 也要有底色
const icons = [
  { file: "icon-192.png", size: 192, ratio: 1, background: TRANSPARENT },
  { file: "icon-512.png", size: 512, ratio: 1, background: TRANSPARENT },
  {
    file: "icon-maskable-512.png",
    size: 512,
    ratio: 0.62,
    background: "#ffffff",
  },
  {
    file: "apple-touch-icon.png",
    size: 180,
    ratio: 0.8,
    background: "#ffffff",
  },
];

fs.mkdirSync(outDir, { recursive: true });
for (const { file, size, ratio, background } of icons) {
  const inner = Math.round(size * ratio);
  const art = await sharp(source).resize(inner, inner).png().toBuffer();
  await sharp({
    create: { width: size, height: size, channels: 4, background },
  })
    .composite([{ input: art, gravity: "center" }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(outDir, file));
  console.log(`${file} (${size}x${size})`);
}
