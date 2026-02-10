# Road Rash (1996 PC) - CAR File Format

## Overview

CAR files contain **traffic/vehicle spawn data** for each track in Road Rash. Each track has its own CAR file that defines what vehicles appear, when they spawn, and their behavior patterns.

**Key Discovery:** The "Road Rash Car Hack" (documented on the Road Rash Fandom wiki) reveals that these files can be emptied to remove traffic from tracks.

## File Locations

```
game/DATA/CARS/
├── CANYN.CAR   - Canyon track traffic
├── CITY.CAR    - City track traffic
├── HIWAY.CAR   - Highway track traffic
├── MEDLY.CAR   - Medley track traffic
└── NAPA.CAR    - Napa track traffic
```

**File Sizes:**
- CANYN.CAR: 101,212 bytes
- CITY.CAR: 104,816 bytes
- HIWAY.CAR: 107,680 bytes
- MEDLY.CAR: 104,936 bytes
- NAPA.CAR: 107,604 bytes

## Format Specification

### Header Structure

```
Offset  Size  Type    Description
─────────────────────────────────────────
0x0000  4     char[4] Magic number: "CRSR"
0x0004  4     uint32  Version: 48 (0x30)
0x0008  4     uint32  Count/Unknown: 2
0x000C  ...           Chunk data begins
```

### Chunk-Based Format

CAR files use a **chunk-based format** similar to RSC files, with 4-byte ASCII tags:

| Chunk Tag | Description | Notes |
|-----------|---------------|-------|
| **LBTR** | Track/Level Data | Appears multiple times |
| **MINA** | Minivan/Vehicle Data | Multiple entries (12+ per file) |
| **SNAC** | Car/Vehicle Data | 6 entries per file |
| **NARR** | Narrative/Spawn Data | Contains spawn parameters |
| **DFRR** | Unknown | Possibly "Driver" or "Draft" data |

### Chunk Structure

```
┌─────────────────────────────────────┐
│ Chunk Tag (4 bytes)                  │  "MINA", "SNAC", etc.
├─────────────────────────────────────┤
│ Entry Count (4 bytes)              │  Number of entries in chunk
├─────────────────────────────────────┤
│ Data Offset (4 bytes)              │  Offset to chunk data
├─────────────────────────────────────┤
│ Size/Unknown (4 bytes)             │  Size field or flags
├─────────────────────────────────────┤
│ ... Padding/Flags (8 bytes)        │  Usually zeros
└─────────────────────────────────────┘
```

### Vehicle Data Structure

Based on chunk analysis, each vehicle entry likely contains:
- **Vehicle type/model** (minivan, sedan, sports car, etc.)
- **Spawn positions** (where on the track they appear)
- **Spawn timing** (when they appear relative to race progress)
- **Speed parameters** (how fast they move)
- **Lane data** (which lane they occupy)

## Analysis

### CITY.CAR Chunk Layout

```
Offset    Tag     Entries   Description
──────────────────────────────────────────
0x000C    LBTR    0x38      Track header/data
0x0038    LBTR    0x48      Additional track data
0x0048    MINA    0x0c2c    Minivan entries (12 vehicles)
0x0268    MINA    0x3f20    More minivans
0x0688    MINA    0x2720    More minivans
...       MINA    ...       Continues...
0x1c80    SNAC    0x0850    Car entries (6 vehicles)
0x24d0    SNAC    0x0af0    More cars
...       SNAC    ...       Continues...
0x2a90    NARR    0x199c    Spawn data/narrative
0x4430    DFRR    0x21a0    Driver data?
```

### Pattern Analysis

The file structure suggests:
1. **Multiple vehicle types** per track (MINA=minivans, SNAC=cars)
2. **Different spawn patterns** for each vehicle type
3. **Track-specific variations** (city has more vehicles than canyon)
4. **Behavior parameters** (speed, lane, timing)

## Purpose in Game

### Traffic System

CAR files control the **AI traffic** that appears during races:
- **Civilian vehicles** (minivans, sedans) that impede the player
- **Oncoming traffic** in opposite lanes
- **Spawn timing** relative to race progress
- **Difficulty scaling** (more/faster traffic on harder difficulties)

### The "Car Hack"

The Road Rash community discovered:
1. Open CAR files in a text editor
2. Delete all contents (save empty file)
3. Game loads track with **no traffic**

This works because:
- The game expects CAR files to exist
- Empty files = no vehicle data = no traffic spawns
- Game doesn't crash, just spawns nothing

## Comparison with CRS Files

| Aspect | CAR Files | CRS Files |
|--------|-----------|-----------|
| **Purpose** | Traffic/vehicles | Track geometry |
| **Format** | Chunk-based | Chunk-based |
| **Header** | "CRSR" | "CRSR" |
| **Location** | DATA/CARS/ | DATA/COURSES/ |
| **Per Track** | Yes | Yes |
| **Can be emptied** | Yes (removes traffic) | No (crashes game) |

## Extraction Notes

**Current Status:** CAR files are **not yet fully parsed** by the extraction tools.

**Recommended approach:**
1. Parse header and chunk table
2. Extract vehicle entries
3. Map vehicle types to known models
4. Document spawn patterns
5. Create visualization tool

## References

1. **Road Rash Fandom Wiki - "Car Hack"**
   - URL: https://roadrash.fandom.com/wiki/Road_Rash_Car_Hack
   - Documents the empty-file hack to remove traffic

2. **Road Rash Modding Community**
   - IGCD.net vehicle database for Road Rash
   - Various traffic/vehicle models documented

---

*Document created after analyzing CAR files from Road Rash (1996 PC)*
*Format partially understood - full parser not yet implemented*
