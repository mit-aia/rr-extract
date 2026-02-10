#!/usr/bin/env python3
"""
Prepare texture data for GLSL shaders

Converts extracted LUTs and palette into formats suitable for GPU textures:
- Sprite textures: Raw pixel indices (R8 format)
- LUT textures: Remapping tables (R8 format)
- Palette textures: RGB colors (RGB8 format)
- Atlas: Combined LUT+Palette for efficient rendering

Usage:
    python prepare_shader_textures.py [output_dir]

Output:
    - bike_atlas.png: Combined LUT+Palette atlas (16×256)
    - bike_atlas.bin: Raw binary data
    - palette.png: 256×1 RGB palette
    - lut_bike_N.png: Individual LUT textures for each bike
"""

import json
import struct
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    print("Error: Pillow required. Install with: pip install Pillow")
    sys.exit(1)


def load_palette(raw_path):
    """Load PALETTE.RAW and return as list of (r, g, b) tuples."""
    with open(raw_path, 'rb') as f:
        data = f.read(1024)
    
    palette = []
    for i in range(256):
        r = data[i * 4]
        g = data[i * 4 + 1]
        b = data[i * 4 + 2]
        palette.append((r, g, b))
    
    return palette


def load_luts(json_path):
    """Load LUTs from JSON and return as list of 15 arrays (256 bytes each)."""
    with open(json_path, 'r') as f:
        data = json.load(f)
    
    return data['luts']  # List of 15 lists, each with 256 values


def create_palette_texture(palette):
    """Create a 256×1 RGB image from palette."""
    img = Image.new('RGB', (256, 1))
    pixels = []
    for r, g, b in palette:
        pixels.append((r, g, b))
    img.putdata(pixels)
    return img


def create_lut_texture(lut):
    """Create a 256×1 grayscale image from single LUT."""
    img = Image.new('L', (256, 1))
    img.putdata(lut)
    return img


def create_combined_atlas(luts, palette):
    """
    Create combined atlas:
    - 16 rows × 256 columns
    - Rows 0-14: LUT tables for bikes 0-14
    - Row 15: Palette (mapped to grayscale for packing)
    
    Actually, we can't fit RGB palette in one channel.
    Better approach: Create RGB atlas where:
    - Red channel: LUT values (for all 15 bikes)
    - Green channel: Replicated LUT
    - Blue channel: Replicated LUT
    - Row 15: Palette RGB (use all channels)
    """
    # Create 16×256 RGB atlas
    img = Image.new('RGB', (256, 16))
    pixels = []
    
    # Add LUT data for bikes 0-14
    for bike_id in range(15):
        lut = luts[bike_id]
        for lut_value in lut:
            # Store LUT value in all channels for consistency
            pixels.append((lut_value, lut_value, lut_value))
    
    # Add palette data in row 15
    for r, g, b in palette:
        pixels.append((r, g, b))
    
    img.putdata(pixels)
    return img


def create_shader_atlas_r8(luts, palette):
    """
    Create atlas optimized for shaders:
    - Format: R8 (grayscale)
    - Rows 0-14: LUT tables
    - Row 15: Palette luminance (or separate file for RGB)
    
    Actually, palette needs RGB. Better to create two textures:
    1. LUT atlas (15×256, R8)
    2. Palette (256×1, RGB8)
    """
    # Create 16×256 grayscale atlas
    img = Image.new('L', (256, 16))
    pixels = []
    
    # Add LUT data
    for bike_id in range(15):
        pixels.extend(luts[bike_id])
    
    # Row 15: Convert palette to grayscale (or just leave empty)
    # Actually, let's put palette index as luminance for reference
    for i in range(256):
        pixels.append(i)  # Just the index
    
    img.putdata(pixels)
    return img


def pack_atlas_for_shader(luts, palette):
    """
    Create properly packed atlas for shader use:
    - Format: 256×16 RGB
    - First 15 rows: LUT values stored in R channel (G and B = 0)
    - Last row: Palette RGB
    
    This allows single-texture sampling with good cache locality.
    """
    img = Image.new('RGB', (256, 16))
    pixels = []
    
    # Rows 0-14: LUT tables (store in red channel)
    for bike_id in range(15):
        lut = luts[bike_id]
        for lut_value in lut:
            pixels.append((lut_value, 0, 0))
    
    # Row 15: Palette colors
    for r, g, b in palette:
        pixels.append((r, g, b))
    
    img.putdata(pixels)
    return img


