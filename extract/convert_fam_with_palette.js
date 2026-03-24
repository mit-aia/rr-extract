#!/usr/bin/env node
/**
 * Convert FAM textures to PNG with proper palette application
 * Organizes output into separate folders
 */

const fs = require('fs');
const path = require('path');

const inputDir = 'output/fam_decompressed';
const pngOutputDir = 'output/fam_pngs';
const binOutputDir = 'output/fam_binaries';

// Create output directories
[pngOutputDir, binOutputDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// Load palette
const palette = JSON.parse(fs.readFileSync('output/palette/palette.json', 'utf8'));
const paletteMap = {};
palette.forEach(color => {
    paletteMap[color.index] = [color.r, color.g, color.b];
});

console.log(`Loaded ${palette.length} colors from palette`);

// Get all .bin files
const files = fs.readdirSync(inputDir)
    .filter(f => f.endsWith('.bin'))
    .sort((a, b) => {
        const numA = parseInt(a.match(/FAM_(\d+)/)?.[1] || '0');
        const numB = parseInt(b.match(/FAM_(\d+)/)?.[1] || '0');
        return numA - numB;
    });

console.log(`\nConverting ${files.length} FAM files with palette...\n`);

// Try multiple dimension combinations for each file
const testDimensions = (size) => {
    const candidates = [];
    const widths = [128, 160, 192, 200, 224, 240, 256, 272, 288, 300, 320, 352, 384, 400, 448, 480, 512, 576, 600, 640];
    
    for (const w of widths) {
        const h = Math.floor(size / w);
        if (h > 0 && h <= 1024) {
            const remainder = size - (w * h);
            // Allow up to 10% remainder or 1000 bytes
            if (remainder >= 0 && (remainder < 1000 || remainder < size * 0.1)) {
                candidates.push({ w, h, remainder });
            }
        }
    }
    
    // Sort by closest match (smallest remainder)
    candidates.sort((a, b) => a.remainder - b.remainder);
    return candidates.slice(0, 5); // Top 5 candidates
};

// Simple PNG encoder function
function createPNG(width, height, pixelData) {
    // PNG signature
    const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    
    // Helper to create chunk
    function createChunk(type, data) {
        const length = Buffer.alloc(4);
        length.writeUInt32BE(data.length, 0);
        const typeBuf = Buffer.from(type, 'ascii');
        const crc = calculateCRC(Buffer.concat([typeBuf, data]));
        const crcBuf = Buffer.alloc(4);
        crcBuf.writeUInt32BE(crc, 0);
        return Buffer.concat([length, typeBuf, data, crcBuf]);
    }
    
    // Calculate CRC32
    function calculateCRC(buf) {
        let crc = 0xFFFFFFFF;
        const table = [];
        for (let i = 0; i < 256; i++) {
            let c = i;
            for (let j = 0; j < 8; j++) {
                c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
            }
            table[i] = c;
        }
        for (let i = 0; i < buf.length; i++) {
            crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
        }
        return crc ^ 0xFFFFFFFF;
    }
    
    // IHDR chunk
    const ihdrData = Buffer.alloc(13);
    ihdrData.writeUInt32BE(width, 0);
    ihdrData.writeUInt32BE(height, 4);
    ihdrData[8] = 8; // bit depth
    ihdrData[9] = 2; // color type (RGB)
    ihdrData[10] = 0; // compression
    ihdrData[11] = 0; // filter
    ihdrData[12] = 0; // interlace
    const ihdr = createChunk('IHDR', ihdrData);
    
    // IDAT chunk (compressed image data)
    const zlib = require('zlib');
    const rawData = [];
    for (let y = 0; y < height; y++) {
        rawData.push(0); // filter byte
        for (let x = 0; x < width; x++) {
            const idx = (y * width + x) * 3;
            rawData.push(pixelData[idx], pixelData[idx + 1], pixelData[idx + 2]);
        }
    }
    const compressed = zlib.deflateSync(Buffer.from(rawData));
    const idat = createChunk('IDAT', compressed);
    
    // IEND chunk
    const iend = createChunk('IEND', Buffer.alloc(0));
    
    return Buffer.concat([signature, ihdr, idat, iend]);
}

let processed = 0;
let successCount = 0;

for (const filename of files) {
    const inputPath = path.join(inputDir, filename);
    const data = fs.readFileSync(inputPath);
    const basename = filename.replace('.bin', '');
    
    // Copy binary to organized folder
    const binDest = path.join(binOutputDir, filename);
    fs.copyFileSync(inputPath, binDest);
    
    console.log(`Processing ${basename} (${data.length} bytes)...`);
    
    const dims = testDimensions(data.length);
    
    if (dims.length === 0) {
        console.log(`  ✗ No suitable dimensions found`);
        continue;
    }
    
    let success = false;
    
    for (const dim of dims) {
        const needed = dim.w * dim.h;
        
        try {
            // Create RGB pixel data with palette
            const pixelData = [];
            for (let i = 0; i < needed; i++) {
                const pixelIndex = data[i] || 0;
                const color = paletteMap[pixelIndex] || [pixelIndex, pixelIndex, pixelIndex];
                pixelData.push(color[0], color[1], color[2]);
            }
            
            // Create PNG
            const pngBuffer = createPNG(dim.w, dim.h, pixelData);
            const outName = `${basename}_${dim.w}x${dim.h}.png`;
            const outPath = path.join(pngOutputDir, outName);
            fs.writeFileSync(outPath, pngBuffer);
            
            if (!success) {
                console.log(`  ✓ ${dim.w}x${dim.h} (remainder: ${dim.remainder})`);
                success = true;
                successCount++;
            } else {
                console.log(`    ${dim.w}x${dim.h}`);
            }
        } catch (e) {
            console.log(`  ✗ Error with ${dim.w}x${dim.h}: ${e.message}`);
        }
    }
    
    processed++;
    
    if (processed % 20 === 0) {
        console.log(`\nProgress: ${processed}/${files.length} (${successCount} success)\n`);
    }
}

console.log(`\n=== Conversion Complete ===`);
console.log(`Total: ${processed}`);
console.log(`Success: ${successCount}`);
console.log(`Binary files: ${binOutputDir}/`);
console.log(`PNG files: ${pngOutputDir}/`);
