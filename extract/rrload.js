const fs = require("fs");
const path = require("path");

/**
 * Packs 8-bit BMP pixel data into a custom DAT format.
 * Usage: node rrload.js <file>.DAT
 */

function textureLoad(datFile, basePath, index) {
  const bmpPath = `${basePath}.${index}.bmp`;

  if (!fs.existsSync(bmpPath)) {
    return false;
  }

  const bmpBuffer = fs.readFileSync(bmpPath);

  // BITMAPFILEHEADER is 14 bytes
  // BITMAPV4HEADER is 108 bytes
  // Total header = 122 bytes (0x7A)
  // Width is at offset 18 (4 bytes) in BITMAPINFOHEADER (part of V4)
  // Height is at offset 22 (4 bytes)

  // pbi.bV4Width is at offset 14 + 4 = 18? No.
  // BITMAPFILEHEADER:
  // 0-1: type
  // 2-5: size
  // 6-9: reserved
  // 10-13: offset to bits

  // BITMAPV4HEADER (offset 14):
  // 0-3: size (108)
  // 4-7: width
  // 8-11: height

  const width = bmpBuffer.readInt32LE(18);
  let height = bmpBuffer.readInt32LE(22);
  if (height < 0) height = -height;

  console.log(
    `processing image ${index} wxh=${width}x${height} file=${bmpPath}`,
  );

  // Scanline size calculation: ((w * 8 + 31) & ~31) / 8
  const iScanLineSize = Math.floor(((width * 8 + 0x1f) & ~0x1f) / 8);

  // The C++ script uses OffBits = 0x47A
  const offBits = 0x47a;

  // Write width and height as single bytes
  const dims = Buffer.alloc(2);
  dims[0] = width & 0xff;
  dims[1] = height & 0xff;
  fs.writeSync(datFile, dims);

  if (width > 0 && height > 0) {
    let currentPos = offBits;
    for (let h = 0; h < height; h++) {
      // Read scanline
      const line = bmpBuffer.slice(currentPos, currentPos + width);
      fs.writeSync(datFile, line);
      currentPos += iScanLineSize;
    }
  }

  return true;
}

function main() {
  const args = process.argv.slice(2);
  if (args.length < 1) {
    console.log("syntax: node rrload.js <file>.DAT");
    process.exit(0);
  }

  const datPath = args[0];
  const newDatPath = datPath + ".new";

  let fd;
  try {
    fd = fs.openSync(newDatPath, "w");
  } catch (err) {
    console.error(`error: can't open ${newDatPath} err=${err.message}`);
    process.exit(0);
  }

  for (let index = 0; ; index++) {
    if (!textureLoad(fd, datPath, index)) {
      break;
    }
  }

  fs.closeSync(fd);
}

main();
