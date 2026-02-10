# Road Rash (1996 PC) - LUT-Based Palette System

## Executive Summary

Road Rash uses a **Look-Up Table (LUT) system** for rendering biker sprites (HIBOB/LOBOB), not palette swapping as previously believed. The game stores **15 LUT tables** (256 bytes each) in `ROADRASH.EXE` at offset `0x0006C758`. Each LUT remaps sprite pixel indices to palette indices, allowing the same sprite data to render 15 different colored bikes using a **single shared palette**.

**Discovery Credit:** neparij (SourceForge DxWnd forum, Dec 18, 2025)

---

## Previous Misconceptions (DEBUNKED)

The old theory was **completely wrong**:

- **WRONG:** Game uses palette swapping (modifying indices 16-31 at runtime)
- **WRONG:** Different bikes use hue-shifted versions of base colors
- **WRONG:** Colors change by modifying PALETTE.RAW entries

**These were all incorrect assumptions based on typical 90s game techniques.**

---

## The Actual System: LUT Remapping

### How It Really Works

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│ HIBOB.DAT   │───▶│ Sprite      │───▶│ Bike LUT    │───▶│ PALETTE.RAW │
│ Pixel Data  │    │ Index (0x50)│    │ (256 bytes) │    │ RGB Colors  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
                                          │
                                          ▼
                                    Example: Bike 1
                                    Sprite 0x50 ──▶ Palette 0x2C
                                    Sprite 0x51 ──▶ Palette 0x2D
                                    Sprite 0x52 ──▶ Palette 0x20
                                    Sprite 0x53 ──▶ Palette 0x37
```

### Key Insight

1. **Single Palette:** Only ONE `PALETTE.RAW` exists (1024 bytes, 256 colors)
2. **15 LUT Tables:** 15 different remapping tables in ROADRASH.EXE
3. **No Palette Modification:** PALETTE.RAW is NEVER modified at runtime
4. **Index Remapping:** Sprite indices are remapped to palette indices via LUT

---

## Technical Details

### LUT Location

**File:** `game/ROADRASH.EXE`  
**Version:** 1.0a (Fri 08-23-1996)  
**Offset:** `0x0006C758`  
**Size:** 3,840 bytes (15 tables × 256 bytes each)

### LUT Structure

```
Offset 0x0006C758: Bike 0 LUT (256 bytes)
Offset 0x0006C858: Bike 1 LUT (256 bytes)
Offset 0x0006C958: Bike 2 LUT (256 bytes)
...
Offset 0x0006D658: Bike 14 LUT (256 bytes)
```

Each LUT is a simple 256-byte array where:
- **Index:** Sprite pixel value (0-255)
- **Value:** Palette index to use (0-255)

### Example Remapping (Bike 1)

| Sprite Index | LUT Value | Palette Index | Palette Color |
|--------------|-----------|---------------|---------------|
| 0x50 (80)    | 0x2C (44) | 44            | RGB(154, 83, 77) - Reddish |
| 0x51 (81)    | 0x2D (45) | 45            | RGB(132, 71, 66) - Reddish-brown |
| 0x52 (82)    | 0x20 (32) | 32            | RGB(77, 26, 73) - Dark purple |
| 0x53 (83)    | 0x37 (55) | 55            | RGB(68, 14, 20) - Dark red |

**Without LUT:** Sprite 0x50 → direct palette[0x50] = RGB(20, 20, 53) (dark blue) ❌  
**With LUT:** Sprite 0x50 → palette[lut[0x50]] = palette[0x2C] = RGB(154, 83, 77) (red) ✅

### Comparison Across Bikes

Sprite index 0x50 maps to different palette indices for each bike:

| Bike | LUT[0x50] | Palette Color |
|------|-----------|---------------|
| 0    | 0x33 (51) | RGB(156, 22, 21) - Red |
| 1    | 0x2C (44) | RGB(154, 83, 77) - Reddish |
| 2    | 0xDB (219)| RGB(142, 117, 56) - Tan |
| 3    | 0x68 (104)| RGB(63, 109, 16) - Green |
| ...  | ...       | ... |

This is why the old hue-shifting theory was wrong - each bike maps to **completely different palette regions**, not shifted versions of the same colors.

---

## Implementation

### File Structure

```
extract/
├── luts.json                    # Extracted LUT tables from ROADRASH.EXE
├── src/
│   ├── utils/
│   │   └── lut-loader.ts        # LUT loading and remapping utilities
│   ├── converter/
│   │   └── dat-to-spritesheet.ts # Updated with LUT support
│   └── index.ts                 # Updated to load and use LUTs
└── docs/
    └── LUT_PALETTE_SYSTEM.md    # This document
