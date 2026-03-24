# Road Rash (1995) Physics Engine Specification

## Overview
Analysis of the Road Rash physics engine reveals an **arcade-style** physics system using **fixed-point arithmetic** for performance optimization, typical of mid-1990s racing games.

---

## Architecture

### Core Physics Function
- **Address**: `FUN_004060b0` (1,793 bytes)
- **Calling Convention**: `__fastcall`
- **Primary Parameters**: Pointer to player/bike structure (`int *param_1`)

### Mathematical Foundation
- **Fixed-Point Precision**: 8-bit fractional component (÷256)
- **No Floating-Point**: All physics calculations use integer math with bit-shifting

---

## Data Structure Fields

The player/bike object structure contains the following physics-relevant fields:

| Offset (dwords) | Field Name | Description |
|-----------------|------------|-------------|
| `param_1[6]` | Base Speed | Maximum speed constant for the bike |
| `param_1[7]` | Track Position | Current position along the race track |
| `param_1[0xc2]` | Distance Accumulator | Running total of distance traveled |
| `param_1[0xc5]` | Throttle Input | Player throttle value (0-255 range) |
| `param_1[0xc6]` | Physics Timer | Counter for physics update ticks |
| `param_1[0xbf]` | Bike State Ptr | Pointer to bike specification data |
| `param_1[0xc3]` | Lateral Position | Cross-track position |
| `param_1[0xc4]` | Altitude | Vertical position/elevation |

---

## Speed Calculation Formulas

### Basic Speed Calculation
```c
speed = (base_speed * throttle_input) >> 8;
// Equivalent to: speed = base_speed * throttle / 256
```

### Gear-Based Speed Modifiers
The engine supports different speed multipliers based on control modes:

**3/4 Speed Mode:**
```c
speed = (((throttle * 3) + rounding) >> 2) * base_speed >> 8;
```

**1/2 Speed Mode:**
```c
speed = ((throttle / 2) * base_speed) >> 8;
```

**Full Speed Mode:**
```c
speed = (throttle * base_speed) >> 8;
```

---

## Position Tracking

### Track Position Update
```c
param_1[7] += delta_position;
param_1[0xc3] += lateral_delta;
param_1[0xc4] += altitude_delta;
```

### Distance Accumulation
```c
param_1[0xc2] += speed_increment;
```

---

## Speed Smoothing

The engine implements speed smoothing to prevent abrupt changes:

```c
// Calculate speed difference
speed_diff = target_speed - current_speed;

// Apply smoothing factor (shift by 3 = ÷8)
smoothed_speed = current_speed + ((speed_diff + rounding) >> 3);
```

---

## Key Observations

### Arcade vs Simulation
- No Newtonian physics (mass, inertia, friction coefficients)
- No vector-based velocity calculations
- Simple linear interpolation for speed changes
- Lookup-table based approach for bike specifications

### Performance Optimizations
- Fixed-point math avoids floating-point unit usage
- Bit-shifting replaces division operations
- Player state stored in contiguous memory for cache efficiency

### Control System
- Throttle input normalized to 0-255 range
- Gear/speed modes controlled by separate flags
- Special handling for different bike classes (Super, Sport, Rat)

---

## Reverse Engineering Details

**Binary Information:**
- File: `ROADRASH.EXE`
- Size: 868,296 bytes
- Architecture: x86 32-bit (Windows 95)
- Compiler: Visual C++ Runtime

**Key Constants:**
- Fixed-point shift: `>> 8` (÷256)
- Smoothing factor: `>> 3` (÷8)
- Speed threshold: `0x500` (1280 units)

---

*Analysis performed using Ghidra decompiler and manual reverse engineering.*
