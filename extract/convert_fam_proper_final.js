#!/usr/bin/env node
/**
 * FAM Texture Converter - Final Version
 * Applies palette and tests multiple dimensions
 * Organizes output into separate folders
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const INPUT_DIR = 'output/fam_decompressed';
const PNG_DIR = 'output/fam_pngs';
const BIN_DIR = 'output/fam_binaries';

// Create directories
[PNG_DIR, BIN_DIR].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
        console.log(`Created: ${dir}/`);
    }
});

// Load palette
let palette = null;
try {
    const palettePath = 'output/palette/palette.json';
    if (fs.existsSync(palettePath)) {
        palette = JSON.parse(fs.readFileSync(palettePath, 'utf8'));
        console.log(`Loaded ${palette.length} colors from palette\n`);
    } else {
        console.log('Warning: No palette found, using grayscale\n');
    }
} catch (e) {
    console.log('Warning: Could not load palette, using grayscale\n');
}

// Get palette color
function getColor(index) {
    if (palette && palette[index]) {
        return [palette[index].r, palette[index].g, palette[index].b];
    }
    // Grayscale fallback
    return [index, index, index];
}

// Find best dimensions for texture
function findDimensions(dataSize) {
    const candidates = [];
    const commonWidths = [128, 160, 192, 200, 224, 240, 256, 288, 320, 352, 384, 400, 448, 480, 512, 576, 600, 640];
    
    for (const w of commonWidths) {
        const h = Math.floor(dataSize / w);
        if (h > 100 && h < 1024) {
            const remainder = dataSize - (w * h);
            if (remainder >= 0 && remainder < 2000) {
                candidates.push({ w, h, remainder });
            }
        }
    }
    
    // Sort by remainder (best fit first)
    candidates.sort((a, b) => a.remainder - b.remainder);
    return candidates.slice(0, 3); // Return top 3
}

// Create PNG
function createPNG(width, height, pixelData) {
    // PNG signature
    const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
    
    // Calculate CRC32
    const crcTable = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let j = 0; j < 8; j++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        crcTable[i] = c;
    }
    
    function crc32(buf) {
        let c = 0xFFFFFFFF;
        for (let i = 0; i < buf.length; i++) {
            c = crcTable[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
        }
        return c ^ 0xFFFFFFFF;
    }
    
    function makeChunk(type, data) {
        const len = Buffer.alloc(4);
        len.writeUInt32BE(data.length, 0);
        const typeBuf = Buffer.from(type);
        const crcBuf = Buffer.alloc(4);
        crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
        return Buffer.concat([len, typeBuf, data, crcBuf]);
    }
    
    // IHDR
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(width, 0);
    ihdr.writeUInt32BE(height, 4);
    ihdr[8] = 8;  // bit depth
    ihdr[9] = 2;  // RGB
    ihdr[10] = 0; // compression
    ihdr[11] = 0; // filter
    ihdr[12] = 0; // interlace
    
    // Create raw pixel data with filter bytes
    const raw = [];
    for (let y = 0; y < height; y++) {
        raw.push(0); // filter byte
        for (let x = 0; x < width; x++) {
            const i = (y * width + x) * 3;
            raw.push(pixelData[i], pixelData[i+1], pixelData[i+2]);
        }
    }
    
    const compressed = zlib.deflateSync(Buffer.from(raw));
    
    return Buffer.concat([
        signature,
        makeChunk('IHDR', ihdr),
        makeChunk('IDAT', compressed),
        makeChunk('IEND', Buffer.alloc(0))
    ]);
}

// Process files
if (!fs.existsSync(INPUT_DIR)) {
    console.error(`Error: Input directory not found: ${INPUT_DIR}`);
    console.error('Run the decompressor first!');
    process.exit(1);
}

const files = fs.readdirSync(INPUT_DIR)
    .filter(f => f.endsWith('.bin'))
    .sort((a, b) => {
        const numA = parseInt(a.match(/FAM_(\d+)/)?.[1] || '0');
        const numB = parseInt(b.match(/FAM_(\d+)/)?.[1] || '0');
        return numA - numB;
    });

if (files.length === 0) {
    console.error(`Error: No .bin files found in ${INPUT_DIR}`);
    process.exit(1);
}

console.log(`Processing ${files.length} FAM files...\n`);

let processed = 0;
let errors = 0;

for (const filename of files) {
    const inputPath = path.join(INPUT_DIR, filename);
    const basename = filename.replace('.bin', '');
    
    try {
        // Read decompressed data
        const data = fs.readFileSync(inputPath);
        
        // Copy to binary folder
        fs.copyFileSync(inputPath, path.join(BIN_DIR, filename));
        
        // Find dimensions
        const dims = findDimensions(data.length);
        
        if (dims.length === 0) {
            console.log(`${basename}: No suitable dimensions found`);
            errors++;
            continue;
        }
        
        console.log(`${basename} (${data.length} bytes):`);
        
        // Generate PNGs with different dimensions
        let success = false;
        for (const dim of dims) {
            try {
                const needed = dim.w * dim.h;
                const pixelData = [];
                
                // Apply palette
                for (let i = 0; i < needed; i++) {
                    const pixelIndex = data[i] || 0;
                    const color = getColor(pixelIndex);
                    pixelData.push(color[0], color[1], color[2]);
                }
                
                // Create PNG
                const png = createPNG(dim.w, dim.h, pixelData);
                const outName = `${basename}_${dim.w}x${dim.h}.png`;
                fs.writeFileSync(path.join(PNG_DIR, outName), png);
                
                console.log(`  ${dim.w}x${dim.h}.png`);
                success = true;
            } catch (e) {
                console.log(`  Error with ${dim.w}x${dim.h}: ${e.message}`);
            }
        }
        
        if (success) processed++;
        else errors++;
        
    } catch (e) {
        console.log(`${basename}: Error - ${e.message}`);
        errors++;
    }
}

console.log(`\n=== Complete ===`);
console.log(`Processed: ${processed}`);
console.log(`Errors: ${errors}`);
console.log(`Binaries: ${BIN_DIR}/`);
console.log(`PNGs: ${PNG_DIR}/`);
console.log('');
console.log('Each texture is saved in multiple dimensions.');
console.log('Check which one looks correct (not streaky) for each file.');
