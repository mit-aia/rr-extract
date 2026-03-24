const fs = require('fs');
const decodeImplode = require('implode-decoder');

const buffer = fs.readFileSync('../game/DATA/FAMILIES.RSC');

// Parse header
const fileListOffset = buffer.readUInt32LE(16);
const dataOffset = buffer.readUInt32LE(20);
const entryCount = Math.floor(dataOffset / 32);

// Get first large FAM entry
let offset = fileListOffset + 16;
for (let i = 0; i < entryCount; i++) {
  const typeRaw = buffer.slice(offset, offset + 4);
  const type = Array.from(typeRaw).reverse().map(b => String.fromCharCode(b)).join('').replace(/[^a-zA-Z0-9]/g, '').trim();
  const index = buffer.readUInt32LE(offset + 4);
  const entryDataOffset = buffer.readUInt32LE(offset + 8);
  const size = buffer.readUInt32LE(offset + 12);
  
  if (size > 1000) {
    const entryData = buffer.slice(entryDataOffset, entryDataOffset + size);
    const decompressedSize = entryData.readUInt32LE(0);
    const compressedSize = entryData.readUInt32LE(4);
    
    console.log('Entry', index, '- trying different offsets...');
    console.log('Expected decompressed size:', decompressedSize);
    console.log('Compressed size in header:', compressedSize);
    
    // Try offsets 0-20
    for (let startOffset = 0; startOffset <= 20; startOffset++) {
      const testData = entryData.slice(8 + startOffset);
      
      const decoder = decodeImplode();
      const chunks = [];
      let error = null;
      
      decoder.on('data', (chunk) => chunks.push(chunk));
      decoder.on('error', (err) => { error = err; });
      decoder.on('end', () => {
        const result = Buffer.concat(chunks);
        if (result.length > 100 && !error) {
          console.log('  Offset', startOffset, ': SUCCESS - decompressed', result.length, 'bytes');
          if (Math.abs(result.length - decompressedSize) < 100) {
            console.log('    *** MATCHES expected size! ***');
          }
        }
      });
      
      decoder.write(testData);
      decoder.end();
    }
    
    break;
  }
  
  offset += 32;
}

// Keep process alive for async operations
setTimeout(() => process.exit(0), 1000);
