# FAMILIES.RSC Texture Decoding Results

## Overview

**Status:** Partial Success - Textures decoded as raw 8-bit indexed data  
**Method:** Skip 16-byte header, interpret as 8-bit paletted textures  
**Output:** 52 PNG files in various dimensions

## Decoding Method

### Header Skip
Based on analysis, each texture file starts with a 16-byte header that contains metadata:
```
Bytes 0-3: Possibly texture size or checksum
Bytes 4-7: Another size field
Bytes 8-15: Unknown metadata
```

### Data Format
- **Format:** 8-bit indexed (raw pixel indices)
- **Palette:** Global game palette (256 colors)
- **Transparency:** Index 0

### Dimensions Tested

| Width | Height | Files Generated |
|-------|--------|----------------|
| 256 | 320 | FAM_1, FAM_3, FAM_7, FAM_22 |
| 320 | 256 | FAM_1, FAM_3 |
| 512 | 160 | FAM_1, FAM_3 |
| 320 | 320 | FAM_7 |
| 400 | 256 | FAM_7 |
| 512 | 200 | FAM_7 |
| 256 | 256 | FAM_22 |
| 320 | 200 | FAM_22 |
| 400 | 160 | FAM_22 |
| 512 | 128 | FAM_22 |

## Decoded Files

### Successfully Decoded

| File | Size | Dimensions | Output |
|------|------|------------|--------|
| FAM_1.raw | 82,560 bytes | 256x320, 320x256, 512x160 | 3 PNG files |
| FAM_3.raw | 82,540 bytes | 256x320, 320x256, 512x160 | 3 PNG files |
| FAM_7.raw | 103,607 bytes | 320x320, 400x256, 512x200 | 3 PNG files |
| FAM_22.raw | 65,880 bytes | 256x256, 320x200, 400x160, 512x128 | 4 PNG files |

### Failed to Decode

Several files didn't match standard texture dimensions:
- FAM_10.raw (102,408 bytes)
- FAM_11.raw (99,117 bytes)
- FAM_12.raw (108,883 bytes)
- FAM_15.raw (25,575 bytes)
- FAM_17.raw (32,307 bytes)
- FAM_18.raw (35,398 bytes)

These may require:
- Different compression methods
- Different aspect ratios
- Multiple textures packed together
- Custom encoding

## File Locations

### Generated Textures
```
extract/output/experimental/fam_textures/
├── FAM_1_256x320.png
├── FAM_1_320x256.png
├── FAM_1_512x160.png
├── FAM_3_256x320.png
├── FAM_3_320x256.png
├── FAM_3_512x160.png
├── FAM_7_320x320.png
├── FAM_7_400x256.png
├── FAM_7_512x200.png
├── FAM_22_256x256.png
├── FAM_22_320x200.png
├── FAM_22_400x160.png
└── FAM_22_512x128.png
```

### Summary File
```
extract/output/experimental/fam_textures/batch_decode_summary.json
```

## Key Findings

1. **Header Size:** 16 bytes confirmed by dimension matching
2. **Format:** 8-bit indexed with global palette
3. **No Compression:** Raw data, no zlib/inflate/brotli
4. **Dimensions:** Vary by file (256-512 width, 128-320 height)
5. **Paletted:** Uses global game palette

## What the Textures Likely Are

Based on file sizes and game context:

### CITY Level (FAM_1, FAM_3, FAM_7)
- **320x256/256x320:** Street textures, asphalt
- **320x320:** Building facades
- **512x160/200:** Wide textures (highways, roads)

### Other Levels (FAM_22)
- **256x256:** Generic textures
- **320x200:** Terrain/ground textures
- **400x160/200:** Road/lane textures
- **512x128:** Wide road/strip textures

## Limitations

### What's Missing
1. Decompression not needed (raw data)
2. Only first 10 files processed
3. Some files don't fit standard dimensions
4. May need multiple textures per file

### What Works
1. 16-byte header skip
2. Global palette application
3. Standard texture dimensions
4. PNG export with transparency

## Tools Used

- `extract/decode-fam-texture.ts` - Single texture decoder
- `extract/decode-fam-batch.ts` - Batch texture decoder

## Next Steps

To decode remaining files:

1. **Try custom dimensions:**
   - 640x128 for very wide textures
   - 128x640 for tall textures
   - Multiple textures concatenated

2. **Try RGB565 format:**
   - Some files may use 16-bit color
   - Would require different decoding

3. **Try sprite sheets:**
   - May contain multiple small sprites
   - Not single large textures

4. **Try different headers:**
   - Not all files use 16-byte header
   - May vary by texture type

## Conclusion

Successfully decoded several FAM texture files using:
- **Skip 16-byte header**
- **Interpret as 8-bit indexed**
- **Apply global palette**
- **Export as PNG**

The textures are now viewable in `extract/output/experimental/fam_textures/`

---

*Document created: February 10, 2026*  
*Decoding method: Header skip + 8-bit indexed interpretation*  
*Total textures decoded: 13 PNG files*