```

### Loading LUTs

```typescript
import { getLUTLoader } from "./utils/lut-loader";

const lutLoader = getLUTLoader();
lutLoader.load("extract/luts.json");

// Get LUT for a specific bike
const bike1LUT = lutLoader.getLUT(1); // Returns 256-byte array

// Remap a sprite index
const spriteIndex = 0x50;
const paletteIndex = lutLoader.remap(spriteIndex, 1); // Returns 0x2C for Bike 1
```

### Rendering with LUT

```typescript
import { DatToSpritesheet } from "./converter/dat-to-spritesheet";

// For Bike 1 with LUT-based rendering
const converter = new DatToSpritesheet(frames, palette, {
  useLUT: true,    // Enable LUT remapping
  bikeId: 1,       // Use Bike 1's LUT
  transparentIndex: 0,
});

const pngBuffer = converter.generate();
```

### Generating All 15 Variations

```typescript
// Automatically generates all 15 bike variations using correct LUTs
converter.generateAllBikeVariations(
  basePalette,
  "output/DATA/BIKERS/HIBOB",
  "hibob"
);
```

---

## Why the Old Theory Was Wrong

### The Hue-Shift Assumption

Previous analysis assumed the game used **palette swapping** like many other 90s games:
1. Load base palette with purple biker colors (indices 16-31)
2. When bike changes, shift hue of indices 16-31 to new color
3. Keep same sprite data, different palette = different colors

**This would work, but it's NOT what Road Rash does.**

### Evidence Against Hue-Shifting

1. **Different Palette Regions:** Each bike maps to completely different palette indices (0x20-0xDB range), not shifted versions of the same indices
2. **No Palette Modification:** The game never modifies PALETTE.RAW at runtime
3. **LUT Tables Exist:** 15 dedicated LUT tables in the executable prove index remapping
4. **Color Mismatch:** Old hue-shifted colors never matched actual game screenshots

### What Actually Happens

1. **Static Palette:** PALETTE.RAW is loaded once and never modified
2. **Static LUTs:** 15 LUT tables are loaded from ROADRASH.EXE
3. **Per-Bike Rendering:** Each bike uses its own LUT to remap sprite indices
4. **Correct Colors:** Sprite 0x50 → Bike 1's LUT[0x50] = 0x2C → Palette[0x2C] = reddish color

---

## Files and Data

### Source Files

| File | Purpose |
|------|---------|
| `game/ROADRASH.EXE` | Contains 15 LUT tables at offset 0x0006C758 |
| `game/DATA/PALETTE.RAW` | 256 RGB colors (1024 bytes), never modified |
| `game/DATA/BIKERS/HIBOB.DAT` | Sprite pixel data (indices 0-255) |
| `game/DATA/BIKERS/LOBOB.DAT` | Low-res sprite data (same system) |

### Extracted Data

| File | Description |
|------|-------------|
| `extract/luts.json` | 15 LUT tables (256 bytes each) |
| `extract/output/palette/palette.json` | Parsed PALETTE.RAW as JSON |
| `extract/output/DATA/BIKERS/HIBOB/` | All 15 bike variations (correct colors) |
| `extract/output/DATA/BIKERS/LOBOB/` | Low-res variations (correct colors) |

---

## Code Changes Required

### Before (WRONG - Direct Palette)

```typescript
// OLD: Direct palette lookup (WRONG)
const pixelIndex = frame.data[y * frame.width + x];
const color = palette[pixelIndex]; // WRONG - no remapping!
```

### After (CORRECT - LUT Remapping)

```typescript
// NEW: LUT-based remapping (CORRECT)
const pixelIndex = frame.data[y * frame.width + x];
const lut = getLUTLoader().getLUT(bikeId);
const paletteIndex = lut ? lut[pixelIndex] : pixelIndex;
const color = palette[paletteIndex]; // CORRECT!
```

---

## Verification

### How to Verify Correct Colors

1. **Compare with Game Screenshots:** Generated sprites should match in-game colors exactly
2. **Check Bike 1:** Should be reddish (not purple)
3. **Check Tires:** Should be dark/gray (not colored like suit)
4. **Check All 15:** Each bike should have distinct colors matching in-game bikes

### Known Good Values

From neparij's discovery (Bike 1):
- Sprite indices 0x50, 0x51, 0x52, 0x53
- Map to palette indices 0x2C, 0x2D, 0x20, 0x37
- Colors: reddish/brown tones (not purple!)

If your extraction shows purple bikers instead of colored bikes, LUT is not being applied.

---

## Technical Notes

### Memory Layout in ROADRASH.EXE

```
0x0006C758 ┌─────────────────────────────────────┐
           │ Bike 0 LUT (256 bytes)              │
