# Road Rash (1996 PC) - BOB File Format

## Overview

BOB files are **8-bit indexed texture files** used in Road Rash for static images like backgrounds, UI elements, and dashboard textures. Unlike DAT files which contain multiple animation frames, BOB files contain a single raw image.

**Key Characteristics:**
- Raw 8-bit indexed pixel data (no header!)
- Each byte is a palette index (0-255)
- Dimensions must be inferred from file size or naming conventions
- Uses the game's standard 256-color palette (`PALETTE.RAW`)

---

## File Format Specification

### Structure

```
┌─────────────────────────────────────────┐
│ Raw Pixel Data (width × height bytes)  │
│ Each byte = palette index (0-255)     │
│                                         │
│ No header!                              │
│ No compression!                         │
│ No metadata!                            │
└─────────────────────────────────────────┘
```

**File Size:** width × height (in bytes)  
**Pixel Format:** 8-bit indexed  
**Color Depth:** 256 colors (via PALETTE.RAW)  
**Transparency:** Index 0 = transparent

---

## Known File Types

### 1. Mattes (Screen Overlays)

| File | Dimensions | Size | Description |
|------|------------|------|-------------|
| `MATTE.BOB` | 640×480 | 307,200 bytes | Full-screen matte overlay |

**Purpose:** Alpha-blended overlays for screen transitions or effects.

### 2. Clouds (Sky Backgrounds)

| File | Dimensions | Size | Description |
|------|------------|------|-------------|
| `BIGCLOUD.BOB` | 512×256 | 131,072 bytes | Large cloud texture |
| `LILCLOUD.BOB` | 256×128 | 32,768 bytes | Small cloud texture |

**Purpose:** Parallax scrolling sky backgrounds during races.

### 3. Meters (Speedometers)

| File | Dimensions | Size | Description |
|------|------------|------|-------------|
| `BIGMETER.BOB` | 160×76 | 12,160 bytes | Large speedometer |
| `LILMETER.BOB` | 80×38 | 3,040 bytes | Small speedometer |

**Purpose:** HUD speedometer displays (high-res and low-res versions).

**Note:** File sizes don't match standard dimensions - may have different proportions than expected.

### 4. Horizons (Track Backgrounds)

| File | Dimensions | Size | Aspect | Description |
|------|------------|------|--------|-------------|
| `CITY.BOB` | **720×320** | 230,400 bytes | 2.25:1 (9:4) | City horizon (high-res) |
| `NAPA.BOB` | **720×320** | 230,400 bytes | 2.25:1 (9:4) | Napa Valley horizon (high-res) |
| `PCH.BOB` | **720×320** | 230,400 bytes | 2.25:1 (9:4) | Pacific Coast Highway (high-res) |
| `PENIN.BOB` | **720×320** | 230,400 bytes | 2.25:1 (9:4) | Peninsula horizon (high-res) |
| `SIERRA.BOB` | **720×320** | 230,400 bytes | 2.25:1 (9:4) | Sierra Nevada horizon (high-res) |
| `LCITY.BOB` | **360×160** | 57,600 bytes | 2.25:1 (9:4) | City horizon (low-res) |
| `LNAPA.BOB` | **360×160** | 57,600 bytes | 2.25:1 (9:4) | Napa horizon (low-res) |
| `LPCH.BOB` | **360×160** | 57,600 bytes | 2.25:1 (9:4) | PCH horizon (low-res) |
| `LPENIN.BOB` | **360×160** | 57,600 bytes | 2.25:1 (9:4) | Peninsula horizon (low-res) |
| `LSIERRA.BOB` | **360×160** | 57,600 bytes | 2.25:1 (9:4) | Sierra horizon (low-res) |

**Naming Convention:**
- **No prefix:** High-resolution (720×320)
- **"L" prefix:** Low-resolution (360×160 = ½ dimensions)

