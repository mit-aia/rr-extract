const fs = require('fs');
const path = require('path');

/**
 * Road Rash Track Parser
 * Synthesizes extracted track fragments into a unified JSON for PhaserJS.
 */

function parseLec(buffer) {
    const data = [];
    const tulpSig = Buffer.from('TULP');
    let offset = buffer.indexOf(tulpSig);
    
    if (offset !== -1) {
        // TULP tag found. Format: [TULP][len][unknown][data...]
        // Skip signature and length metadata (usually 8-12 bytes)
        let dataStart = offset + 12;
        for (let i = dataStart; i < buffer.length - 4; i += 4) {
            const curve = buffer.readInt16LE(i);
            const hill = buffer.readInt16LE(i + 2);
            // Ignore obvious garbage values
            if (Math.abs(curve) < 32000 && Math.abs(hill) < 32000) {
                data.push({ curve, hill });
            }
        }
    }
    return data;
}

function parseDls(buffer) {
    // DLSR usually contains sprite references and offsets
    const objects = [];
    // Scanning for 4-byte patterns that look like indices or coordinates
    for (let i = 0; i < buffer.length - 8; i += 8) {
        const spriteId = buffer.readUInt16LE(i);
        const xOffset = buffer.readInt16LE(i + 2);
        const distance = buffer.readInt32LE(i + 4);
        if (spriteId > 0 && spriteId < 5000) {
            objects.push({ spriteId, xOffset, distance });
        }
    }
    return objects;
}

function main() {
    const extractDir = path.resolve(__dirname, '..', 'extract');
    const extractedDir = path.join(extractDir, 'DATA', 'COURSES', 'CITY', 'CITY');
    
    if (!fs.existsSync(extractedDir)) {
        console.error(`Extracted directory not found at ${extractedDir}. Did you run rsrc_extractor.js first?`);
        return;
    }

    const track = {
        name: "The City",
        segments: [],
        objects: []
    };

    const allFiles = [];
    function walk(dir) {
        fs.readdirSync(dir).forEach(f => {
            const full = path.join(dir, f);
            if (fs.statSync(full).isDirectory()) walk(full);
            else if (f.endsWith('.raw')) allFiles.push(full);
        });
    }
    walk(extractedDir);

    // Find and parse all LEC segments (Curves/Elevation)
    const lecFiles = allFiles.filter(f => path.basename(f).startsWith('LEC') || path.basename(f).includes('CEL')).sort();
    lecFiles.forEach(f => {
        const buffer = fs.readFileSync(f);
        const data = parseLec(buffer);
        track.segments.push(...data);
    });

    // Attempting to reconstruct Object placements (DLS)
    const dlsFiles = allFiles.filter(f => path.basename(f).startsWith('d_') || path.basename(f).startsWith('DLS')).sort();
    dlsFiles.forEach(f => {
        const buffer = fs.readFileSync(f);
        const data = parseDls(buffer);
        track.objects.push(...data);
    });

    // Cleanup and scale data for Phaser
    // In Road Rash, values are often large. Let's normalize curves to [-1, 1] range roughly
    track.segments = track.segments.map(s => ({
        curve: s.curve / 1024,
        elevation: s.hill / 1024
    }));

    const projectRoot = path.resolve(__dirname, '..');
    const outputPath = path.join(projectRoot, 'extract', 'city_track.json');
    fs.writeFileSync(outputPath, JSON.stringify(track, null, 2));
    console.log(`Track JSON generated: ${outputPath}`);
    console.log(`Summary: ${track.segments.length} segments, ${track.objects.length} objects.`);
}

main();
