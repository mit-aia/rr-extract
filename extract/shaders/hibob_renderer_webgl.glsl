// Road Rash HIBOB/LOBOB Sprite Renderer - WebGL Version
// Compatible with WebGL 1.0 and 2.0
//
// This version is designed for browser-based game engines, emulators, or web viewers
// Uses standard GLSL ES syntax compatible with WebGL

// ============================================================================
// Vertex Shader
// ============================================================================

attribute vec2 aPosition;
attribute vec2 aTexCoord;

varying vec2 vTexCoord;

void main() {
    gl_Position = vec4(aPosition, 0.0, 1.0);
    vTexCoord = aTexCoord;
}

// ============================================================================
// Fragment Shader
// ============================================================================

precision mediump float;

varying vec2 vTexCoord;

uniform sampler2D uSpriteTexture;      // Sprite pixel indices (R8)
uniform sampler2D uLUTTexture;       // LUT table for selected bike
uniform sampler2D uPaletteTexture;    // 256 RGB colors
uniform int uTransparentIndex;         // Usually 0

void main() {
    // Sample sprite pixel index
    // In WebGL, textures return [0,1], so we multiply by 255
    float rawIndex = texture2D(uSpriteTexture, vTexCoord).r;
    float spriteIndex = rawIndex * 255.0;
    
    // Check transparency (using small epsilon for floating point comparison)
    if (abs(spriteIndex - float(uTransparentIndex)) < 0.5) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }
    
    // Sample LUT to get palette index
    // LUT is a 1D texture with 256 entries
    float lutCoord = (spriteIndex + 0.5) / 256.0;
    float rawPaletteIndex = texture2D(uLUTTexture, vec2(lutCoord, 0.5)).r;
    float paletteIndex = rawPaletteIndex * 255.0;
    
    // Sample palette to get RGB color
    float paletteCoord = (paletteIndex + 0.5) / 256.0;
    vec3 color = texture2D(uPaletteTexture, vec2(paletteCoord, 0.5)).rgb;
    
    gl_FragColor = vec4(color, 1.0);
}

// ============================================================================
// JavaScript Setup (Three.js or raw WebGL)
// ============================================================================
/*

// Setup function for raw WebGL
function setupRoadRashRenderer(gl) {
    // 1. Create sprite texture
    const spriteTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, spriteTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, width, height, 
                  0, gl.LUMINANCE, gl.UNSIGNED_BYTE, spritePixelData);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    
    // 2. Create LUT texture (256 bytes per bike)
    const lutTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 1,
                  0, gl.LUMINANCE, gl.UNSIGNED_BYTE, lutDataForBike);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    
    // 3. Create palette texture (256 RGB colors)
    const paletteTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, paletteTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 256, 1,
                  0, gl.RGB, gl.UNSIGNED_BYTE, paletteData);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    
    return { spriteTex, lutTex, paletteTex };
}

// To switch bikes, just upload new LUT data:
function setBike(gl, lutTexture, bikeId, allLUTs) {
    gl.bindTexture(gl.TEXTURE_2D, lutTexture);
    // Extract the 256-byte LUT for this bike
    const bikeLUT = allLUTs.slice(bikeId * 256, (bikeId + 1) * 256);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 256, 1,
                  0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bikeLUT);
}

*/

// ============================================================================
// Alternative: Combined Atlas Approach (more efficient for WebGL)
// ============================================================================

// Fragment shader using combined atlas
precision mediump float;

varying vec2 vTexCoord;

uniform sampler2D uSpriteTexture;     // Sprite data
uniform sampler2D uAtlasTexture;      // Combined LUT+Palette atlas
uniform float uBikeId;                 // Bike ID as float (0.0-14.0)
uniform int uTransparentIndex;

void main() {
    float rawIndex = texture2D(uSpriteTexture, vTexCoord).r;
    float spriteIndex = rawIndex * 255.0;
    
    if (abs(spriteIndex - float(uTransparentIndex)) < 0.5) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }
    
    // Atlas layout: 16 rows × 256 columns
    // Rows 0-14: LUT tables
    // Row 15: Palette
    
    // Sample LUT
    vec2 lutCoord = vec2(
        (spriteIndex + 0.5) / 256.0,
        (uBikeId + 0.5) / 16.0
    );
    float rawPaletteIndex = texture2D(uAtlasTexture, lutCoord).r;
    float paletteIndex = rawPaletteIndex * 255.0;
    
    // Sample palette
    vec2 paletteCoord = vec2(
        (paletteIndex + 0.5) / 256.0,
        15.5 / 16.0
    );
    
    vec3 color = texture2D(uAtlasTexture, paletteCoord).rgb;
    gl_FragColor = vec4(color, 1.0);
}

// ============================================================================
// Three.js Integration
// ============================================================================
/*

// Three.js custom shader material
const roadRashShader = {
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
    `
};

const material = new THREE.ShaderMaterial(roadRashShader);
const geometry = new THREE.PlaneGeometry(1, 1);
const mesh = new THREE.Mesh(geometry, material);
scene.add(mesh);

// To animate through all bikes:
function animate() {
    const time = Date.now() * 0.001;
    material.uniforms.uBikeId.value = Math.floor(time * 2) % 15;
    requestAnimationFrame(animate);
    renderer.render(scene, camera);
}

*/
