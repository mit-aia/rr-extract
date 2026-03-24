# FAM Texture Converter - Usage Instructions

## Problem
The decompressed textures show streaky/incorrect output because:
1. Dimensions were not correct
2. Palette was not applied
3. Output was not organized properly

## Solution

### Prerequisites
You need:
- Node.js installed
- Decompressed .bin files from FAM textures
- Global game palette (palette.json)

### File Organization
```
extract/
├── output/
│   ├── fam_decompressed/    # Put your .bin files here
│   ├── fam_pngs/             # PNGs will be created here
│   ├── fam_binaries/         # Binaries will be copied here
│   └── palette/
│       └── palette.json      # Game palette file
└── convert_fam_proper_final.js  # Run this script
```

### Usage

1. **Place your decompressed .bin files** in `extract/output/fam_decompressed/`

2. **Place the palette** in `extract/output/palette/palette.json`
   - Format: Array of {index, r, g, b} objects
   - See sample below

3. **Run the converter:**
   ```bash
   cd extract
   node convert_fam_proper_final.js
   ```

### What It Does

1. **Tests multiple dimensions** for each texture (finds best 3)
2. **Applies the game palette** to indexed color data
3. **Generates multiple PNGs** with different dimensions
4. **Organizes output** into separate folders

### Output

- **PNGs:** `extract/output/fam_pngs/FAM_XXX_WxH.png`
- **Binaries:** `extract/output/fam_binaries/FAM_XXX.bin`

Each texture gets multiple dimension variants. **Check which one looks correct** (not streaky).

### For FAM_107 (Tree)

Common tree texture dimensions:
- 256x256 - Square texture
- 320x256 - Landscape
- 512x256 - Wide tree atlas

Look for:
- Clear tree shape
- No horizontal streaks
- Correct aspect ratio

### Sample Palette Format

```json
[
  {"index": 0, "r": 0, "g": 0, "b": 0},
  {"index": 1, "r": 255, "g": 0, "b": 0},
  ...
]
```

If no palette found, uses grayscale (will look gray but correctly shaped).

## Files Created

- `convert_fam_proper_final.js` - Main converter script
- `FAM_CONVERT_README.md` - This file
- `output/fam_pngs/` - PNG output directory
- `output/fam_binaries/` - Binary output directory

## Troubleshooting

**"No .bin files found"**
- Make sure decompressed files are in `output/fam_decompressed/`

**"All images look wrong"**
- Try different dimensions - the converter generates multiple options
- Check if palette is loaded (should say "Loaded X colors")

**"Streaky images"**
- This is expected for wrong dimensions
- Look through all generated variants for each file
- The correct one will have proper texture shape

## Notes

- The converter generates **multiple PNGs per texture** with different dimensions
- This lets you find the correct aspect ratio visually
- FAM_107 (tree) likely needs 256x256 or 512x256 based on typical game textures
- City textures may be 640x400, 512x256, etc.
