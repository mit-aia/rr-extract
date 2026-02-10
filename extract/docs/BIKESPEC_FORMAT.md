# BIKESPEC.RSC File Format Documentation

## Overview

**File:** `DATA/BIKESPEC.RSC`  
**Size:** 6,276 bytes  
**Type:** RSC Resource Container  
**Contents:** 15 bike specifications

## File Structure

### RSC Header (24 bytes)
```
[00-03] "CRSR" - Container signature
[04-07] Version: 48 (0x00000030)
[08-11] Unknown: 1 (0x00000001)
[12-15] Unknown: "LBTR" (0x4c425452)
[16-19] File list offset: 64 (0x00000040)
[20-23] Data offset: 496 (0x000001f0)
```

### Entry Table
- **Location:** Offset 64 + 16 = 80
- **Entry size:** 32 bytes
- **Entry count:** 15
- **Format:** Standard RSC entry structure

### Entry Structure (32 bytes)
```
[00-03] Type (reversed): "SPEC" (Bike Specification)
[04-07] Index: 1-15 (Bike ID)
[08-11] Data offset
[12-15] Data size
[16-31] Additional metadata
```

## Bike Specification Data

Each bike specification is **356 bytes** of structured binary data.

### Key Fields (Offsets from bike data start)

| Offset | Field Name | Data Type | Range | Description |
|--------|------------|-----------|-------|-------------|
| 24 | `engineSize` | uint32 | 128-384 | Engine displacement (cc) |
| 36 | `price` | uint32 | $3,000-$5,000 | Purchase cost in dollars |
| 40 | `topSpeed` | uint32 | 240-256 | Maximum speed (km/h) |
| 52 | `acceleration` | uint32 | 2048-3000 | Acceleration rating (higher = faster) |
| 60 | `handling` | uint32 | 5000-7168 | Handling/control rating |
| 68 | `durability` | uint32 | 1280-2000 | Armor/durability rating |
| 76 | `bounty` | uint32 | 7,000-10,752 | Cash reward for defeating rider |
| 84 | `nitro` | uint32 | 1024-1800 | Nitrous oxide capacity |
| 92 | `totalScore` | uint32 | 8,000-14,336 | Combined performance score |

### Field Details

#### Engine Size (offset 24)
Engine displacement in cubic centimeters. Lower values indicate lighter, more agile bikes.
- Range: 128-384 cc
- Typical values: 164, 196, 256, 320, 384

#### Price (offset 36)
Purchase cost to unlock the bike.
- Range: $3,000 - $5,000
- Most expensive: Bike 1 and 4 at $5,000
- Cheapest: Bike 12 at $3,000

#### Top Speed (offset 40)
Maximum achievable speed in km/h.
- Range: 240-256 km/h
- Most bikes: 256 km/h
- Slower: Bike 12 (240), Bike 13 (248), Bike 2 (248)

#### Acceleration (offset 52)
Acceleration rating - higher values mean faster acceleration.
- Range: 2048-3000
- Best: Bike 1 and 4 (3000)
- Worst: Bike 2 and 8 (2048)

#### Handling (offset 60)
Handling and grip rating.
- Range: 5000-7168
- Best: Bike 8 (7168) - the boss bike
- Typical: 5000-6000

#### Durability (offset 68)
Armor/durability rating - higher means more resistant to damage.
- Range: 1280-2000
- Best: Bikes 3, 5, 14 (2000)
- Worst: Bike 2 and 8 (1280)

#### Bounty (offset 76)
Cash reward for defeating this rider in a race.
- Range: 7,000-10,752
- Highest: Bike 8 (10,752) - the final boss
- Typical: 7,000-9,000

#### Nitro (offset 84)
Nitrous oxide capacity/speed.
- Range: 1024-1800
- Best: Bikes 3, 5 (1800)
- Worst: Bike 2, 8 (1024)

#### Total Score (offset 92)
Combined performance score - overall bike rating.
- Range: 8,000-14,336
- Highest: Bike 8 (14,336)
- Lowest: Bikes 3, 5, 12 (8,000)

## Complete Bike Statistics

### By Bike (Tier Classification)

#### Tier 1 - Boss Bike
| Bike | Price | Top Speed | Engine | Acceleration | Handling | Durability | Bounty | Nitro | Total |
|:----:|:-----:|:---------:|:------:|:------------:|:--------:|:----------:|:------:|:-----:|:-----:|
| **8** | $4,000 | 256 | 196cc | 2048 | **7168** | 1280 | **$10,752** | 1024 | **14,336** |

#### Tier 2 - Advanced Bikes ($8,000-$12,000 value)
| Bike | Price | Top Speed | Engine | Acceleration | Handling | Durability | Bounty | Nitro | Total |
|:----:|:-----:|:---------:|:------:|:------------:|:--------:|:----------:|:------:|:-----:|:-----:|
| **6** | $4,000 | 256 | 196cc | 2400 | 6000 | 1500 | **$9,000** | 1200 | **12,000** |
| **10** | $4,000 | 256 | 196cc | 2400 | 6000 | 1700 | **$8,500** | 1300 | **11,000** |
| **7** | $4,000 | 256 | 256cc | 2400 | 6000 | 1800 | $8,000 | 1400 | **10,000** |
| **9** | $4,000 | 256 | **320cc** | **2800** | 5500 | 1900 | $8,000 | 1500 | **10,000** |
| **12** | **$3,000** | **240** | **384cc** | 2200 | 6000 | 1700 | $8,000 | 1400 | **10,000** |

