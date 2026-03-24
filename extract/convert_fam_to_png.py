#!/usr/bin/env python3
"""
Convert decompressed FAM files to PNG images
"""

import os
import sys
from pathlib import Path

try:
    from PIL import Image
except ImportError:
    print("Installing Pillow...")
    os.system("pip install Pillow")
    from PIL import Image

def convert_to_png(input_file, output_file, width=320, height=256):
    """Convert raw 8-bit data to PNG"""
    with open(input_file, 'rb') as f:
        data = f.read()
    
    # Try different dimensions
    dims = [
        (320, 256),
        (256, 320),
        (512, 160),
        (160, 512),
        (400, 256),
        (256, 400),
        (320, 320),
        (256, 256),
    ]
    
    for width, height in dims:
        needed = width * height
        if len(data) >= needed:
            # Create grayscale image first to see structure
            img = Image.frombytes('L', (width, height), data[:needed])
            out_path = output_file.replace('.png', f'_{width}x{height}.png')
            img.save(out_path)
            print(f"  Saved: {out_path} ({width}x{height})")

def main():
    input_dir = "output/fam_decompressed"
    output_dir = "output/fam_images"
    
    os.makedirs(output_dir, exist_ok=True)
    
    # Get all .bin files
    files = sorted([f for f in os.listdir(input_dir) if f.endswith('.bin')])
    
    print(f"Converting {len(files)} files...\n")
    
    for filename in files[:20]:  # First 20 only
        input_path = os.path.join(input_dir, filename)
        output_path = os.path.join(output_dir, filename.replace('.bin', '.png'))
        
        print(f"Converting {filename}...")
        try:
            convert_to_png(input_path, output_path)
        except Exception as e:
            print(f"  Error: {e}")
    
    print(f"\nDone! Images saved to: {output_dir}/")

if __name__ == "__main__":
    main()
