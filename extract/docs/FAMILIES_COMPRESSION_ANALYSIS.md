# FAMILIES.RSC Compression Analysis

## Summary

**Status:** Confirmed compressed - Custom EA format suspected  
**Compression Ratio:** ~39-42%  
**Algorithm:** Unknown (likely proprietary EA format)  
**Difficulty:** High - requires reverse engineering

## Header Structure (16 bytes)

```
[00-03] Field0: Uncompressed size (e.g., 210,144 for FAM_1)
[04-07] Field1: Compressed data size (e.g., 82,544 for FAM_1)
[08-11] Field2: Checksum/CRC/ID (varies per file)
[12-15] Field3: Version/Type (always 1)
```

## Analysis Results

### Header Values Across Files

| File | Total Size | Field0 (Uncompressed) | Field1 (Compressed) | Compression Ratio |
|------|------------|-------------------------|---------------------|-------------------|
| FAM_1 | 82,560 | 210,144 | 82,544 | 39.3% |
| FAM_3 | 82,540 | 210,144 | 82,524 | 39.3% |
| FAM_7 | 103,607 | 247,004 | 103,591 | 41.9% |
| FAM_10 | 102,408 | 242,020 | 102,392 | 42.3% |
| FAM_11 | 99,117 | 269,728 | 99,101 | 36.7% |

### Key Findings

1. **Field0 = Uncompressed Size**
   - Always larger than file size
   - Compression ratios: 36-42%
   - Typical for dictionary-based compression (LZ77/LZSS)

2. **Field1 = Compressed Data Size**
   - Always equals: `file_size - 16`
   - The 16 bytes is the header
   - Remaining bytes are compressed texture data

3. **Field3 = Constant (1)**
   - Appears in all files
   - Likely version number or format type

4. **Field2 = Checksum/CRC**
   - Unique per file
   - Likely integrity check for compressed data

## Compression Characteristics

### Data Pattern Analysis

**Byte Distribution:**
- Min value: 0
- Max value: 255
- Average: ~127.8 (uniform distribution)
- **Result:** Data appears random/compressed (not RLE)

**Pattern Detection:**
- Zero runs (3+ consecutive): 2 (very low)
- FF runs (2+ consecutive): 13 (very low)
- **Result:** Not RLE compressed

**Dictionary-based indicators:**
- All byte values present (0-255)
- Uniform distribution
- Low repetition
- **Result:** LZ77/LZSS type compression likely

### Failed Decompression Attempts

1. **zlib/inflate** - Failed
2. **zlib/unzip** - Failed
3. **zlib/gunzip** - Failed
4. **brotli** - Failed
5. **RLE** - Failed (not enough repetition)
6. **4-bit packing** - Failed
7. **Delta encoding** - Failed

## Theories

### Theory 1: Proprietary EA Format
Most likely scenario. EA games commonly used custom compression:
- Need for Speed series: Used custom formats
- Road Rash series: Likely similar approach
- Requires reverse engineering game executable

### Theory 2: Papyrus Compression
Road Rash PC (1996) was developed by Papyrus Design Group:
- May use Papyrus-specific compression
- Could be similar to other Papyrus games
- Documentation likely lost/never public

### Theory 3: Standard Format + Custom Header
Possibly standard compression (LZ77) with custom EA wrapper:
- 16-byte custom header
- Standard LZ77 compressed data
- Would need custom decompressor

## Uncompressed Size Calculations

### Possible Texture Dimensions

For FAM_1 (210,144 bytes uncompressed):
- **Option 1:** 512 × 410 (210,432) - close!
- **Option 2:** 640 × 328 (209,920) - close!
- **Option 3:** 256 × 820 (209,920) - close!
- **Option 4:** Multiple textures: e.g., 4 × (256×205)

The sizes don't align perfectly with standard power-of-2 textures, suggesting either:
1. Multiple textures packed together
2. Non-standard dimensions
3. Additional metadata in uncompressed data

## What We Know

### Confirmed:
1. Files are compressed (39-42% ratio)
2. 16-byte header with size info
3. Not using standard zlib/gzip
4. Not RLE or simple encoding
5. Dictionary-based compression (LZ77/LZSS style)

### Unknown:
1. Exact compression algorithm
2. How to decompress
3. Final texture format (RGB, indexed, etc.)
4. Texture dimensions

## Potential Approaches

### Approach 1: Reverse Engineering
**Difficulty:** Very High  
**Steps:**
1. Disassemble game executable
2. Find texture loading functions
3. Locate decompression routine
4. Port or use the algorithm

### Approach 2: Brute Force
**Difficulty:** High  
**Steps:**
1. Try all known 90s compression algorithms
2. Test LZ77 variants with different parameters
3. Check for EA-specific formats (RefPack, etc.)

### Approach 3: Library Search
**Difficulty:** Medium  
**Steps:**
1. Search for Road Rash modding communities
2. Check if decompression tools exist
3. Look for documentation on EA formats

### Approach 4: Correlation
**Difficulty:** Medium  
**Steps:**
1. Compare compressed sizes to known textures
2. Find patterns in compressed data
3. Attempt statistical analysis

## Recommendations

### Short Term:
1. **Document the format** - Done ✓
2. **Preserve raw files** - Done ✓
3. **Search for existing tools** - Recommended

### Long Term:
1. **Contact modding community** - May have solutions
2. **Reverse engineer if critical** - Time intensive
3. **Use alternative texture sources** - May be easier

## Related Formats

### EA RefPack
- Used in many EA games
- LZ77 variant
- Signature: 0x10FB (may not match)

### LZSS Variants
- Many 90s games used custom LZSS
- Varying window sizes and parameters
- May be worth trying

### Papyrus Formats
- NASCAR Racing series (same developer)
- May share compression code
- Worth researching

## Files

- `extract/docs/FAMILIES_RESEARCH.md` - Initial research
- `extract/docs/FAMILIES_DECODED.md` - Decoding attempts
- `extract/docs/FAMILIES_COMPRESSION_ANALYSIS.md` - This file

## Conclusion

The FAMILIES.RSC textures are confirmed to be **compressed with a proprietary algorithm**, likely custom to EA/Papyrus. The compression ratio (39-42%) suggests a dictionary-based method (LZ77/LZSS variant), but the exact algorithm is unknown.

**Decoding requires either:**
1. Reverse engineering the game executable
2. Finding existing tools/documentation
3. Brute force attempts with known algorithms

This is a complex task beyond simple file analysis and would require deeper reverse engineering work.

---

*Document created: February 10, 2026*  
*Analysis status: Confirmed compressed, algorithm unknown*  
*Difficulty: High - Requires reverse engineering or specialized knowledge*
