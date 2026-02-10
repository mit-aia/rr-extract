// Road Rash HIBOB/LOBOB Sprite Renderer with LUT - Atlas Version
// Optimized version using texture atlas for all data
//
// This version packs the LUT and Palette into a 2D texture for better compatibility
// and allows rendering multiple bikes efficiently

#version 330 core

// Input from vertex shader
in vec2 vTexCoord;

// Uniforms
uniform sampler2D uSpriteTexture;      // Sprite pixel data (R8 format)
uniform sampler2D uDataAtlas;          // Combined LUT+Palette texture atlas
uniform int uBikeId;                   // Which bike to render (0-14)
uniform int uTransparentIndex;         // Index to treat as transparent (usually 0)

// Atlas layout:
// Row 0-14: LUT tables (15 rows × 256 columns)
// Row 15:   Palette (256 RGB colors)
#define ATLAS_WIDTH 256.0
#define ATLAS_HEIGHT 16.0
#define PALETTE_ROW 15

// Output
out vec4 fragColor;

void main()
{
    // Sample sprite pixel index
    float rawIndex = texture(uSpriteTexture, vTexCoord).r;
    int spriteIndex = int(rawIndex * 255.0 + 0.5);
    
    // Check for transparency
    if (spriteIndex == uTransparentIndex) {
        fragColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }
    
    // Calculate LUT coordinate in atlas
    // LUT for bike N is in row N, column spriteIndex
    vec2 lutCoord = vec2(
        float(spriteIndex) / ATLAS_WIDTH + 0.5 / ATLAS_WIDTH,  // Center of texel
        float(uBikeId) / ATLAS_HEIGHT + 0.5 / ATLAS_HEIGHT
    );
    
    // Sample LUT to get palette index
    float rawPaletteIndex = texture(uDataAtlas, lutCoord).r;
    int paletteIndex = int(rawPaletteIndex * 255.0 + 0.5);
    
    // Sample palette from last row
    vec2 paletteCoord = vec2(
        float(paletteIndex) / ATLAS_WIDTH + 0.5 / ATLAS_WIDTH,
        float(PALETTE_ROW) / ATLAS_HEIGHT + 0.5 / ATLAS_HEIGHT
    );
    
    vec3 color = texture(uDataAtlas, paletteCoord).rgb;
    
    fragColor = vec4(color, 1.0);
}

// ============================================================================
// Alternative: Single-pass multi-bike rendering
// Renders all 15 bikes in one draw call using instancing
// ============================================================================

#version 330 core

layout(location = 0) in vec2 aPosition;
layout(location = 1) in vec2 aTexCoord;

// Instance data
in int aInstanceID;  // 0-14 for each bike

out vec2 vTexCoord;
flat out int vBikeId;

void main()
{
    // Offset each instance horizontally
    vec2 offset = vec2(float(aInstanceID) * 2.0 / 15.0 - 1.0 + 1.0/15.0, 0.0);
    gl_Position = vec4(aPosition + offset, 0.0, 1.0);
    vTexCoord = aTexCoord;
    vBikeId = aInstanceID;
}

// Fragment shader for multi-bike
#version 330 core

in vec2 vTexCoord;
flat in int vBikeId;

uniform sampler2D uSpriteTexture;
uniform sampler2D uDataAtlas;
uniform int uTransparentIndex;

out vec4 fragColor;

void main()
{
    float rawIndex = texture(uSpriteTexture, vTexCoord).r;
    int spriteIndex = int(rawIndex * 255.0 + 0.5);
    
    if (spriteIndex == uTransparentIndex) {
        fragColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }
    
    // Use instance bike ID
    vec2 lutCoord = vec2(
        float(spriteIndex) / 256.0 + 0.5 / 256.0,
        float(vBikeId) / 16.0 + 0.5 / 16.0
    );
    
    float rawPaletteIndex = texture(uDataAtlas, lutCoord).r;
    int paletteIndex = int(rawPaletteIndex * 255.0 + 0.5);
    
    vec2 paletteCoord = vec2(
        float(paletteIndex) / 256.0 + 0.5 / 256.0,
        15.0 / 16.0 + 0.5 / 16.0
    );
    
    vec3 color = texture(uDataAtlas, paletteCoord).rgb;
    fragColor = vec4(color, 1.0);
}
