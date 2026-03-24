# Road Rash FAM/BOB Sprite Dimension System

## Overview
Road Rash uses a **runtime-calculated** system for determining sprite dimensions. The game does NOT store width/height in file headers - instead, it calculates dimensions based on:
1. **File size** divided by known widths
2. **Global resolution mode** (high-res vs low-res)
3. **Hardcoded constants** for specific asset types
4. **Pre-allocated buffer sizes** from the image table

---

## How Dimensions Are Determined

### Method 1: File Size + Known Width (BOB Files)

**Function**: `FUN_0044c5f0` (0x0044c5F0) - Primary image loader

```c
// The game reads the file and determines height from file_size / width
uint load_bob_image(char* filename, uint width, int height, int* dest) {
    HANDLE hFile = CreateFile(filename, ...);
    
    // Read entire file
    uint file_size = GetFileSize(hFile, NULL);
    byte* raw_data = malloc(file_size);
    ReadFile(hFile, raw_data, file_size, &bytes_read, NULL);
    
    // Calculate actual height
    // Note: file_size must equal width * height exactly
    uint actual_height = file_size / width;
    
    // Copy to destination surface row by row
    for (int y = 0; y < actual_height; y++) {
        memcpy(dest + y * pitch, raw_data + y * width, width);
    }
}
```

**Key Observation**: The game passes `width` and `height` as parameters, but `height` is often a **maximum/expected** value. The actual height is determined by file size.

### Method 2: Resolution-Dependent Calculation (Horizons/Backgrounds)

**Function**: `FUN_0044c440` (0x0044c440) - Horizon loader

```c
// Lines 25-27 of FUN_0044c440:
if (DAT_00475380 == '\0') {  // Low-res mode flag
    width = 360;  // 0x168
} else {
    width = 720;  // 0x2D0 (high-res)
}

// Height comes from DAT_004b7ec8 (global height constant)
// Total bytes to read = width * height
```

**Global Resolution Flag**:
- `DAT_00475380` - Resolution mode ('\0' = low-res, non-zero = high-res)
- Affects ALL texture loading throughout the game

### Method 3: Image Table Structure (Runtime Cache)

**Structure**: Image Table at `DAT_004859c0`

```c
// Each entry is 0x58 bytes (88 bytes)
struct ImageEntry {
    int status;           // +0x00 - Load status
    void* pixel_data;     // +0x04 - Pointer to pixel buffer
    char filename[32];    // +0x08 - Filename
    int width;            // +0x28 - Cached width
    int height;           // +0x2C - Cached height
    int pitch;            // +0x30 - Row stride
    int format;           // +0x34 - Pixel format
    // ... more fields
};
```

**Table Size**: Dynamic, grows as images are loaded
**Table Location**: `DAT_004859c0` - `DAT_00485ce0`

**Access Pattern** (from FUN_0041e240):
```c
// Search existing entries
for (int i = 0; i < max_entries; i++) {
    if (strcmp(image_table[i].filename, requested_file) == 0) {
        return image_table[i].pixel_data;  // Return cached
    }
}

// Not found - load new
// Dimensions determined by file type:
// - Postcard images: 640x480
// - Street/backgrounds: 640x122 or 320x61 (low-res)
// - Bike sprites: Variable, from file_size / known_width
```

---

## Dimension Constants by Asset Type

### BOB Files (Bike/Object Bitmaps)

**Dashboard BOBs**:
```
Width:  640 (0x280)
Height: 122 (0x7A)
Format: 8-bit indexed
Size:   78,080 bytes

Variants:
- mLoDash.BOB - Metric dashboard (low-res: 320x61)
- kLoDash.BOB - Imperial dashboard (low-res: 320x61)
- mHiDash.BOB - Metric dashboard (high-res: 640x122)
- kHiDash.BOB - Imperial dashboard (high-res: 640x122)
```

**Bike Sprites**:
```
Width:  Variable (passed as parameter)
Height: file_size / width
Format: 8-bit indexed

Common sizes found:
- 64x64   (4,096 bytes)   - Small objects
- 128x128 (16,384 bytes)  - Medium sprites
- 256x128 (32,768 bytes)  - Large sprites
```

### FAM Files (Family/Portrait Textures)

**Character Portraits**:
```
Width:  Calculated from file_size / expected_height
Height: Typically 480 or 240 (low-res)
Format: 8-bit indexed

Location: Data/Families/
Sizes vary by character and animation frame
```

### Background Images

**Horizon/Track Backgrounds**:
```
High-res mode (DAT_00475380 != 0):
- Width:  720 (0x2D0)
- Height: Stored in DAT_004b7ec8
- Format: 8-bit indexed

Low-res mode (DAT_00475380 == '\0'):
- Width:  360 (0x168)
- Height: DAT_004b7ec8 / 2
- Format: 8-bit indexed

Calculation:
width = (low_res_mode ? 360 : 720);
height = global_height_constant;
bytes_to_read = width * height;
```

---

## Technical Implementation Details

