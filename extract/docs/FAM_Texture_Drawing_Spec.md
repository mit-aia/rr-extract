# Road Rash FAM Texture Drawing Specification

## Overview
This document provides technical details for extracting and drawing FAM (Family/Texture) resources from Road Rash (1995).

## Architecture

### Palette System
**Location**: Loaded from `Data/Palette` file  
**Format**: 256-color RGBA palette  
**Size**: 1024 bytes (0x400)  
**Structure**: 256 entries × 4 bytes per color (BGRA or RGBA)

**Palette Loading Code** (0x00448f90):
```c
// Loads palette into DAT_004b8490
ReadFile(hFile, palette_buffer, 0x400, &bytes_read, 0);

// Creates shadow palette at DAT_004b8030
for (i = 0; i < 0x400; i += 4) {
    shadow_palette[i+0] = palette[i+0] >> 1;  // B / 2
    shadow_palette[i+1] = palette[i+1] >> 1;  // G / 2
    shadow_palette[i+2] = palette[i+2] >> 1;  // R / 2
    shadow_palette[i+3] = palette[i+3];        // A unchanged
}
```

**Palette Usage**:
- Primary palette: 0x004b8490
- Shadow/dimmed palette: 0x004b8030 (used for shadows/night effects)
- Indices 0x00-0xFF map to RGBA values

---

## Image Formats

### FAM Texture Files
**Location**: `Data/Families/` directory  
**Format**: Raw 8-bit indexed bitmap  
**Extension**: `.FAM` (Family textures) or `.BOB` (Bike/Object Bitmap)

### BOB File Format (Reference)
From analysis of FUN_0044c5f0:
```c
// Loading parameters for dashboard BOBs:
width = 640 (0x280)    // Standard screen width
height = 122 (0x7A)    // Dashboard height
format = 8-bit indexed  // One byte per pixel, palette lookup

// Alternative sizes found:
width = 190 (0xBE)     // Alternative loader
height = 64 (0x40)

// Low-res mode halves dimensions:
if (DAT_00475380 == '\0') {
    width = width / 2;   // 320
    height = height / 2; // 61
}
```

---

## Drawing Procedure

### Step 1: Load Palette
```c
// Open Data/Palette
FILE* fp = fopen("Data/Palette", "rb");

// Read 1024 bytes
unsigned char palette[1024];
fread(palette, 1, 1024, fp);
fclose(fp);

// Convert to RGB structure
struct Color {
    uint8_t r, g, b, a;
} colors[256];

for (int i = 0; i < 256; i++) {
    colors[i].r = palette[i*4 + 0];
    colors[i].g = palette[i*4 + 1];
    colors[i].b = palette[i*4 + 2];
    colors[i].a = palette[i*4 + 3];  // Usually 0xFF
}
```

### Step 2: Load FAM Texture
```c
// FAM files contain raw 8-bit pixel data
// Size = width * height bytes

FILE* fp = fopen("Data/Families/texture.fam", "rb");

// Get file size to determine dimensions
fseek(fp, 0, SEEK_END);
size_t file_size = ftell(fp);
fseek(fp, 0, SEEK_SET);

// Common FAM sizes found in game:
// - 640x480 (307200 bytes) - Full screen backgrounds
// - 640x122 (78080 bytes) - Dashboard elements
// - 320x240 (76800 bytes) - Low-res textures
// - Various sprite sizes for bikes/objects

// Read raw pixel data
unsigned char* pixels = malloc(file_size);
fread(pixels, 1, file_size, fp);
fclose(fp);
```

### Step 3: Convert to RGB
```c
// Determine dimensions based on file size
// Try common sizes:
int width, height;

if (file_size == 640 * 122) {
    width = 640; height = 122;  // Dashboard
} else if (file_size == 640 * 480) {
    width = 640; height = 480;  // Full screen
} else if (file_size == 320 * 240) {
    width = 320; height = 240;  // Low-res
} else {
    // Calculate aspect ratio or try square root
    // FAM files may have embedded headers
}

// Convert indexed to RGB
unsigned char* rgb_output = malloc(width * height * 3);

for (int y = 0; y < height; y++) {
    for (int x = 0; x < width; x++) {
        int pixel_index = pixels[y * width + x];
        int rgb_index = (y * width + x) * 3;
        
        rgb_output[rgb_index + 0] = colors[pixel_index].r;
        rgb_output[rgb_index + 1] = colors[pixel_index].g;
        rgb_output[rgb_index + 2] = colors[pixel_index].b;
    }
}
```

