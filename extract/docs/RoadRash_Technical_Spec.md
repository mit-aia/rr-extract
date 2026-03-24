# Road Rash (1995) - Technical Architecture Specification

## Binary Metadata
```
File: ROADRASH.EXE
Size: 868,296 bytes (0x0D3FC8)
Architecture: x86 LE 32-bit
Platform: Windows 95
Compiler: Microsoft Visual C++ Runtime
Functions: 1,588
Symbols: 10,517
Imports: 265 external symbols
```

## Core Systems

### 1. PHYSICS ENGINE
**Core Function**: `FUN_004060b0` (1,793 bytes, __fastcall)

**Math Model**:
- Fixed-point: 8-bit fractional (÷256 precision)
- Arithmetic: `v = (base * throttle) >> 8`
- Speed smoothing: `v_new = v_old + ((delta + (delta >> 0x1f & 7)) >> 3)`

**Object Structure Offsets**:
```c
[0x06] int base_speed;        // Max velocity constant
[0x07] int track_position;    // Longitudinal position
[0x0c2] int distance;        // Accumulated race distance
[0x0c3] int lateral_pos;     // Cross-track position
[0x0c4] int altitude;        // Vertical elevation
[0x0c5] byte throttle;       // Input: 0-255
[0xc6] int physics_timer;     // Update tick counter
[0xbf] ptr bike_spec;         // Bike data pointer
```

**Gear Ratios**:
- Full: `(throttle * base) >> 8`
- 3/4: `((throttle * 3) >> 2) * base >> 8`
- 1/2: `((throttle >> 1) * base) >> 8`

**Speed Threshold**: 0x500 (1,280 units) - triggers adjustment routine

---

### 2. GRAPHICS SUBSYSTEM

**API Stack**:
- Primary: DirectDraw 1.0 (`DDRAW.dll`)
- Fallback: GDI32 (menus/dialogs)
- Video: AVI playback (`avivideo` handler)

**Resolution Constants**:
```
0x280 (640)  - Width
0x1E0 (480)  - Height
0x190 (400)  - Mode variant
```

**Asset Paths**:
```
Data/           - Game data
Images/         - Textures
Images/Bikes/   - Bike sprites
Images/Horizons/L - Background layers
```

**Image Pipeline**:
- Decoder: Embedded JPEG library (libjpeg)
- Formats: JPEG, BMP
- Memory: XMS/EMS for large assets
- Compression: PKWARE 1.11

---

### 3. AUDIO SUBSYSTEM

**API Stack**:
- Digital: DirectSound (`DSOUND.dll`)
- Music: Windows Multimedia (`WINMM.dll`)
- MIDI: Hardware MIDI streaming

**Stream Types**:
```
Audio/Music/    - Background tracks
Audio/Effects/  - SFX samples (.WAV)
```

**MIDI Functions**:
```c
midiStreamOpen()
midiStreamOut()
midiStreamRestart()
midiStreamPause()
midiStreamClose()
midiOutSetVolume()
midiOutPrepareHeader()
midiOutUnprepareHeader()
midiOutReset()
```

**Mixer Controls**: Volume + Pan positioning

---

### 4. INPUT SYSTEM

**Device Support**:
- Keyboard: `GetKeyboardState()`, `GetKeyboardLayoutNameA()`
- Joystick: Windows Multimedia API
- Registry: `SOFTWARE\Electronic Arts\RoadRash 95`

**Input Processing**: Windows message loop (WndProc)

---

### 5. ASSET MANAGEMENT

**Compression Engine**:
```
Library: PKWARE Data Compression v1.11
Algorithm: DEFLATE (PKZIP compatible)
Patent: 5,051,745
Platform: Win32
```

**Memory Model**:
- Conventional: HeapAlloc/HeapFree
- Extended: XMS/EMS for DOS compatibility
- Mapping: CreateFileMappingA for assets

**Asset Catalog**:
```
Data/Bikers/    - Rider data (Lo/Hi res variants)
Data/Courses/   - Track definitions
Data/Cars/      - Traffic vehicles
Showroom/       - Bike showcase models
```

---

### 6. COLLISION/COMBAT SYSTEM

**Damage Levels**:
```
CRASHLIT - Minor collision
CRASHMED - Medium impact
CRASHHAR - Severe crash
```

**Opponent System**:
- Array: `OpponentList`
- Count: 15 AI riders per race
- State tracking: Individual physics objects

---

### 7. AI SYSTEM

**Components**:
- Path following along spline
- Speed adaptation
- Combat decision trees
- Difficulty scaling

**AI Bike Classes**:
```
Super:  Kamikaze, Corsair, Stiletto, Diablo, Banzai
Sport:  Perro, DMG, Stiletto, Kamikaze, Diablo
Rat:    Corsair, Perro, Killer, Kamikaze, Banzai
```

---

### 8. NETWORKING/MULTIPLAYER

**Protocols**:
- IPX: "IPX Hosts" LAN gaming
- Modem: TAPI (`TapiComm`)
- Serial: Direct COM port

**TAPI Functions**:
```c
lineTranslateDialog()
lineGetDevCaps()
lineGetAddressStatus()
lineGetCallStatus()
lineSetDevConfig()
lineClose()
```

**Error Handling**: "The IP/X address you specified is invalid"

---

### 9. GAME STATE MANAGEMENT

**Progression System**:
```
Results/Level%d     - Level definitions
Results/Win%d       - Win screens
Results/Lose%d      - Loss screens
FinalWin            - Campaign completion
```

**Track System**: "Track" identifier

**Scoring**: Distance-based with position tracking

---

### 10. UI/RENDERING LAYER

**Windows Integration**:
```c
CreateWindowExA()
ShowWindow()
UpdateWindow()
DialogBoxParamA()
SetWindowTextA()
PostQuitMessage()
```

**Resources**: Embedded dialog templates (5+ dialogs)

**Localization**: Multi-language support (EN, FR, DE, IT, ES)

---

### 11. REGISTRY & CONFIGURATION

**Registry Path**: `SOFTWARE\Electronic Arts\RoadRash 95`

**APIs**:
```c
RegOpenKeyExA()
RegQueryValueExA()
RegSetValueExA()
RegCreateKeyExA()
RegDeleteKeyA()
RegEnumKeyExA()
RegCloseKey()
```

**Save System**: Command-line `[savefile]` parameter

---

## Memory Layout

**Common Constants**:
```
0x100 (256)      - Array sizes
0x400 (1024)     - Buffer sizes
0x1000 (4096)    - Page size
0xFFFF (65535)   - Mask values
0x8000 (32768)   - Sign bit
```

**Data References**:
```
0x004642bc       - BikeSpec string
0x0047ea7c       - Global bike data
0x004642d8       - Player state base
0x004c4fb0       - Track data array
0x004c5b00       - Input flags
```

---

## Import Table Summary

**Key DLLs**:
```
DDRAW.dll        - DirectDrawCreate
DSOUND.dll       - DirectSoundCreate
WINMM.dll        - MIDI + Wave
GDI32.dll        - Text/2D rendering
USER32.dll       - Window/input
KERNEL32.dll     - Memory/files
ADVAPI32.dll     - Registry
COMCTL32.dll     - Common controls
COMDLG32.dll     - File dialogs
```

---

*Technical data extracted from ROADRASH.EXE via static analysis*
*Architecture: Arcade racer with fixed-point physics, DirectX multimedia, PKWARE compression*
