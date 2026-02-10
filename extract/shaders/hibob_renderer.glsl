// Road Rash HIBOB/LOBOB Sprite Renderer with LUT
// Implements the correct palette system discovered by neparij
//
// Usage:
// - Upload sprite data as a 2D texture (R8 format, values 0-255)
// - Upload LUT as a 1D texture (15 bikes × 256 entries)
// - Upload palette as a 1D texture (256 RGB colors)
// - Set bikeId uniform (0-14)
// - Render fullscreen quad with this shader

#version 330 core

// Input from vertex shader
in vec2 vTexCoord;

// Uniforms
uniform sampler2D uSpriteTexture;      // Sprite pixel data (R8 format, 0-255)
uniform sampler1D uLUTTexture;         // LUT tables (15 bikes × 256 entries)
uniform sampler1D uPaletteTexture;     // 256 RGB colors from PALETTE.RAW
uniform int uBikeId;                   // Which bike to render (0-14)
uniform int uTransparentIndex;         // Index to treat as transparent (usually 0)
uniform vec2 uSpriteSize;              // Sprite dimensions in pixels

// Output
out vec4 fragColor;

void main()
{
    // Sample sprite pixel index (stored as red channel, 0-255)
    float rawIndex = texture(uSpriteTexture, vTexCoord).r;
    int spriteIndex = int(rawIndex * 255.0 + 0.5); // Convert from [0,1] to [0,255]
    
    // Check for transparency
    if (spriteIndex == uTransparentIndex) {
        fragColor = vec4(0.0, 0.0, 0.0, 0.0); // Fully transparent
        return;
    }
    
    // Calculate LUT texture coordinate
    // LUT layout: 15 bikes × 256 entries = 3840 total entries
    // Each entry is the remapped palette index (0-255)
    float lutCoord = float(uBikeId * 256 + spriteIndex) / 3840.0;
    
    // Sample LUT to get palette index
    float rawPaletteIndex = texture(uLUTTexture, lutCoord).r;
    int paletteIndex = int(rawPaletteIndex * 255.0 + 0.5);
    
    // Sample palette to get RGB color
    // Palette texture has 256 entries, each storing RGB
    float paletteCoord = float(paletteIndex) / 256.0;
    vec3 color = texture(uPaletteTexture, paletteCoord).rgb;
    
    // Output final color with full opacity
    fragColor = vec4(color, 1.0);
}

// ============================================================================
// Vertex Shader (companion)
// ============================================================================

#version 330 core

layout(location = 0) in vec2 aPosition;
layout(location = 1) in vec2 aTexCoord;

out vec2 vTexCoord;

void main()
{
    gl_Position = vec4(aPosition, 0.0, 1.0);
    vTexCoord = aTexCoord;
}

// ============================================================================
// CPU-side Texture Setup (OpenGL example)
// ============================================================================
/*

void setupTextures() {
    // 1. Sprite texture (R8 format)
    // Each pixel is one byte (0-255) representing sprite pixel index
    GLuint spriteTex;
    glGenTextures(1, &spriteTex);
    glBindTexture(GL_TEXTURE_2D, spriteTex);
    glTexImage2D(GL_TEXTURE_2D, 0, GL_R8, width, height, 0, GL_RED, GL_UNSIGNED_BYTE, spriteData);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_2D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    
    // 2. LUT texture (R8 format, 3840 entries)
    // Layout: [Bike0[0-255], Bike1[0-255], ..., Bike14[0-255]]
    GLuint lutTex;
    glGenTextures(1, &lutTex);
    glBindTexture(GL_TEXTURE_1D, lutTex);
    glTexImage1D(GL_TEXTURE_1D, 0, GL_R8, 3840, 0, GL_RED, GL_UNSIGNED_BYTE, lutData);
    glTexParameteri(GL_TEXTURE_1D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_1D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
    
    // 3. Palette texture (RGB8 format, 256 entries)
    // Each entry is RGB from PALETTE.RAW
    GLuint paletteTex;
    glGenTextures(1, &paletteTex);
    glBindTexture(GL_TEXTURE_1D, paletteTex);
    glTexImage1D(GL_TEXTURE_1D, 0, GL_RGB8, 256, 0, GL_RGB, GL_UNSIGNED_BYTE, paletteData);
    glTexParameteri(GL_TEXTURE_1D, GL_TEXTURE_MIN_FILTER, GL_NEAREST);
    glTexParameteri(GL_TEXTURE_1D, GL_TEXTURE_MAG_FILTER, GL_NEAREST);
}

*/
