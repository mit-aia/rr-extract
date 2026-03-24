# FAM Format Analysis and Extraction Documentation

## Overview

This document details the analysis and extraction attempts for the FAM (Family) texture format used in Road Rash (1996 PC). The FAMILIES.RSC file contains compressed texture data for game sprites.

## File Structure

### FAMILIES.RSC Container
- **Format**: PKWARE Data Compression Library v1.11 (IMPLODE)
- **Total entries**: 269 entries
- **Successful decompression**: 163 texture files
- **File location**: `game/DATA/FAMILIES.RSC`

### Entry Structure (32-byte header)
```
Bytes 0-3:   Decompressed size (uint32)
Bytes 4-7:   Compressed size (uint32)
Bytes 8-11:  Checksum/ID
Bytes 12-15: Version (always 1)
Bytes 16+:   PKWARE IMPLODE compressed data
```

## Decompression Process

### Compression Algorithm
- **Type**: PKWARE IMPLODE/EXPLODE
- **Library used**: `implode-decoder` npm package
- **Success rate**: 100% of texture entries

### Decompression Steps
1. Read 16-byte header to get sizes
2. Skip 16 bytes to compressed data
3. Use implode-decoder to decompress
4. Output: Raw binary data with embedded metadata

## Decompressed Data Structure

### Multi-Image Format
Each decompressed FAM entry contains **multiple separate images** (sprites):

```
[File Header] -> Contains offset table pointing to each image
  |
  +-- [Image 0]
  |     +-- NARR marker (4 bytes: "NARR")
  |     +-- DFRR marker (4 bytes: "DFRR")
  |     +-- Metadata (variable length)
  |     +-- BCCP header (48 bytes)
  |     +-- Pixel data (variable length)
  |
  +-- [Image 1]
  |     +-- NARR marker
  |     ...
  |
  +-- [Image N]
```

### Marker Analysis

#### NARR (Narrative/Image Start)
- **Value**: 0x4E415252 ("NARR")
- **Purpose**: Marks the beginning of each image entry
- **Location**: Variable offsets throughout file

#### DFRR (Data Reference)
- **Value**: 0x44465252 ("DFRR")
- **Purpose**: Follows NARR, contains image metadata
- **Structure**:
  - Offset +0: "DFRR" signature
  - Offset +4 to +140: Metadata (dimensions, offsets, etc.)

#### BCCP (Bitmap Container)
- **Value**: 0x42434350 ("BCCP")
- **Purpose**: Marks start of pixel data container
- **Header size**: 48 bytes (confirmed)
- **Structure**:
  - [0-3]: "BCCP" signature
  - [4-47]: Metadata fields

## Extraction Attempts

### Attempt 1: Single Large Texture
**Approach**: Treat entire decompressed file as one texture
**Result**: Failed - produced garbled images with multiple sprites overlapping
**Issue**: Did not account for multi-image structure

### Attempt 2: Individual Sprites with Fixed Offsets
**Approach**: Parse NARR markers, extract each as separate sprite
**Parameters tested**:
- BCCP header: 32 bytes (incorrect)
- Row skip: 0
- Height: Calculated from file size

**Result**: Partially worked but had issues:
- Random pixels at top of images
- Wrong height calculations
- Some sprites cut off

### Attempt 3: Pitch-Based Extraction
**Approach**: Account for row pitch (stride) in pixel data
**Parameters**:
- Width: 128 pixels (visible)
- Pitch: 256 bytes (row stride)
- BCCP header: 48 bytes (confirmed)

**Result**: Better alignment but still issues:
- Height calculation incorrect
- Some sprites missing bottom half
- Row skip needed

### Attempt 4: SKIP2R Mode (Current)
**Approach**: Skip first 2 rows of pixel data
**Parameters**:
- Row skip: 2 rows
- Height: Fixed at 60 pixels (experimentally determined)
- Width: 128 pixels
- Pitch: 256 bytes
- BCCP header: 48 bytes

**Result**: 
- ✓ Clean sprites without random pixels
- ✓ Proper alignment
- ✗ Fixed height (60px) cuts off larger sprites
- ✗ Some assets missing bottom half

## Current Issues

### Issue 1: Variable Heights
**Problem**: Different sprites have different heights
- Bus stops: ~50-60 pixels
- Buildings: ~80-100+ pixels
- Trees/foliage: Variable
- Roads: Different sizes

**Current workaround**: Fixed height of 60 pixels
**Impact**: Larger sprites are truncated