### File Loading Sequence

**Step 1: Open File**
```c
// Function: FUN_0044c420
HANDLE hFile = CreateFileA(filename, GENERIC_READ, ...);
```

**Step 2: Get File Size**
```c
// Used to determine height
dword file_size = GetFileSize(hFile, NULL);
```

**Step 3: Calculate Dimensions**
```c
// For BOB files with known width:
int known_width = 640;  // or passed as parameter
int calculated_height = file_size / known_width;

// Verify: file_size % known_width should be 0
if (file_size % known_width != 0) {
    // File is corrupted or wrong width specified
}
```

**Step 4: Allocate Buffer**
```c
// Uses LocalAlloc with 0x40 flag (LMEM_FIXED)
void* buffer = LocalAlloc(0x40, file_size);
```

**Step 5: Read and Process**
```c
ReadFile(hFile, buffer, file_size, &bytes_read, NULL);
// Copy to destination surface with proper pitch
```

### Low-Res Mode Handling

**Global Flag**: `DAT_00475380`
```c
if (DAT_00475380 == '\0') {
    // Low-res mode active
    // All dimensions are halved:
    width = width / 2;
    height = height / 2;
}
```

**Code Location**: Multiple locations, including:
- `FUN_0044c5f0` line 20-23
- `FUN_0044c440` lines 25-27

---

## Why Your Extractions Are Distorted

### Problem 1: Wrong Width Assumption

**Don't assume 640x122 for all BOBs!**

The game uses different widths:
- 640 for dashboard and some UI
- 720 for horizon backgrounds
- Variable for bike sprites (calculated from file_size)

**Solution**: Try multiple widths:
```python
file_size = len(data)
possible_widths = [640, 720, 360, 320, 256, 128, 64]

for width in possible_widths:
    if file_size % width == 0:
        height = file_size // width
        print(f"Possible: {width}x{height}")
```

### Problem 2: Missing Resolution Check

If `DAT_00475380 == '\0'` (low-res), dimensions are HALVED:
- 640 → 320
- 720 → 360
- 122 → 61

**Check**: Look at the file size relative to expected size.

### Problem 3: Row Pitch vs Width

DirectDraw surfaces have **pitch** (stride) that may differ from width:
```c
// Actual memory layout:
// Row 0: width bytes + padding to align (usually to 4 bytes)
// Row 1: width bytes + padding
// etc.

int pitch = ((width + 3) / 4) * 4;  // Align to 4 bytes
```

When extracting, you must account for this padding.

### Problem 4: Vertical Flip

Road Rash uses **bottom-up** bitmap storage (DIB format):
- Row 0 in file = bottom of image
- Last row in file = top of image

**Fix**: Reverse row order when converting.

---

## Key Memory Addresses

```
DAT_00475380      - Resolution mode flag ('\0' = low-res)
DAT_004b7ec8      - Global height constant for backgrounds
DAT_004859c0      - Image table start
DAT_00485ce0      - Image table end
DAT_0049e644      - Calculated width (720 or 360)
DAT_0049e650      - Width / 2 (360 or 180)
DAT_00475418      - Primary surface pointer
DAT_0047541c      - Secondary surface pointer
```

**Loading Functions**:
```
0x0044c5f0  - FUN_0044c5f0  (BOB loader)
0x0044c440  - FUN_0044c440  (Horizon loader)
0x00414ca0  - FUN_00414ca0  (Families loader)
0x0041e240  - FUN_0041e240  (Image table manager)
0x0044c420  - FUN_0044c420  (File open wrapper)
```

---

## Extraction Algorithm

```python
def extract_sprite(filename, guess_width=None):
    with open(filename, 'rb') as f:
        data = f.read()
    
    file_size = len(data)
    
    # Try to determine width
    if guess_width:
        widths = [guess_width]
    else:
        widths = [640, 720, 360, 320, 256, 128, 64]
    
    for width in widths:
        if file_size % width == 0:
            height = file_size // width
            
            # Check if dimensions make sense
            if height > 0 and height < 1000:
                # Try to create image
                img = Image.new('P', (width, height))
                img.putdata(data)
                
                # Apply palette
                palette = load_palette('Data/Palette')
                img.putpalette(palette)
                
                # Flip vertically (bottom-up to top-down)
                img = img.transpose(Image.FLIP_TOP_BOTTOM)
                
                return img
    
    return None
```

---

## Summary

**Answer to your question**: The game defines sprite sizes using a **hybrid approach**:

1. **Hardcoded widths** for known asset types (640 for dashboard, 720 for horizons)
2. **Runtime calculation** of height from `file_size / width`
3. **Global resolution flag** that halves dimensions in low-res mode
4. **Image table** caches loaded images with their dimensions

**There is NO header in FAM/BOB files** - just raw 8-bit pixel data. The game knows the dimensions from:
- File size divided by expected width
- Resolution mode (high/low)
- Asset type (dashboard, horizon, bike, etc.)

*Document generated from static analysis of ROADRASH.EXE loading functions*
