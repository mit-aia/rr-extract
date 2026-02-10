# Road Rash GLSL Shaders

This directory contains GLSL shaders for rendering HIBOB/LOBOB sprites with the correct LUT-based palette system discovered by neparij.

## Quick Start

1. **Choose your shader version:**
   - `hibob_renderer.glsl` - Standard OpenGL 3.3+ (separate textures)
   - `hibob_renderer_atlas.glsl` - Atlas version (single texture, better performance)
   - `hibob_renderer_webgl.glsl` - WebGL version (browser compatible)

2. **Prepare texture data:**
   ```bash
   python ../tools/prepare_shader_textures.py
   ```

3. **Upload to GPU and render!**

## Shader Versions

### 1. hibob_renderer.glsl (Standard)
**Best for:** Desktop OpenGL 3.3+ applications

**Textures Required:**
- `uSpriteTexture` (R8): Sprite pixel indices
- `uLUTTexture` (R8): LUT table for current bike (256 bytes)
- `uPaletteTexture` (RGB8): 256 RGB colors

**Pros:**
- Clear separation of concerns
- Easy to switch bikes (just upload new LUT)
- Good for debugging

**Cons:**
- 3 texture binds per draw call
- More uniform updates when switching bikes

### 2. hibob_renderer_atlas.glsl (Atlas)
**Best for:** Performance-critical applications

**Textures Required:**
- `uSpriteTexture` (R8): Sprite pixel indices
- `uDataAtlas` (RGB8): Combined LUT+Palette atlas (256×16)

**Atlas Layout:**
```
256 columns × 16 rows
Rows 0-14: LUT tables for bikes 0-14 (red channel only)
Row 15:    Palette RGB colors
```

**Pros:**
- Single texture bind
- Better GPU cache locality
- Fewer uniform updates
- Can render multiple bikes with instancing

**Cons:**
- Slightly more complex shader
- Wasted green/blue channels in LUT rows

### 3. hibob_renderer_webgl.glsl (WebGL)
**Best for:** Browser-based games, Three.js, web emulators

**Compatible with:** WebGL 1.0 and 2.0

**Includes:**
- Raw WebGL setup code
- Three.js integration example
- JavaScript texture preparation

## How It Works

The shaders implement neparij's discovery:

```
┌─────────────┐    ┌─────────────┐    ┌─────────────┐    ┌─────────────┐
│ HIBOB.DAT   │───▶│ Sprite      │───▶│ LUT         │───▶│ PALETTE.RAW │
│ Pixel Data  │    │ Index       │    │ Remapping   │    │ RGB Colors  │
└─────────────┘    └─────────────┘    └─────────────┘    └─────────────┘
```

**Traditional (WRONG) approach:**
- Modify palette at runtime (hue-shifting)
- Works for many games, but NOT Road Rash

**Road Rash approach (CORRECT):**
- Keep palette static
- Remap sprite indices via LUT
- Different bikes = different LUTs

## Texture Preparation

### Using the Python Tool

```bash
cd extract/tools
python prepare_shader_textures.py [output_dir]
```

**Generated files:**
- `palette.png` - 256×1 RGB palette
- `lut_bike_0.png` through `lut_bike_14.png` - Individual LUTs
- `bike_atlas.png` - Combined atlas (256×16)
- `bike_atlas.bin` - Raw binary data
- `texture_info.txt` - Documentation

### Manual Preparation

**Palette Texture:**
```python
# 256×1 RGB texture
# Each pixel: (R, G, B) from PALETTE.RAW
# Row 0: Color 0, Row 1: Color 1, ..., Row 255: Color 255
```

**LUT Texture:**
```python
# 256×1 R8 texture
# Each pixel: Palette index (0-255)
# Default Bike 0: [0x00, 0x01, 0x50, 0x10, ...] (256 bytes)
```

**Combined Atlas:**
```python
# 256×16 RGB texture
# Rows 0-14: LUT tables (LUT value in R channel)
# Row 15: Palette colors (R, G, B)
```

## OpenGL Setup Example

