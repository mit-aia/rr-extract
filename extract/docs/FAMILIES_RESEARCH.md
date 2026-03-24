# FAMILIES.RSC Research Notes

## Overview

**File:** `DATA/FAMILIES.RSC`  
**Total Size:** ~12.9 MB  
**Type:** RSC Resource Container  
**Contents:** Material/Texture Families for game levels

## File Structure

### Container Statistics

- **Total Entries:** 269
- **Large Texture Files:** 163 (80KB-134KB each)
- **Small Metadata Files:** 106 (24 bytes each)

### Size Distribution

| Size Range | Count | Type |
|------------|-------|------|
| 10KB-20KB | 1 | Small texture |
| 20KB-30KB | 5 | Small texture |
| 30KB-40KB | 6 | Small texture |
| 40KB-50KB | 12 | Medium texture |
| 50KB-60KB | 13 | Medium texture |
| 60KB-70KB | 24 | Large texture |
| 70KB-80KB | 20 | Large texture |
| 80KB-90KB | 23 | Large texture |
| 90KB-100KB | 16 | Large texture |
| 100KB-110KB | 20 | Large texture |
| 110KB-120KB | 16 | Large texture |
| 120KB-130KB | 5 | Large texture |
| 130KB-140KB | 2 | Large texture |

## Metadata Entries (24-byte files)

### Pattern

All 106 small metadata files contain the exact same 24-byte pattern:

```
Hex: 08 00 00 00 08 00 00 00 00 00 00 00 00 00 00 00 00 00 00 00 08 00 00 00
```

### Decoded Values (as uint32 LE)

| Offset | Field | Value | Notes |
|--------|-------|-------|-------|
| 0 | Unknown | 8 | Constant across all files |
| 4 | Unknown | 8 | Constant across all files |
| 8 | Unknown | 0 | Always zero |
| 12 | Unknown | 0 | Always zero |
| 16 | Unknown | 0 | Always zero |
| 20 | Unknown | 8 | Constant across all files |

### Interpretation

The consistent pattern [8, 8, 0, 0, 0, 8] suggests:

1. **Placeholders:** These are likely placeholder entries or markers
2. **Version Info:** Could indicate format version (v8.8?) 
3. **Reference Counts:** Might indicate texture references or usage counts
4. **No actual metadata:** Unlike expected texture metadata (dimensions, format), these contain no variable data

## Large Texture Files

### Data Format

The texture files do **NOT** contain standard image headers:
- No "TADP" markers found (unlike CEL files)
- No readable ASCII signatures
- First 4 bytes are NOT dimensions (decodes to impossible values like 210144x82544)

### First Bytes Pattern

Sample from FAM_1.raw:
```
e0 34 03 00 70 42 01 00 dc d2 02 17 01 00 00 00 ...
```

This pattern suggests:
1. **Custom compression/encoding** (common in 90s games)
2. **Packed texture data** with custom header
3. **Possibly encrypted** or using proprietary format

### Texture Data Analysis

File sizes don't align with standard texture formats:
- 256x256 indexed = 65,536 bytes (not matching)
- 128x128 RGB = 49,152 bytes (not matching)
- 128x128 RGBA = 65,536 bytes (not matching)

However, several sizes are close to:
- **320x256** = 81,920 bytes (matches ~82KB files)
- **320x320** = 102,400 bytes (matches ~102KB files)

## Index Pattern

The large and small files are interleaved:

```
Index:  1     2     3     4     5     6     7     ...
Type: Large  Small Large  Small Small Small Large ...
Size: ~82KB  24b   ~82KB  24b   24b   24b   ~103KB...
```

This suggests:
- Even indices (2, 4, 6, 8...) are mostly metadata placeholders
- Odd indices (1, 3, 7, 11...) are the actual texture data
- Some gaps exist (no FAM_2 in textures, etc.)

## CITY Level Connection

Based on file sizes and typical game development patterns:

### Likely Texture Types (by size)

| File Size | Likely Content |
|-----------|----------------|
| 80KB-90KB | Street textures, asphalt variants |
| 90KB-100KB | Building facades, sidewalk textures |
| 100KB-110KB | Detailed objects (cars, signs) |
| 110KB+ | Complex materials, animated textures |

### CITY-Specific Observations

The CITY level (CITY.CRS) would use:
- **Street textures:** Asphalt, lane markings, manhole covers
- **Building textures:** Brick, concrete, glass, neon signs
- **Environment:** Sidewalks, curbs, street lights, traffic signals
- **Sky/Background:** City skyline, clouds

Files in the **90KB-100KB** range likely contain:
- Building facade atlases
- Street detail textures
- Vehicle skins

## Current Challenges

### 1. Data Encoding Unknown
- No standard image signatures found
- Custom compression suspected
- May require reverse-engineering game code

### 2. No Dimension Metadata
- Unlike CEL files (TSFO containers with TADP markers)
- No header indicates width/height
- Must infer from file sizes

### 3. Potential Compression
- Files may use:
  - RLE (Run-Length Encoding)
  - LZ77/LZ78 variants
  - Custom 90s era compression
  - Proprietary EA format

## Recommendations for Decoding

### 1. Size-Based Guessing
Based on file sizes, likely dimensions:
- 82KB files: 320x256 or 256x320
- 102KB files: 320x320 or 256x400
- 120KB+ files: 512x256 or 320x384

### 2. Compression Detection
Try decompressing with common algorithms:
- zlib/inflate
- LZO
- QuickLZ
- Custom Papyrus formats

### 3. Texture Atlas Theory
Large files may contain:
- Multiple textures packed together
- Mipmaps (multiple resolutions)
- Palette + index data

## Files Analyzed

- `extract/analyze-families-metadata.ts` - Metadata analysis tool
- `extract/analyze-families-textures.ts` - Texture data analysis tool
- `extract/output/families_metadata.json` - Complete metadata dump

## Next Steps

1. **Try decompression** on texture files using common algorithms
2. **Search game executable** for texture loading code hints
3. **Compare with other RSC files** for common patterns
4. **Extract palette data** and try paletted textures
5. **Try various aspect ratios** similar to CEL investigation

## References

- Road Rash PC (1996)
- Papyrus Design Group file formats
- 90s game texture compression techniques
- Related: CEL_17 extraction (offset-based texture guessing)

---

*Document created: February 10, 2026*  
*Status: Research Phase - Decoding Method Unknown*  
*Challenge Level: High (custom/proprietary format suspected)*