### Step 4: Handle Orientation
**Important**: Road Rash uses **bottom-up** row order (DIB standard)
```c
// Reverse row order for proper display
for (int y = 0; y < height / 2; y++) {
    int top = y * width * 3;
    int bottom = (height - 1 - y) * width * 3;
    
    for (int x = 0; x < width * 3; x++) {
        unsigned char temp = rgb_output[top + x];
        rgb_output[top + x] = rgb_output[bottom + x];
        rgb_output[bottom + x] = temp;
    }
}
```

---

## DirectDraw Implementation

### Surface Creation
```c
// From game code using DirectDraw 1.0
LPDIRECTDRAW lpDD;
LPDIRECTDRAWSURFACE lpSurface;
DDSURFACEDESC ddsd;

ZeroMemory(&ddsd, sizeof(ddsd));
ddsd.dwSize = sizeof(ddsd);
ddsd.dwFlags = DDSD_WIDTH | DDSD_HEIGHT | DDSD_PIXELFORMAT;
ddsd.dwWidth = width;
ddsd.dwHeight = height;
ddsd.ddpfPixelFormat.dwSize = sizeof(ddsd.ddpfPixelFormat);
ddsd.ddpfPixelFormat.dwFlags = DDPF_RGB;
ddsd.ddpfPixelFormat.dwRGBBitCount = 8;  // 8-bit indexed

lpDD->CreateSurface(&ddsd, &lpSurface, NULL);
```

### Drawing to Surface
```c
// Lock surface for writing
DDSURFACEDESC ddSurfaceDesc;
ZeroMemory(&ddSurfaceDesc, sizeof(ddSurfaceDesc));
ddSurfaceDesc.dwSize = sizeof(ddSurfaceDesc);

lpSurface->Lock(NULL, &ddSurfaceDesc, DDLOCK_WAIT, NULL);

// Copy pixels
unsigned char* dest = (unsigned char*)ddSurfaceDesc.lpSurface;
int pitch = ddSurfaceDesc.lPitch;

for (int y = 0; y < height; y++) {
    memcpy(dest + y * pitch, 
           pixels + y * width, 
           width);
}

lpSurface->Unlock(NULL);
```

### Setting Palette
```c
// Create DirectDraw palette
LPDIRECTDRAWPALETTE lpPalette;
PALETTEENTRY paletteEntries[256];

for (int i = 0; i < 256; i++) {
    paletteEntries[i].peRed = colors[i].r;
    paletteEntries[i].peGreen = colors[i].g;
    paletteEntries[i].peBlue = colors[i].b;
    paletteEntries[i].peFlags = 0;
}

lpDD->CreatePalette(DDPCAPS_8BIT | DDPCAPS_ALLOW256,
                    paletteEntries, 
                    &lpPalette, 
                    NULL);

lpSurface->SetPalette(lpPalette);
```

---

## File Locations

### Texture Directories
```
Data/Families/          - Family/portrait textures
Data/Bikers/           - Bike sprites (Lo/Hi res variants)
Data/Courses/          - Track textures
Images/                - Menu/UI images
Images/Horizons/       - Background layers
Images/Horizons/L      - Low-res backgrounds
Images/Bikes/          - Bike showcase images
Showroom/Super/        - Super bike showroom
Showroom/Sport/        - Sport bike showroom
Showroom/Rat/          - Rat bike showroom
Chars/                 - Character portraits
Street/                - Street/track backgrounds
Postcard/              - Postcard images
```

### Known File Types
- `.FAM` - Family textures (indexed 8-bit)
- `.BOB` - Bike/Object Bitmap (indexed 8-bit)
- `.BMP` - Standard Windows bitmap
- `.JPEG`/`.JPG` - JPEG compressed images
- `.PAL` - Palette file (1024 bytes RGBA)

---

## Troubleshooting Distorted Images

### Common Issues