```cpp
// 1. Load data
std::vector<uint8_t> luts = loadLuts("luts.json");  // 3840 bytes
std::vector<uint8_t> palette = loadPalette("PALETTE.RAW");  // 1024 bytes

// 2. Create textures
GLuint spriteTex = createTexture2D(spriteData, GL_R8, width, height);
GLuint lutTex = createTexture1D(luts.data() + bikeId * 256, GL_R8, 256);
GLuint paletteTex = createTexture1D(palette.data(), GL_RGB8, 256);

// 3. Render
shader.use();
shader.setUniform("uSpriteTexture", 0);
shader.setUniform("uLUTTexture", 1);
shader.setUniform("uPaletteTexture", 2);
shader.setUniform("uBikeId", bikeId);
shader.setUniform("uTransparentIndex", 0);

// Bind textures
glActiveTexture(GL_TEXTURE0);
glBindTexture(GL_TEXTURE_2D, spriteTex);
glActiveTexture(GL_TEXTURE1);
glBindTexture(GL_TEXTURE_1D, lutTex);
glActiveTexture(GL_TEXTURE2);
glBindTexture(GL_TEXTURE_1D, paletteTex);

// Draw
fullscreenQuad.draw();

// To switch bikes, just update LUT texture
glTexSubImage1D(GL_TEXTURE_1D, 0, 0, 256, GL_RED, GL_UNSIGNED_BYTE, 
                 luts.data() + newBikeId * 256);
```

## WebGL/Three.js Example

```javascript
// Create shader material
const material = new THREE.ShaderMaterial({
    uniforms: {
        uSpriteTexture: { value: spriteTexture },
        uAtlasTexture: { value: atlasTexture },
        uBikeId: { value: 0.0 },
        uTransparentIndex: { value: 0 }
    },
    vertexShader: `
        varying vec2 vUv;
        void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
    `,
    fragmentShader: `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D uSpriteTexture;
        uniform sampler2D uAtlasTexture;
        uniform float uBikeId;
        uniform int uTransparentIndex;
        
        void main() {
            float rawIndex = texture2D(uSpriteTexture, vUv).r;
            float spriteIndex = rawIndex * 255.0;
            
            if (abs(spriteIndex - float(uTransparentIndex)) < 0.5) {
                discard;
            }
            
            vec2 lutCoord = vec2(
                (spriteIndex + 0.5) / 256.0,
                (uBikeId + 0.5) / 16.0
            );
            float rawPaletteIndex = texture2D(uAtlasTexture, lutCoord).r;
            float paletteIndex = rawPaletteIndex * 255.0;
            
            vec2 paletteCoord = vec2(
                (paletteIndex + 0.5) / 256.0,
                15.5 / 16.0
            );
            
            vec3 color = texture2D(uAtlasTexture, paletteCoord).rgb;
            gl_FragColor = vec4(color, 1.0);
        }
    `,
    transparent: true
});

// Animate through bikes
function animate() {
    const time = Date.now() * 0.001;
    material.uniforms.uBikeId.value = Math.floor(time * 2) % 15;
    renderer.render(scene, camera);
    requestAnimationFrame(animate);
}
```

## Performance Tips

1. **Use the atlas version** - Fewer texture binds = better performance
2. **Batch sprite rendering** - Draw multiple sprites with same bike ID together
3. **Pre-upload all LUTs** - Use texture array or atlas to avoid uploads
4. **Use nearest filtering** - LUT indices must be exact, no interpolation
5. **Cache uniform locations** - Avoid string lookups per frame

## Troubleshooting

### Colors look wrong (purple instead of expected colors)
**Cause:** LUT not being applied  
**Fix:** Make sure you're sampling the LUT texture and using its output as palette index

### Black squares instead of transparent pixels
**Cause:** Transparency check not working  
**Fix:** Ensure `uTransparentIndex` is set to 0 (or whatever index 0 maps to)

### Performance issues
**Cause:** Too many texture binds  
**Fix:** Use the atlas version to reduce to single texture

### Artifacts at edges
**Cause:** Texture filtering or wrapping  
**Fix:** Use `GL_NEAREST` filtering and `GL_CLAMP_TO_EDGE` wrapping

## References

- **neparij's discovery:** SourceForge DxWnd forum, Dec 18, 2025
  - Thread: "Road Rash texture dump"
  - URL: https://sourceforge.net/p/dxwnd/discussion/general/thread/e080095150/
- **LUT extraction:** `extract/luts.json`
- **Palette data:** `game/DATA/PALETTE.RAW`
- **Implementation:** `extract/src/converter/dat-to-spritesheet.ts`

## License

These shaders are provided as-is for the Road Rash reverse engineering project. They implement the actual rendering technique used by the original game.