**Purpose:** Track-specific panoramic background images that scroll with the camera.

**Note:** The 720×320 (2.25:1) aspect ratio was determined through visual testing using an interactive web tool. This ultra-wide format is typical for racing game horizon/backdrop textures.

### 5. Dashboard Textures

| File | Dimensions | Size | Description |
|------|------------|------|-------------|
| `KHIDASH.BOB` | 320×238 | 76,160 bytes | Kilometer dashboard (high-res) |
| `MHIDASH.BOB` | 320×238 | 76,160 bytes | MPH dashboard (high-res) |
| `KLODASH.BOB` | 160×119 | 19,200 bytes | Kilometer dashboard (low-res) |
| `MLODASH.BOB` | 160×119 | 19,200 bytes | MPH dashboard (low-res) |

**Naming Convention:**
- **"KH" prefix:** Kilometer speedometer
- **"MH" prefix:** Miles per hour speedometer
- **"HI" prefix:** High-resolution
- **"LO" prefix:** Low-resolution

**Purpose:** Bike instrument panel backgrounds.

---

## Dimension Inference

Since BOB files have no header, dimensions must be calculated from file size:

### Algorithm

```typescript
function inferDimensions(filename: string, size: number): { width: number; height: number } {
  // 1. Check known dimensions table
  if (KNOWN_DIMENSIONS[filename]) {
    return KNOWN_DIMENSIONS[filename];
  }
  
  // 2. Check for low-res prefix ("L")
  const isLowRes = filename.startsWith("L");
  const multiplier = isLowRes ? 0.5 : 1.0;
  
  // 3. Try standard game resolutions
  const candidates = [
    { w: 640, h: 480 }, { w: 512, h: 256 },
    { w: 480, h: 480 }, { w: 400, h: 300 },
    { w: 384, h: 384 }, { w: 320, h: 240 },
    { w: 256, h: 256 }, { w: 256, h: 128 },
    { w: 240, h: 240 }, { w: 160, h: 160 }
  ];
  
  for (const candidate of candidates) {
    const width = Math.floor(candidate.w * multiplier);
    const height = Math.floor(candidate.h * multiplier);
    if (width * height === size) {
      return { width, height };
    }
  }
  
  // 4. Fallback: factorize size
  for (let w = 640; w >= 64; w--) {
    if (size % w === 0) {
      const h = size / w;
      if (h >= 32 && h <= 480) {
        return { width: w, height: h };
      }
    }
  }
}
```

---

## Rendering

### Color Lookup

```
Pixel Data → Palette Index → PALETTE.RAW → RGB Color
```

**Example:**
```
BOB pixel value: 0x1A (26)
PALETTE.RAW[26]: RGB(75, 25, 162) - Purple
Final pixel color: RGB(75, 25, 162)
```

### Transparency

- **Index 0** is always transparent
- When rendering, pixels with value 0 should have alpha = 0
- Index 0 typically maps to RGB(0, 0, 255) (blue) in PALETTE.RAW

### Comparison with DAT Format

| Feature | BOB | DAT |
|---------|-----|-----|
| **Format** | Single image | Multiple frames |
| **Header** | None | Width/Height per frame |
| **Animation** | No | Yes |
| **Size** | Fixed | Variable |
| **Use Case** | Backgrounds, UI | Sprites |
| **Palette** | Uses PALETTE.RAW directly | Uses LUT remapping |

**Key Difference:**
- BOBs use palette **directly** (pixel index → palette color)
- DATs use **LUT remapping** (pixel index → LUT → palette index → palette color)

---

## File Locations

