# CEL_17 Extraction Process - Research Notes

## Overview

CEL_17 from `GLOBAL.RSC` contains what appears to be seawater texture data for one of the Road Rash levels. This document records the extraction process and findings.

## File Structure

**Source:** `dump/DATA/GLOBAL/CEL_17.raw`  
**Total Size:** 12,260 bytes  
**Format:** BCC (Binary Cel Container)

### BCC Header
- **Bytes 0-3:** "BCC" signature (4 bytes)
- **Bytes 4-7:** Unknown uint32 value (observed: 80)
- **Remaining bytes:** Raw image data (12,256 bytes)

## Extraction Process

### Step 1: Identify Container Type
```
Signature: "BCC"
Type: Direct image data (not a TSFO container)
Header size: 4 bytes (just the signature)
```

### Step 2: Calculate Dimensions
The image data is 12,256 bytes of raw indexed pixels. Various aspect ratios were tested:

#### Tested Dimensions

| Dimensions | Pixels | Remainder | Notes |
|------------|--------|-----------|-------|
| 304x40 | 12,160 | 96 bytes | Wide format, first row garbled |
| 152x80 | 12,160 | 96 bytes | Half-width, first row garbled |
| 80x152 | 12,160 | 96 bytes | Portrait orientation |
| 76x160 | 12,160 | 96 bytes | **Best candidate** |
| 38x320 | 12,160 | 96 bytes | Very tall, streaky appearance |
| 19x645 | 12,255 | 1 byte | Nearly exact match but poor visual |

### Step 3: Address Header Data Issues

The first 4 rows (320 pixels / 320 bytes) contained what appeared to be garbled data or metadata:
- Bytes 0-303: Garbled/corrupted data
- Bytes 304-319: Last 16 pixels of row 4 appeared valid
- Bytes 320+: Valid image data

**Solution:** Skip the first 320 bytes and use remaining 11,936 bytes

### Step 4: Palette Application

The texture uses the global game palette (`output/palette/palette.json`):
- Index 0: Transparent
- Index 1-255: Color lookup from global palette
- Colors confirmed accurate (blue tones for seawater)

## Best Export Results

### Recommended: 76x160 (Header Intact)
**File:** `CEL_17_76x160_paletted.png`
- Dimensions: 76×160 pixels
- Data used: First 12,160 bytes (includes header garbage)
- Visual quality: Good
- Remainder: 96 bytes (likely metadata or padding)

### Alternative: 76x160 (Skip 80-byte header)
**File:** `CEL_17_76x160_skip80_paletted.png`
- Dimensions: 76×160 pixels
- Data used: Bytes 80-12,240
- Remainder: 16 bytes
- Visual quality: Clean start, no garbled first rows

### Alternative: 304x40 (Wide format)
**File:** `CEL_17_304x40_paletted.png`
- Dimensions: 304×40 pixels
- Remainder: 96 bytes
- Notes: First row garbled, otherwise valid

## Technical Details

### Aspect Ratio Analysis
```
76 × 160 = 12,160 pixels (96 bytes remainder)
Aspect ratio: ~1:2.1 (wide)
```

The 76×160 dimensions produce the cleanest visual result with minimal streaking artifacts. The near-2:1 aspect ratio suggests this may be a texture strip designed to be tiled horizontally.

### Data Validation
- Total file: 12,260 bytes
- BCC header: 4 bytes
- Image data: 12,256 bytes
- Expected for 76×160: 12,160 bytes
- Difference: 96 bytes (possibly footer metadata)

## Comparison with Similar Entries

### CEL_16
- Same size: 12,260 bytes
- Same format: BCC
- Best dimensions: Likely same as CEL_17

### CEL_11 through CEL_14
- Format: TSFO containers with TADP markers
- Different extraction process (see TSFO documentation)
- Dimensions: 128×128 (stop lights)

## Conclusion

**Recommended extraction for CEL_17:**
- **Format:** 8-bit indexed paletted PNG
- **Dimensions:** 76×160 pixels
- **Skip first:** 0-80 bytes (depending on tolerance for garbled data)
- **Palette:** Global game palette (256 colors)
- **Transparency:** Index 0

The seawater texture appears to be a 76×160 pixel strip that can be tiled or stretched as needed by the game engine. The slight data overflow (96 bytes) may be footer metadata or compression padding.

## Output Location

All extracted variants available in:
```
extract/output/experimental/cel17_aspects/
```

Key files:
- `CEL_17_76x160_paletted.png` - Recommended export
- `CEL_17_76x160_skip80_paletted.png` - Clean export (header skipped)
- `CEL_17_304x40_paletted.png` - Wide format variant

## References

- Related: `extract/tools/rsc-texture-explorer.ts` (extraction tool)
- Palette: `extract/output/palette/palette.json`
- Source: `extract/dump/DATA/GLOBAL/CEL_17.raw`

---

*Document created: February 10, 2026*  
*Research by: Claude (Anthropic)*  
*For: Road Rash asset extraction project*