#### Tier 3 - Intermediate Bikes ($9,000-$10,000 value)
| Bike | Price | Top Speed | Engine | Acceleration | Handling | Durability | Bounty | Nitro | Total |
|:----:|:-----:|:---------:|:------:|:------------:|:--------:|:----------:|:------:|:-----:|:-----:|
| **11** | $4,000 | 256 | 256cc | 2400 | 5000 | 1800 | $7,000 | 1400 | 9,000 |
| **13** | $4,000 | **248** | 320cc | 2400 | 5000 | 1800 | $7,000 | 1400 | 9,000 |
| **14** | $3,800 | 256 | **164cc** | 2500 | 6000 | **2000** | **$7,500** | **1600** | 9,000 |
| **15** | $4,000 | 256 | 196cc | 2400 | 5000 | 1800 | $7,000 | 1400 | 8,500 |
| **2** | $4,096 | **248** | **256cc** | 2048 | 5000 | **1280** | $7,000 | **1024** | 8,500 |
| **1** | **$5,000** | 256 | 196cc | **3000** | 5000 | **2000** | $7,000 | **1600** | 8,500 |
| **4** | **$5,000** | 256 | 196cc | **3000** | 5000 | **2000** | $7,000 | **1700** | 8,500 |

#### Tier 4 - Starter Bikes ($8,000 value)
| Bike | Price | Top Speed | Engine | Acceleration | Handling | Durability | Bounty | Nitro | Total |
|:----:|:-----:|:---------:|:------:|:------------:|:--------:|:----------:|:------:|:-----:|:-----:|
| **3** | $3,800 | 256 | **164cc** | 2500 | 6000 | **2000** | $7,000 | **1800** | 8,000 |
| **5** | $3,800 | 256 | **128cc** | 2500 | 6000 | **2000** | $7,000 | **1800** | 8,000 |

### Stats Summary by Category

#### Top 3 by Price
1. Bike 1 & 4: $5,000
2. Bike 2: $4,096
3. Bike 3 & 5: $3,800

#### Top 3 by Total Score
1. Bike 8: 14,336
2. Bike 6: 12,000
3. Bike 10: 11,000

#### Top 3 by Bounty
1. Bike 8: $10,752
2. Bike 6: $9,000
3. Bike 10: $8,500

#### Best Acceleration
1. Bike 1 & 4: 3000
2. Bike 8: 2800
3. Bike 3, 5, 14: 2500

#### Most Durable
1. Bike 3, 5, 14: 2000
2. Bike 1, 4: 2000
3. Bike 6: 1800

#### Best Nitro
1. Bike 3, 5: 1800
2. Bike 14: 1600
3. Bike 1, 4: 1600

## Key Insights

### Bike Classifications

**Boss Bike:**
- Bike 8 - Final opponent, highest bounty ($10,752) and total score (14,336)

**Elite Bikes:**
- Bike 6, 10 - High bounty ($8,500-$9,000), good all-around stats
- Bike 7, 9 - Solid performance, $8,000 bounty

**Intermediate Bikes:**
- Bike 1, 4 - Most expensive ($5,000) with best acceleration (3000)
- Bike 11, 13, 14, 15, 2 - Standard performance bikes
- Bike 12 - Cheapest ($3,000) but heavy (384cc) and slow (240 km/h)

**Starter Bikes:**
- Bike 3, 5 - Lowest total score (8,000), excellent nitro (1800)
- Bike 5 has the smallest engine (128cc) - very agile

### Performance Patterns

1. **Price vs Performance:** Higher price doesn't always mean better performance
   - Bike 1 & 4 are expensive ($5,000) but only mid-tier total score
   - Bike 8 is cheap ($4,000) but best overall

2. **Engine Size Trade-offs:**
   - Smaller engines (128-196cc) = better agility and acceleration
   - Larger engines (320-384cc) = slower acceleration but higher top speed potential

3. **Boss Bike Characteristics:**
   - Bike 8 has best handling (7168) and total score
   - But lowest durability (1280) and nitro (1024) - vulnerable to attacks!

## Extraction Process

### Step 1: Parse RSC Container
```typescript
const fileListOffset = data.readUInt32LE(16);
const dataOffset = data.readUInt32LE(20);
const entryCount = Math.floor(dataOffset / 32);
```

### Step 2: Read Entry Table
Iterate through 15 entries at offset 80, each 32 bytes.

### Step 3: Extract Bike Data
Each entry points to 356 bytes of specification data.

### Step 4: Parse Fields
Read uint32 values at known offsets:
- Price: offset 36
- Top Speed: offset 40
- Acceleration: offset 52
- etc.

## Tools Used

- `extract/analyze-bikespec.ts` - File structure analyzer
- `extract/decode-bikespec.ts` - Binary decoder with field mapping
- `extract/bikespec-viewer.ts` - Human-readable viewer with tier classification

## Output Files

- `extract/output/bikespec_decoded.json` - Complete decoded data with descriptive field names
- `extract/output/bikespec.csv` - Spreadsheet-compatible format

## References

- Road Rash PC (1996) - 15 bikes in base game
- File format: RSC v48
- Data format: Raw binary struct, 356 bytes per bike
- Field names based on data analysis and game context

---

*Document created: February 10, 2026*  
*Based on analysis of Road Rash PC (1996) BIKESPEC.RSC*
*Field names inferred from data patterns and game mechanics*