def save_binary_atlas(luts, palette, output_path):
    """Save atlas as raw binary for direct GPU upload."""
    with open(output_path, 'wb') as f:
        # Write LUTs (15 × 256 bytes)
        for bike_id in range(15):
            f.write(bytes(luts[bike_id]))
        
        # Write palette (256 × 3 bytes RGB)
        for r, g, b in palette:
            f.write(bytes([r, g, b]))


def create_spritesheet_from_frames(frame_dir):
    """
    Create a spritesheet from extracted frame files.
    This is a placeholder - you'd need actual frame data.
    """
    pass


def main():
    # Setup paths
    if len(sys.argv) > 1:
        output_dir = Path(sys.argv[1])
    else:
        output_dir = Path(__file__).parent.parent / 'shader_textures'
    
    output_dir.mkdir(exist_ok=True)
    
    extract_dir = Path(__file__).parent.parent
    
    # Load data
    print("Loading data...")
    try:
        palette = load_palette(extract_dir / '../game/DATA/PALETTE.RAW')
        luts = load_luts(extract_dir / 'luts.json')
    except FileNotFoundError as e:
        print(f"Error: Could not find {e.filename}")
        print("Make sure you're running from the extract directory")
        sys.exit(1)
    
    # Create and save palette texture
    print("Creating palette texture...")
    palette_img = create_palette_texture(palette)
    palette_img.save(output_dir / 'palette.png')
    
    # Create and save individual LUT textures
    print("Creating LUT textures...")
    for bike_id in range(15):
        lut_img = create_lut_texture(luts[bike_id])
        lut_img.save(output_dir / f'lut_bike_{bike_id}.png')
    
    # Create combined atlas (for advanced shaders)
    print("Creating combined atlas...")
    atlas_img = pack_atlas_for_shader(luts, palette)
    atlas_img.save(output_dir / 'bike_atlas.png')
    
    # Save binary version
    print("Saving binary atlas...")
    save_binary_atlas(luts, palette, output_dir / 'bike_atlas.bin')
    
    # Create info file
    print("Creating info file...")
    with open(output_dir / 'texture_info.txt', 'w') as f:
        f.write("Road Rash Shader Texture Atlas\n")
        f.write("=" * 50 + "\n\n")
        
        f.write("Files:\n")
        f.write("  palette.png        - 256×1 RGB palette\n")
        f.write("  lut_bike_N.png     - Individual LUT for bike N (0-14)\n")
        f.write("  bike_atlas.png     - Combined 256×16 atlas\n")
        f.write("  bike_atlas.bin     - Raw binary data\n\n")
        
        f.write("Atlas Layout (bike_atlas.png):\n")
        f.write("  Size: 256×16 pixels\n")
        f.write("  Format: RGB\n")
        f.write("  Row 0-14: LUT tables for bikes 0-14\n")
        f.write("  Row 15:   Palette RGB colors\n\n")
        
        f.write("Binary Format (bike_atlas.bin):\n")
        f.write("  Offset 0-3839:   15 LUT tables (256 bytes each)\n")
        f.write("  Offset 3840-4607: 256 RGB colors (3 bytes each)\n")
        f.write("  Total size: 4608 bytes\n\n")
        
        f.write("Shader Usage:\n")
        f.write("  1. Upload bike_atlas.bin as texture\n")
        f.write("  2. For pixel index N, bike B:\n")
        f.write("     - Sample row B, column N to get palette index\n")
        f.write("     - Sample row 15, column [palette index] to get RGB\n")
    
    print(f"\nDone! Files saved to: {output_dir.absolute()}")
    print("\nTo use in shader:")
    print("  1. Upload bike_atlas.png as a texture")
    print("  2. Sample with: tex2D(atlas, vec2(spriteIndex/256.0, bikeId/16.0))")
    print("  3. Use result as palette index, sample again from row 15")


if __name__ == '__main__':
    main()
