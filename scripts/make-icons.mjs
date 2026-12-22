// Draws the app icons from the same pixel art as Pip the coach. Run: npm run icons
// Writes PNG files by hand with Node's zlib, so no image library is needed.
import { deflateSync, crc32 } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";
import { coachGrid, PALETTE } from "../src/pixel/sprites.ts";

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const chunk = (type, data) => {
  const body = Buffer.concat([Buffer.from(type), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0); body.copy(out, 4); out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
};
function png(size, colour) {
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) raw.set(colour(x, y), y * (size * 3 + 1) + 1 + x * 3);
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0); head.writeUInt32BE(size, 4); head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}
const pip = coachGrid("happy");
/** cells: how many art pixels fit across the icon. More cells means a smaller Pip with more space around. */
function icon(size, cells) {
  const ox = Math.floor((cells - 24) / 2), oy = Math.floor((cells - pip.length) / 2);
  return png(size, (px, py) => {
    const x = Math.floor((px / size) * cells), y = Math.floor((py / size) * cells);
    const c = pip[y - oy]?.[x - ox];
    if (c && c !== ".") return rgb(PALETTE[c]);
    // Soft plum background with a few stars.
    const star = [[3, 5], [cells - 5, 4], [2, cells - 9], [cells - 4, cells - 12], [5, cells - 4], [cells - 7, cells - 3]].findIndex(([a, b]) => a === x && b === y);
    return star >= 0 ? rgb(["#ff9ecb", "#ffe08a", "#9fe6cf"][star % 3]) : rgb(y > cells * 0.72 ? "#4a3568" : "#3a2953");
  });
}
mkdirSync("public/icons", { recursive: true });
writeFileSync("public/icons/icon-192.png", icon(192, 30));
writeFileSync("public/icons/icon-512.png", icon(512, 30));
writeFileSync("public/icons/apple-touch-icon.png", icon(180, 30));
writeFileSync("public/icons/maskable-512.png", icon(512, 38)); // Android may crop the edges
