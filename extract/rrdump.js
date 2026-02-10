const fs = require('fs');
const path = require('path');

/**
 * Extracts 8-bit RAW pixel data from a custom DAT format and saves as a single vertical spritesheet BMP.
 * Includes JSON metadata for frame coordinates and skips null padding between textures.
 */

function createSpritesheet(textures, palette, outputDir, datName) {
    if (textures.length === 0) return;

    const bitCount = 8;
    const clrUsed = 256;
    const paletteSize = clrUsed * 4;
    const fileHeaderSize = 14;
    const infoHeaderSize = 108; // BITMAPV4HEADER size
    const offBits = fileHeaderSize + infoHeaderSize + paletteSize;

    const maxWidth = Math.max(...textures.map(t => t.width));
    const totalHeight = textures.reduce((sum, t) => sum + t.height, 0);

    const scanLineSize = Math.floor(((maxWidth * bitCount + 31) & ~31) / 8);
    const sizeImage = scanLineSize * totalHeight;
    const fileSize = offBits + sizeImage;

    const bmpBuffer = Buffer.alloc(fileSize);

    // BITMAPFILEHEADER
    bmpBuffer.write('BM', 0);
    bmpBuffer.writeUInt32LE(fileSize, 2);
    bmpBuffer.writeUInt32LE(offBits, 10);

    // BITMAPV4HEADER
    bmpBuffer.writeUInt32LE(infoHeaderSize, 14);
    bmpBuffer.writeInt32LE(maxWidth, 18);
    bmpBuffer.writeInt32LE(-totalHeight, 22); // Top-down
    bmpBuffer.writeUInt16LE(1, 26);
    bmpBuffer.writeUInt16LE(bitCount, 28);
    bmpBuffer.writeUInt32LE(0, 30);
    bmpBuffer.writeUInt32LE(sizeImage, 34);
    bmpBuffer.writeUInt32LE(clrUsed, 46);
    bmpBuffer.writeUInt32LE(0, 70); // LCS_CALIBRATED_RGB (more faithful to 1996)

    // Copy palette
    palette.copy(bmpBuffer, fileHeaderSize + infoHeaderSize);

    const framesMetadata = {};
    let currentY = 0;

    textures.forEach((tex, index) => {
        for (let y = 0; y < tex.height; y++) {
            const bmpLineOffset = offBits + (currentY + y) * scanLineSize;
            const texLineOffset = y * tex.width;
            tex.data.copy(bmpBuffer, bmpLineOffset, texLineOffset, texLineOffset + tex.width);
        }
        
        const frameName = `${path.basename(datName, path.extname(datName))}_${index}`;
        framesMetadata[frameName] = {
            frame: { x: 0, y: currentY, w: tex.width, h: tex.height },
            rotated: false,
            trimmed: false,
            spriteSourceSize: { x: 0, y: 0, w: tex.width, h: tex.height },
            sourceSize: { w: tex.width, h: tex.height },
            pivot: { x: 0.5, y: 0.5 },
            offsetInDat: tex.offset.toString(16).toUpperCase()
        };
        
        currentY += tex.height;
    });

    const bmpPath = path.join(outputDir, 'spritesheet.bmp');
    fs.writeFileSync(bmpPath, bmpBuffer);

    const jsonPath = path.join(outputDir, 'spritesheet.json');
    fs.writeFileSync(jsonPath, JSON.stringify({
        frames: framesMetadata,
        meta: {
            app: "RoadRash Extraction Tool",
            version: "1.1",
            image: "spritesheet.bmp",
            format: "RGBA8888",
            size: { w: maxWidth, h: totalHeight },
            scale: "1",
            source: datName
        }
    }, null, 4));

    console.log(`Generated spritesheet: ${bmpPath}`);
    console.log(`Generated metadata:    ${jsonPath}`);
    console.log(`Total: ${textures.length} frames, ${maxWidth}x${totalHeight}`);
}

function main() {
    const args = process.argv.slice(2);
    if (args.length < 1) {
        console.log('syntax: node rrdump.js <file>.DAT [-grayscale]');
        process.exit(0);
    }

    const datFile = path.resolve(args[0]);
    const isGrayscale = args.includes('-grayscale');
    const palette = Buffer.alloc(1024);

    // Dynamic path resolution relative to script location
    const extractDir = path.resolve(__dirname, '..', 'extract');
    const gameDir = path.resolve(__dirname, '..', 'game');
    const projectDir = path.resolve(__dirname, '..');
    
    // Calculate relative path from game root or project root to mirror it in extract/
    let subPath;
    const lowerInput = datFile.toLowerCase();
    const lowerGame = gameDir.toLowerCase();
    const lowerProject = projectDir.toLowerCase();

    if (lowerInput.startsWith(lowerGame)) {
        subPath = path.relative(gameDir, datFile);
    } else if (lowerInput.startsWith(lowerProject)) {
        subPath = path.relative(projectDir, datFile);
    } else {
        subPath = path.basename(datFile);
    }

    const datName = path.basename(datFile);
    const outputDir = path.join(extractDir, path.dirname(subPath), path.basename(datFile, path.extname(datFile)));

    if (!fs.existsSync(outputDir)) {
        fs.mkdirSync(outputDir, { recursive: true });
    }

    if (isGrayscale) {
        for (let i = 0; i < 256; i++) {
            palette[i * 4 + 0] = i; palette[i * 4 + 1] = i; palette[i * 4 + 2] = i; palette[i * 4 + 3] = i;
        }
    } else {
        const palPaths = [
            path.join(path.dirname(datFile), 'PALETTE.RAW'),
            path.join(gameDir, 'DATA', 'PALETTE.RAW'),
            path.join(gameDir, 'PALETTE.RAW'),
            path.join(projectDir, 'DATA', 'PALETTE.RAW'),
            'PALETTE.RAW'
        ];
        
        let palContent;
        for (const p of palPaths) {
            if (fs.existsSync(p)) { palContent = fs.readFileSync(p); break; }
        }

        if (!palContent) {
            console.error(`error: can't open PALETTE.RAW`);
            process.exit(0);
        }

        palContent.copy(palette, 0, 0, 1024);
        for (let i = 0; i < 256; i++) {
            const b = palette[i * 4 + 0];
            palette[i * 4 + 0] = palette[i * 4 + 2];
            palette[i * 4 + 2] = b;
        }
    }

    let datBuffer;
    try {
        datBuffer = fs.readFileSync(datFile);
    } catch (e) {
        console.error(`error: can't open ${datFile}`);
        process.exit(0);
    }

    const textures = [];
    let offset = 0;
    
    while (offset < datBuffer.length - 2) {
        let width = datBuffer[offset];
        let height = datBuffer[offset + 1];

        // Skip leading zeros (alignment padding)
        if (width === 0 && height === 0) {
            offset++;
            continue;
        }

        const dataSize = width * height;
        if (offset + 2 + dataSize > datBuffer.length) {
            // Likely invalid header or junk data at EOF
            break;
        }

        const data = Buffer.alloc(dataSize);
        datBuffer.copy(data, 0, offset + 2, offset + 2 + dataSize);
        
        textures.push({ width, height, data, offset });
        offset += 2 + dataSize;
        
        // After a valid texture, it's common to have alignment. 
        // Some formats align to 4 bytes. We continue skipping in the next iteration.
    }

    if (textures.length > 0) {
        createSpritesheet(textures, palette, outputDir, datName);
    } else {
        console.log("No textures found in DAT file.");
    }
}

main();
