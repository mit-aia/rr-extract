const fs = require('fs');
const path = require('path');

/**
 * Recreates rsrc_extractor.py logic in Node.js.
 * Extracts resources from .CRS or .RSC files (Papyrus Resource format).
 * Usage: node rsrc_extractor.js <file>.CRS
 */

function extractBuffer(buffer, outputDir, fileName, depth = 0) {
    if (depth > 10) {
        console.log(`Max depth reached for ${fileName}`);
        return;
    }
    if (buffer.length < 24) {
        const outputPath = path.join(outputDir, fileName);
        if (!fs.existsSync(outputPath)) fs.writeFileSync(outputPath, buffer);
        return;
    }

    const signature = buffer.slice(0, 4).toString('ascii').trim();
    const containerSigs = ['CSRE', 'CRSR', 'CMAF', 'PSRC', 'SGSR', 'DONR', 'TSFO', 'OFST'];
    
    // Always save the raw data for every node for inspection
    const outputPath = path.join(outputDir, fileName);
    if (!fs.existsSync(outputPath)) fs.writeFileSync(outputPath, buffer);

    if (!containerSigs.includes(signature)) {
        console.log(`Saved leaf: ${fileName} (${buffer.length} bytes) sig=${signature}`);
        return;
    }

    console.log(`Entering container: ${signature} (${fileName}) depth=${depth}`);
    const fileListOffset = buffer.readUInt32LE(16);
    const dataOffset = buffer.readUInt32LE(20);
    const noOfFiles = Math.floor(dataOffset / 32);

    if (noOfFiles === 0 || noOfFiles > 1000) return; // Sanity check

    const subDir = path.join(outputDir, fileName.replace(/\.[^/.]+$/, ''));
    if (!fs.existsSync(subDir)) fs.mkdirSync(subDir, { recursive: true });

    let currentOffset = fileListOffset + 16;
    for (let i = 0; i < noOfFiles; i++) {
        if (currentOffset + 32 > buffer.length) break;

        const typeRaw = buffer.slice(currentOffset, currentOffset + 4);
        const fileType = Array.from(typeRaw).reverse().map(b => String.fromCharCode(b)).join('').replace(/[^a-zA-Z0-9]/g, '').trim() || 'UNKN';
        const fileIndex = buffer.readUInt32LE(currentOffset + 4);
        const fileOffset = buffer.readUInt32LE(currentOffset + 8);
        const fileSize = buffer.readUInt32LE(currentOffset + 12);

        if (fileSize === 0 || fileOffset === 0) {
            currentOffset += 32;
            continue;
        }

        const fileData = buffer.slice(fileOffset, fileOffset + fileSize);
        const subFileName = `${fileType}_${fileIndex}.raw`;

        // Recurse
        extractBuffer(fileData, subDir, subFileName, depth + 1);

        currentOffset += 32;
    }
}

function main() {
    const args = process.argv.slice(2);
    if (args.length < 1) {
        console.log('Usage: node rsrc_extractor.js <file>.CRS');
        process.exit(0);
    }

    const inputFile = path.resolve(args[0]);
    const extractRoot = path.resolve(__dirname, '..', 'extract');
    const gameRoot = path.resolve(__dirname, '..', 'game');

    // Calculate relative output path mirroring the game structure
    let relativeInput;
    const lowerInput = inputFile.toLowerCase();
    const lowerGame = gameRoot.toLowerCase();

    if (lowerInput.startsWith(lowerGame)) {
        relativeInput = path.relative(gameRoot, inputFile);
    } else {
        relativeInput = path.basename(inputFile);
    }

    // Ensure we don't have leading slashes/dots that mess up path.join
    const outputSubDir = path.join(path.dirname(relativeInput), path.basename(inputFile, path.extname(inputFile)));
    const outputBaseDir = path.resolve(extractRoot, outputSubDir);

    if (!fs.existsSync(outputBaseDir)) {
        fs.mkdirSync(outputBaseDir, { recursive: true });
    }

    let buffer;
    try {
        buffer = fs.readFileSync(inputFile);
    } catch (err) {
        console.error(`Error: Could not read file ${inputFile}`);
        process.exit(1);
    }

    extractBuffer(buffer, outputBaseDir, path.basename(inputFile));
}

main();
