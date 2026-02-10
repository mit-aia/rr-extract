import * as fs from "fs";
import * as path from "path";

const filePath = path.resolve("../game/DATA/BIKERS/LOCOP.DAT");
const buffer = fs.readFileSync(filePath);

console.log(`File Size: ${buffer.length}`);

let offset = 0;
let frameCount = 0;

while (offset < buffer.length - 2) {
  const width = buffer[offset];
  const height = buffer[offset + 1];

  if (width === 0 && height === 0) {
    // Frame terminator / padding?
    console.log(`[${offset.toString(16)}] Found 00 00 padding`);
    offset += 2; // alignment?
    continue;
  }

  const size = width * height;

  // Check preceding bytes?
  // In strict packed format, there are none.

  console.log(
    `Frame ${frameCount}: Offset=0x${offset.toString(16)}, W=${width}, H=${height}, Size=${size}`,
  );

  // Look at the bytes immediately preceding this frame (if not first)
  if (offset > 4) {
    const pre = buffer.subarray(offset - 4, offset).toString("hex");
    // console.log(`   Pre-header bytes: ${pre}`);
  }

  // Look at bytes immediately following
  const nextHeader = offset + 2 + size;
  if (nextHeader < buffer.length) {
    const post = buffer.subarray(nextHeader, nextHeader + 8).toString("hex");
    console.log(`   Next bytes (at 0x${nextHeader.toString(16)}): ${post}`);
  }

  offset += 2 + size;
  frameCount++;
}