### Issue 2: Height Detection
**Problem**: Cannot reliably detect actual image height from metadata
**Attempts**:
- Analyzed DFRR metadata for dimension values
- Checked BCCP header fields
- Searched for width*height patterns
- Tried factorizing pixel data size

**Results**: No consistent height value found in headers

### Issue 3: Pixel Data Boundaries
**Problem**: Determining where one sprite ends and next begins
**Gap between images**: 
- BCCP header to next NARR
- Contains padding/unknown data
- Size varies per image

## Metadata Analysis

### DFRR Structure (Image 28 of FAM_202)
```
Offset +0:   1381123652 ("DFRR")
Offset +4:   92
Offset +8:   172
Offset +12:  372
Offset +16:  248
Offset +20:  280
Offset +24:  1
Offset +28:  27
Offset +32:  34
Offset +36:  172
Offset +40:  384
Offset +44:  256   <- Possibly related to width/pitch
Offset +48:  280
...
Offset +92:  1095649613 ("MINA")
```

### Potential Dimension Locations
Multiple values in metadata could be dimensions:
- Offset +4: 92 (unlikely - too small)
- Offset +44: 256 (matches pitch)
- Offset +88: 134 (close to 128)

No clear width*height = pixel_count pattern found.

## Test Results

### Test Skip Values (Row Skip)
Tested different row skip values for NARR 28:
- skip0: Random pixels at top
- skip1: Some garbage visible
- **skip2: Cleanest result**
- skip3+: May cut off top of image

### Test Heights
Tested heights from 40 to 95 pixels:
- h40: Too short, cuts off image
- h50: Partial image
- h55: Better
- **h60: Good for most sprites**
- h80+: May include garbage from next image

## Technical Details

### Pixel Data Layout
```
[BCCP Header - 48 bytes]
[Row 0] - Garbage/metadata
[Row 1] - Garbage/metadata
[Row 2+] - Actual pixel data starts
...
[Row N] - Image ends
[Padding/Next image data]
```

### Memory Layout
- Row 0-1: Skip (garbage)
- Row 2-61: Image data (60 rows)
- Each row: 256 bytes stride, 128 visible pixels

### Image Content Analysis
**Image 28 (Bus Stop)**:
- Left sprite: Bus shelter front view
- Right sprite: Bus shelter side view
- Contains: Roof, walls, bench, windows
- Actual height: ~60-70 pixels

## Recommendations

### Option 1: Variable Height Detection
Implement algorithm to detect actual image height:
- Scan rows from top to find first content
- Scan from bottom to find last content
- Extract only rows with actual pixels
- Challenge: Distinguish image end from next image start

### Option 2: Multiple Pass Extraction
Extract each image at multiple heights:
- Try heights: 40, 50, 60, 70, 80, 90, 100
- Keep versions with most visible content
- Let user choose correct version

### Option 3: Metadata Reverse Engineering
- Analyze game executable (ROADRASH.EXE)
- Find image loading function
- Understand exact dimension calculation
- Implement matching algorithm

### Option 4: Heuristic-Based
Use heuristics to estimate height:
- Most common sprite sizes in game
- Aspect ratio patterns
- Content-based detection (non-zero pixels)

## Current Implementation

### Working Parameters
```typescript
const PITCH = 256;        // Row stride
const WIDTH = 128;        // Visible width
const ROW_SKIP = 2;       // Skip first 2 rows
const HEIGHT = 60;        // Fixed height (PROBLEMATIC)
const BCCP_SKIP = 48;     // BCCP header size
```

### Extraction Code
```typescript
for (let y = 0; y < HEIGHT; y++) {
  for (let x = 0; x < WIDTH; x++) {
    const idx = pixelStart + (y + ROW_SKIP) * PITCH + x;
    // Extract pixel at idx
  }
}
```

## Conclusion

The FAM format contains multiple sprites per file with:
- 48-byte BCCP headers
- Variable pixel data sizes
- Need for row skipping (2 rows)
- Pitch of 256 bytes for 128-pixel width

**Main unsolved issue**: Reliable height detection per sprite

Current extraction works for small sprites (~60px height) but truncates larger assets.

## Files Generated

### Output Location
`extract/output/FAMILIES/`

### Naming Convention
`FAM_<entry>_<index>_<side>_<width>x<height>.png`
- `side`: "left" or "right" (each image has 2 sprites)
- `width`: Always 128
- `height`: Currently fixed at 60 (variable in reality)

### Statistics
- Total sprites: ~1000+
- Average size: 128x60 pixels
- Format: PNG with palette colors
- Transparency: Index 0 is transparent

---

*Document created: February 10, 2026*
*Status: Partial success - height detection needed*
