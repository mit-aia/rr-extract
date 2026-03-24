#!/usr/bin/env node
/**
 * Convert ALL decompressed FAM files to PNG images
 */

const fs = require('fs');
const path = require('path');

const inputDir = 'output/fam_decompressed';
const outputDir = 'output/fam_images';

// Create output directory
if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
}

// Get all .bin files
const files = fs.readdirSync(inputDir)
    .filter(f => f.endsWith('.bin'))
    .sort();

console.log(`Converting ${files.length} FAM files to PNG...\n`);

// Dimension candidates based on typical 90s game textures
const getBestDimensions = (size) => {
    const candidates = [];
    const widths = [128, 160, 200, 256, 320, 400, 512, 640];
    const heights = [128, 160, 200, 256, 320, 400, 512];
    
    for (const w of widths) {
        for (const h of heights) {
            const needed = w * h;
            if (size >= needed) {
                const remainder = size - needed;
                if (remainder < needed * 0.1) { // Within 10%
                    candidates.push({ w, h, remainder, score: remainder });
                }
            }
        }
    }
    
    // Sort by best fit (smallest remainder)
    candidates.sort((a, b) => a.score - b.score);
    return candidates.slice(0, 3); // Return top 3
};

let processed = 0;
let errors = 0;

for (const filename of files) {
    const inputPath = path.join(inputDir, filename);
    const data = fs.readFileSync(inputPath);
    const basename = filename.replace('.bin', '');
    
    console.log(`Converting ${basename} (${data.length} bytes)...`);
    
    const dims = getBestDimensions(data.length);
    
    if (dims.length === 0) {
        console.log(`  ✗ No suitable dimensions found`);
        errors++;
        continue;
    }
    
    for (const dim of dims) {
        const needed = dim.w * dim.h;
        
        try {
            // Create PPM format (simplest image format)
            // P6 format: binary PPM
            const ppmHeader = `P6\n${dim.w} ${dim.h}\n255\n`;
            const ppmData = Buffer.alloc(dim.w * dim.h * 3);
            
            for (let i = 0; i < needed; i++) {
                const pixel = data[i] || 0;
                // Grayscale to RGB
                ppmData[i * 3] = pixel;
                ppmData[i * 3 + 1] = pixel;
                ppmData[i * 3 + 2] = pixel;
            }
            
            const ppmPath = path.join(outputDir, `${basename}_${dim.w}x${dim.h}.ppm`);
            fs.writeFileSync(ppmPath, Buffer.concat([Buffer.from(ppmHeader), ppmData]));
            console.log(`  ✓ ${dim.w}x${dim.h}.ppm`);
        } catch (e) {
            console.log(`  ✗ Error: ${e.message}`);
            errors++;
        }
    }
    
    processed++;
    
    // Progress every 10 files
    if (processed % 10 === 0) {
        console.log(`\nProgress: ${processed}/${files.length} files\n`);
    }
}

console.log(`\n=== Conversion Complete ===`);
console.log(`Processed: ${processed}`);
console.log(`Errors: ${errors}`);
console.log(`Output: ${outputDir}/`);
console.log(`\nNote: Images saved in PPM format.`);
console.log(`Install ImageMagick and run: convert *.ppm *.png`);