```
game/
└── IMAGES/
    ├── MATTE.BOB              # Screen overlay
    ├── BIGCLOUD.BOB           # Large cloud
    ├── LILCLOUD.BOB           # Small cloud
    ├── BIGMETER.BOB           # Speedometer (large)
    ├── LILMETER.BOB           # Speedometer (small)
    ├── HORIZONS/
    │   ├── CITY.BOB           # City track horizon
    │   ├── LCITY.BOB          # City horizon (low-res)
    │   ├── NAPA.BOB           # Napa Valley horizon
    │   ├── LNAPA.BOB          # Napa horizon (low-res)
    │   ├── PCH.BOB            # Pacific Coast Highway
    │   ├── LPCH.BOB           # PCH horizon (low-res)
    │   ├── PENIN.BOB          # Peninsula horizon
    │   ├── LPENIN.BOB         # Peninsula horizon (low-res)
    │   ├── SIERRA.BOB         # Sierra Nevada horizon
    │   └── LSIERRA.BOB        # Sierra horizon (low-res)
    └── BIKES/
        ├── RAT/
        │   ├── KHIDASH.BOB    # Dashboard (km/h, high)
        │   ├── KLODASH.BOB    # Dashboard (km/h, low)
        │   ├── MHIDASH.BOB    # Dashboard (mph, high)
        │   └── MLODASH.BOB    # Dashboard (mph, low)
        ├── SPORT/
        │   ├── KHIDASH.BOB
        │   ├── KLODASH.BOB
        │   ├── MHIDASH.BOB
        │   └── MLODASH.BOB
        └── SUPER/
            ├── KHIDASH.BOB
            ├── KLODASH.BOB
            ├── MHIDASH.BOB
            └── MLODASH.BOB
```

---

## Extraction

### Using extract-bobs.ts

```bash
# Extract all BOB files
cd extract
npx ts-node src/extract-bobs.ts

# Output:
#   - extract/output/IMAGES/*.png (converted with palette)
#   - extract/dump/IMAGES/*.raw (raw indexed data)
#   - extract/output/IMAGES/_bob_metadata.json (metadata)
```

### Manual Extraction (Python)

```python
import struct
from PIL import Image

# Read BOB file
with open("CITY.BOB", "rb") as f:
    data = f.read()

# Known dimensions - IMPORTANT: Horizons are 720x320 (2.25:1), not square!
width, height = 720, 320  # 720 x 320 = 230,400 bytes

# Create indexed image
img = Image.new("P", (width, height))
img.putdata(data)

# Load palette (PALETTE.RAW format: RGBA per color)
palette = []
with open("PALETTE.RAW", "rb") as f:
    for i in range(256):
        r, g, b, _ = struct.unpack("BBBB", f.read(4))
        palette.extend([r, g, b])

img.putpalette(palette)
img.save("CITY.png")
```

---

## Technical Notes

### Why No Header?

BOB files lack headers because:
1. They're loaded by hardcoded paths in the game
2. Dimensions are known at compile time
3. Saves a few bytes per file
4. Simplifies game code (no parsing needed)

### Low-Res Versions

Files with "L" prefix are low-resolution versions:
- **½ width, ½ height** = ¼ file size
- Used for memory/performance optimization
- Probably selected based on detail level settings

### Comparison with RRI Files

| Format | BOB | RRI |
|--------|-----|-----|
| **Content** | Indexed image | JPEG image |
| **Palette** | Required | N/A |
| **Compression** | None | JPEG |
| **Use** | In-game textures | UI/Menu images |

**Conversion:** RRI files can simply be renamed to .JPG and viewed.

---

## References

1. **SourceForge Thread:** Road Rash texture dump
   - URL: https://sourceforge.net/p/dxwnd/discussion/general/thread/e080095150/
   - Author: Pumpkins, gho (DxWnd developers)

2. **Papyrus File Formats:**
   - DAT Format: https://moddingwiki.shikadi.net/wiki/DAT_Format_(Papyrus)

3. **Extracted Data:**
   - Location: `extract/output/IMAGES/`
   - Metadata: `extract/output/IMAGES/_bob_metadata.json`

---

*Document created after analyzing 27 BOB files from Road Rash (1996 PC)*