**1. Wrong Dimensions**
```
Solution: Try different width/height combinations
- 640x480 (4:3 aspect)
- 640x122 (dashboard)
- 320x240 (low-res)
- Calculate: width = file_size / guessed_height
```

**2. Missing Palette**
```
Symptom: Image appears with wrong colors or grayscale
Solution: Load Data/Palette and apply to indexed data
Check: First 4 bytes should be reasonable RGB values
```

**3. Row Pitch Alignment**
```
Symptom: Image appears skewed or slanted
Solution: Account for pitch/stride padding
Use: actual_pitch = ((width + 3) / 4) * 4
```

**4. Vertical Flip**
```
Symptom: Image appears upside down
Solution: Reverse row order during conversion
Road Rash uses bottom-up DIB format
```

**5. Wrong Color Order**
```
Symptom: Colors appear swapped (red/blue)
Solution: Try BGR instead of RGB in palette
Palette format: BGRA (little-endian)
```

---

## Example Extraction Code

```c
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>

int extract_fam(const char* input_file, const char* output_file, 
                int width, int height) {
    // Load palette
    FILE* pal = fopen("Data/Palette", "rb");
    if (!pal) return -1;
    
    uint8_t palette[1024];
    fread(palette, 1, 1024, pal);
    fclose(pal);
    
    // Load FAM
    FILE* fam = fopen(input_file, "rb");
    if (!fam) return -1;
    
    fseek(fam, 0, SEEK_END);
    size_t size = ftell(fam);
    fseek(fam, 0, SEEK_SET);
    
    // Auto-detect dimensions
    if (width == 0 || height == 0) {
        if (size == 640*122) { width = 640; height = 122; }
        else if (size == 640*480) { width = 640; height = 480; }
        else if (size == 320*240) { width = 320; height = 240; }
        else {
            // Try square
            int dim = (int)sqrt(size);
            width = dim;
            height = dim;
        }
    }
    
    // Read pixels
    uint8_t* indexed = malloc(size);
    fread(indexed, 1, size, fam);
    fclose(fam);
    
    // Convert to BMP
    FILE* out = fopen(output_file, "wb");
    if (!out) { free(indexed); return -1; }
    
    // BMP header (simplified)
    int row_size = ((width * 3 + 3) / 4) * 4;
    int image_size = row_size * height;
    int file_size = 54 + image_size;
    
    // Write headers...
    // Convert rows (bottom-up)
    for (int y = height - 1; y >= 0; y--) {
        for (int x = 0; x < width; x++) {
            uint8_t idx = indexed[y * width + x];
            uint8_t b = palette[idx * 4 + 0];
            uint8_t g = palette[idx * 4 + 1];
            uint8_t r = palette[idx * 4 + 2];
            fwrite(&b, 1, 1, out);
            fwrite(&g, 1, 1, out);
            fwrite(&r, 1, 1, out);
        }
        // Row padding
        for (int p = 0; p < row_size - width * 3; p++) {
            uint8_t zero = 0;
            fwrite(&zero, 1, 1, out);
        }
    }
    
    fclose(out);
    free(indexed);
    return 0;
}
```

---

## Key Addresses

**Reverse Engineering References**:
```
0x0044c5f0 - Image loading function (FUN_0044c5f0)
0x0044c730 - Palette loader (FUN_0044c730)
0x00448f90 - Graphics initialization
0x00416310 - Dashboard image loader
0x00467b10 - BOB file references (mLoDash.BOB, kLoDash.BOB, etc.)
0x00475524 - "Palette" string reference
0x00475534 - "Families" directory reference

Memory Locations:
0x004b8490 - Primary palette storage
0x004b8030 - Shadow palette (dimmed colors)
```

---

## Summary

To properly draw FAM textures:

1. **Load Palette** from `Data/Palette` (1024 bytes RGBA)
2. **Load FAM** file (raw 8-bit indexed)
3. **Determine Dimensions** from file size or headers
4. **Map Indices** to RGB using palette
5. **Flip Vertically** (bottom-up to top-down)
6. **Output** as BMP/PNG with proper pitch

The distortion you're seeing is likely due to:
- Missing palette application
- Wrong dimensions (try 640×122 for dashboard)
- Vertical flip needed
- Wrong color order (try BGR)

*Document generated from static analysis of ROADRASH.EXE*
