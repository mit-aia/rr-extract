const fs = require('fs');
const path = require('path');

/**
 * Road Rash Sprite Factory
 * Converts extracted .raw files into PNGs with a standardized JSON Atlas for PhaserJS.
 */

function solveGraphics(buffer, palette, name) {
    if (buffer.length < 4) return null;

    // Guess #1: Papyrus Sprite Header [W, H] (2 bytes each)
    const w = buffer[0];
    const h = buffer[1];
    
    // Check if W*H fits into the buffer size (could be multiple frames)
    if (w > 0 && h > 0) {
        const frameSize = w * h;
        const frameCount = Math.floor((buffer.length - 2) / frameSize);
        
        if (frameCount >= 1) {
            return { width: w, height: h, count: frameCount, dataOffset: 2 };
        }
    }

    // Guess #2: Try with 16-bit LE headers
    const w16 = buffer.readUInt16LE(0);
    const h16 = buffer.readUInt16LE(2);
    if (w16 > 0 && w16 < 1024 && h16 > 0 && h16 < 1024) {
        const frameSize = w16 * h16;
        const frameCount = Math.floor((buffer.length - 4) / frameSize);
        if (frameCount >= 1) {
            return { width: w16, height: h16, count: frameCount, dataOffset: 4 };
        }
    }

    return null;
}

function saveAsBmp(textures, palette, outputPath) {
    if (textures.length === 0) return;

    const bitCount = 8;
    const clrUsed = 256;
    const paletteSize = clrUsed * 4;
    const fileHeaderSize = 14;
    const infoHeaderSize = 108;
    const offBits = fileHeaderSize + infoHeaderSize + paletteSize;

    const maxWidth = Math.max(...textures.map(t => t.width));
    const totalHeight = textures.reduce((sum, t) => sum + t.height, 0);
    const scanLineSize = Math.floor(((maxWidth * bitCount + 31) & ~31) / 8);
    const sizeImage = scanLineSize * totalHeight;
    const fileSize = offBits + sizeImage;

    const bmpBuffer = Buffer.alloc(fileSize);
    bmpBuffer.write('BM', 0);
    bmpBuffer.writeUInt32LE(fileSize, 2);
    bmpBuffer.writeUInt32LE(offBits, 10);
    bmpBuffer.writeUInt32LE(infoHeaderSize, 14);
    bmpBuffer.writeInt32LE(maxWidth, 18);
    bmpBuffer.writeInt32LE(-totalHeight, 22);
    bmpBuffer.writeUInt16LE(1, 26);
    bmpBuffer.writeUInt16LE(bitCount, 28);
    bmpBuffer.writeUInt32LE(sizeImage, 34);
    bmpBuffer.writeUInt32LE(clrUsed, 46);

    palette.copy(bmpBuffer, fileHeaderSize + infoHeaderSize);

    let currentY = 0;
    const atlasFrames = {};

    textures.forEach((tex, i) => {
        for (let y = 0; y < tex.height; y++) {
            const bmpOffset = offBits + (currentY + y) * scanLineSize;
            const texOffset = tex.dataOffset + (y * tex.width);
            tex.buffer.copy(bmpBuffer, bmpOffset, texOffset, texOffset + tex.width);
        }
        
        atlasFrames[`frame_${i}`] = {
            frame: { x: 0, y: currentY, w: tex.width, h: tex.height },
            sourceSize: { w: tex.width, h: tex.height },
            spriteSourceSize: { x: 0, y: 0, w: tex.width, h: tex.height }
        };
        currentY += tex.height;
    });

    fs.writeFileSync(outputPath + '.bmp', bmpBuffer);
    fs.writeFileSync(outputPath + '.json', JSON.stringify({ frames: atlasFrames, meta: { image: path.basename(outputPath) + '.bmp' } }, null, 2));
}

function main() {
    const projectRoot = path.resolve(__dirname, '..');
    const gameDir = path.join(projectRoot, 'game');
    const extractDir = path.join(projectRoot, 'extract');

    const palPath = path.join(gameDir, 'DATA', 'PALETTE.RAW');
    if (!fs.existsSync(palPath)) {
        console.error(`Palette not found at ${palPath}`);
        return;
    }
    const palData = fs.readFileSync(palPath);
    
    // Standard RGB to BGR swap for BMP
    const palette = Buffer.alloc(1024);
    palData.copy(palette, 0, 0, 1024);
    for (let i = 0; i < 256; i++) {
        const r = palette[i * 4 + 0];
        palette[i * 4 + 0] = palette[i * 4 + 2];
        palette[i * 4 + 2] = r;
    }

    const searchDir = extractDir;
    console.log(`Searching in: ${searchDir}`);
    const files = [];
    
    function walk(dir) {
        fs.readdirSync(dir).forEach(f => {
            const p = path.join(dir, f);
            if (fs.statSync(p).isDirectory()) walk(p);
            else if (f.endsWith('.raw')) files.push(p);
        });
    }
    
    if (fs.existsSync(searchDir)) walk(searchDir);
    console.log(`Found ${files.length} raw files.`);

    files.forEach(file => {
        const buffer = fs.readFileSync(file);
        
        // Let's try to find width and height
        // In many Road Rash resources, they are 16-bit LE
        const w = buffer.readUInt16LE(0);
        const h = buffer.readUInt16LE(2);

        if (w > 0 && w < 2048 && h > 0 && h < 2048) {
            const frameSize = w * h;
            // Frame might have a 4-byte header or 8-byte header
            // Try different offsets
            const offsetsToTry = [2, 4, 8, 12];
            for (const offset of offsetsToTry) {
                if (buffer.length > offset && (buffer.length - offset) % frameSize === 0) {
                    const count = (buffer.length - offset) / frameSize;
                    console.log(`Processing ${path.basename(file)}: ${w}x${h} (${count} frames)`);
                    const frames = [];
                    for (let i = 0; i < count; i++) {
                        frames.push({
                            width: w,
                            height: h,
                            dataOffset: offset + (i * frameSize),
                            buffer: buffer
                        });
                    }
                    const outPath = file.replace('.raw', '');
                    saveAsBmp(frames, palette, outPath);
                    break;
                }
            }
        }
    });
}

main();