0x0006C858 ├─────────────────────────────────────┤
           │ Bike 1 LUT (256 bytes)              │
0x0006C958 ├─────────────────────────────────────┤
           │ Bike 2 LUT (256 bytes)              │
           │ ...                                 │
0x0006D658 └─────────────────────────────────────┘
           │ Bike 14 LUT (256 bytes)             │
0x0006D758 (end of LUT region)
```

### Why This Design?

1. **Memory Efficient:** Single sprite set + single palette + small LUT tables
2. **Fast Rendering:** One LUT lookup per pixel, then palette lookup
3. **Flexible:** Can map any sprite index to any palette color
4. **Cache Friendly:** Sequential LUT access, sequential palette access

### Comparison with Other Games

Most 90s games use palette swapping (modifying palette at runtime). Road Rash uses **index remapping** (modifying which palette entry to use). Both achieve the same goal (multiple colors from one sprite) but through different mechanisms.

**Road Rash Approach:**
- ✅ Single palette, never modified
- ✅ 15 small LUT tables (3.8KB total)
- ✅ Fast LUT + palette lookups
- ✅ Any sprite index can map to any color

**Traditional Approach:**
- ✅ Single sprite set
- ✅ 15 full palettes (15KB total) OR hue-shifting
- ❌ Palette modification overhead
- ❌ Limited to modifying specific index ranges

---

## References

### External Sources

1. **neparij's Discovery:** SourceForge DxWnd forum, Dec 18, 2025
   - Thread: "Road Rash texture dump"
   - URL: https://sourceforge.net/p/dxwnd/discussion/general/thread/e080095150/
   - Key finding: "Finally I found how the palettes working for bikers sprites"

### Internal Sources

1. `extract/src/utils/lut-loader.ts` - LUT loading utilities
2. `extract/src/converter/dat-to-spritesheet.ts` - Rendering with LUTs
3. `extract/luts.json` - Extracted LUT data
4. `extract/src/index.ts` - Main extraction logic

---

## Summary

The Road Rash palette system uses **LUT-based index remapping**, not palette swapping:

1. **15 LUT tables** in ROADRASH.EXE at `0x0006C758`
2. **Single PALETTE.RAW** (never modified)
3. **Sprite indices remapped** via LUT before palette lookup
4. **Each bike has unique remapping** to different palette regions

**Previous hue-shifting theory was completely incorrect.** Always use LUT remapping for correct colors.

---

*Document created after implementing LUT-based extraction based on neparij's discovery.*
