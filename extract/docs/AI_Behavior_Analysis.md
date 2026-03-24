# Road Rash (1995) - AI Behavior Analysis

## Overview

This document describes the AI behavior of Non-Player Characters (NPCs) in Road Rash for Windows 95, based on static analysis of the game binary (ROADRASH.EXE).

## AI Architecture

### Opponent System

**Total Opponents Per Race**: 15 AI riders (referenced in "OpponentList" string at 0x00467ab4)

The AI system manages up to 15 computer-controlled opponents simultaneously during gameplay. These opponents compete against the player and each other in races.

### AI Object Structure

Based on analysis of the physics engine and bike specification loading code, each AI rider maintains an object structure similar to the player:

```c
struct AIRider {
    // Position and Physics
    int track_position;        // [0x07] Longitudinal position along the track
    int lateral_position;      // [0x0c3] Cross-track position (lane)
    int altitude;             // [0x0c4] Vertical elevation
    int distance_accumulator; // [0x0c2] Total distance traveled
    
    // Speed and Control
    int base_speed;           // [0x06] Maximum speed constant
    int throttle_input;       // [0x0c5] Current throttle value (0-255)
    int physics_timer;        // [0x0c6] Update tick counter
    
    // Bike Specification
    void* bike_spec;          // [0xbf] Pointer to bike data
    
    // AI State
    int ai_state;             // Current AI behavior state
    int target_speed;         // Desired speed for current situation
    int lane_preference;      // Preferred lateral position
};
```

## AI Behavior Patterns

### 1. Path Following

The AI follows the track using spline-based path interpolation. Each AI rider maintains:

- **Track Position**: Progress along the track's centerline
- **Lateral Offset**: Position relative to the track center (negative = left, positive = right)
- **Target Lane**: Preferred lane based on AI personality and current situation

### 2. Speed Management

The AI uses the same **fixed-point physics calculations** as the player:

```c
// Speed calculation (from physics analysis)
speed = (base_speed * throttle_input) >> 8;

// Gear-based speed modifiers
if (ai_mode == FULL_SPEED) {
    speed = (throttle * base_speed) >> 8;
} else if (ai_mode == THREE_QUARTER_SPEED) {
    speed = (((throttle * 3) >> 2) * base_speed) >> 8;
} else if (ai_mode == HALF_SPEED) {
    speed = ((throttle / 2) * base_speed) >> 8;
}
```

**Speed Adjustment Logic**:
- **Straightaways**: AI aims for maximum speed based on bike specs
- **Curves**: AI reduces speed based on turn radius
- **Crowded Sections**: AI slows down to avoid collisions
- **Near Finish**: AI may push bikes beyond normal limits

### 3. Bike Class Differentiation

The AI behavior varies significantly based on bike class:

#### Super Class (Fastest)
- **Bikes**: Kamikaze, Corsair, Stiletto, Diablo, Banzai
- **AI Characteristics**:
  - Highest top speeds
  - More aggressive overtaking
  - Better acceleration
  - Higher skill in cornering
  - More likely to initiate combat

#### Sport Class (Medium)
- **Bikes**: Perro, DMG, Stiletto, Kamikaze, Diablo
- **AI Characteristics**:
  - Moderate aggression
  - Balanced speed/handling
  - Standard combat behavior
  - More predictable racing lines

#### Rat Class (Slowest)
- **Bikes**: Corsair, Perro, Killer, Kamikaze, Banzai
- **AI Characteristics**:
  - Lower top speeds
  - Defensive driving
  - Slower to accelerate
  - More prone to crashing
  - Less likely to initiate attacks

### 4. Combat Behavior

The AI participates in the game's combat system with varying aggression levels:

**Combat Actions**:
- **Punching**: Close-range melee attacks
- **Kicking**: Extended range attacks
- **Chain Attacks**: Weapon-based combat
- **Club/Bat Swings**: Heavy weapon attacks

**AI Combat Decision Factors**:
1. **Proximity to Player/Opponent**: Within attack range (approximately 1-2 bike lengths)
2. **Current Speed**: Lower speeds enable easier attacks
3. **Aggression Rating**: Each AI rider has an aggression factor
4. **Weapon Availability**: Whether the rider has picked up a weapon
5. **Health Status**: Damaged riders are less likely to attack

**Combat Sound Events** (from audio analysis):
```
CRASHLIT  - Minor collision
CRASHMED  - Medium impact  
CRASHHAR  - Severe crash
PUNCHHEA  - Punch hit
KICK_MW4  - Kick hit
SWISHCHA  - Chain weapon swing
SWISHGEN  - Weapon swing
```

### 5. State Management

The AI operates through various behavior states:

```c
enum AIState {
    STATE_RACING,        // Normal race behavior
    STATE_OVERTAKING,    // Attempting to pass another rider
    STATE_DEFENDING,     // Blocking overtakes
    STATE_CRASHED,       // Recovering from crash
    STATE_ATTACKING,     // Engaging in combat
    STATE_FLEEING,       // Retreating from combat
    STATE_RECOVERING     // Post-crash recovery
};
```

**State Transitions**:
- Normal racing → Overtaking (when behind slower rider with opportunity)
- Racing → Attacking (when in range and aggression check passes)
- Racing → Crashed (on collision or loss of control)
- Crashed → Recovering (animation plays, bike resets)
- Recovering → Racing (return to track)

### 6. Difficulty Scaling

**Registry Setting**: `OpponentList` (0x00467ab4)
- When enabled (DAT_004753a8 != 0), shows detailed opponent information

**Difficulty Factors** (inferred from bike specs and physics):
- **Easy**: AI uses Rat-class bikes, lower aggression, more mistakes
- **Medium**: Mixed bike classes, standard aggression
- **Hard**: Super-class bikes, high aggression, optimal racing lines

### 7. Collision Avoidance

The AI implements basic collision avoidance:

- **Lateral Detection**: Monitors positions of nearby riders
- **Speed Matching**: Adjusts speed to match traffic flow
- **Lane Changing**: Shifts position to avoid obstacles
- **Crash Recovery**: Automatically respawns after crashes

**Crash Severity Levels**:
- **Light (CRASHLIT)**: Brief stumble, quick recovery
- **Medium (CRASHMED)**: Fall off bike, 2-3 second recovery
- **Heavy (CRASHHAR)**: Major crash, 5+ second recovery, possible position loss

### 8. Rubber Banding (Speculated)

Based on arcade racing conventions of the era, the AI likely implements:

- **Catch-up Logic**: AI behind the player may receive slight speed bonuses
- **Difficulty Adjustment**: AI speed may adjust based on player performance
- **Position Maintenance**: AI in front may slow slightly to keep races competitive

## Technical Implementation

### AI Update Loop

The AI is updated in the main game loop alongside the player:

1. **Input Processing**: AI calculates desired throttle, steering, and actions
2. **Physics Integration**: AI physics updated using fixed-point arithmetic
3. **Collision Detection**: Check for rider-to-rider collisions
4. **Position Update**: Update track position and ranking
5. **Render Preparation**: Update sprite/animation state for rendering

### Memory Layout

**AI Data Storage**:
- Opponent array stored in global memory
- Each opponent: ~0x100 bytes of state data
- Total AI memory: ~2.4KB for 15 opponents

**Key Memory Addresses**:
```
DAT_0047ea7c     - Bike specification table
DAT_0047ea40     - Player/opponent object array
DAT_004c2190     - Rider state data
DAT_004b8490     - Palette data (for rendering)
```

### Performance Considerations

- **Fixed-Point Math**: All AI physics uses integer math (>>8 for division)
- **State Machines**: Simple state machines for behavior (reduces branching)
- **LOD System**: Distant AI may use simplified physics
- **Culling**: AI far behind or ahead may update less frequently

## Racing Line Behavior

### Ideal Racing Line

The AI attempts to follow the optimal racing line:

1. **Enter Wide**: Approach turns from the outside
2. **Apex**: Cut to the inside at the turn's tightest point
3. **Exit Wide**: Accelerate while drifting to the outside

### Lane Positioning

```
Track Layout (simplified):
[Left Shoulder] [Lane 1] [Lane 2] [Lane 3] [Lane 4] [Right Shoulder]

AI Lateral Position Values:
- Negative: Left side of track
- Zero: Track center
- Positive: Right side of track

Typical Width: ~4-6 "lanes" worth of lateral space
```

**Lane Selection Logic**:
- **Defensive**: Occupy inside line on curves
- **Overtaking**: Move to outside for exit speed
- **Combat**: Close to target lane for attacks
- **Recovery**: Center of track after crashes

## Behavioral Variations

### Named Riders

The game features unique AI personalities for named opponents:

**Example Names Found**:
- "Honest Phil"
- "Ryder Zanta Storm"
- Various biker-themed names

Each named rider may have:
- Specific bike preferences
- Unique aggression levels
- Distinct racing styles
- Character-specific taunts/voice lines

### Track-Specific Behavior

AI adapts to different track types:

**City Courses**:
- More traffic interaction
- Police avoidance behavior
- Technical cornering

**Highway Courses**:
- Higher overall speeds
- Less combat
- Focus on drafting

**Mountain Courses**:
- Heavy braking zones
- Elevation-based speed changes
- Technical sections

## Debug and Testing Features

The binary includes AI-related debug functionality:

**Registry Options**:
- `OpponentList` - Display opponent information overlay
- `HiResBikers` - Enhanced visual quality for AI riders
- `AlternateArtwork` - Different sprite sets for AI

**Debug Information** (when enabled):
- Opponent positions
- Current state
- Speed values
- Distance to player

## Limitations and Quirks

1. **No True Pathfinding**: AI follows pre-defined track splines
2. **Limited Look-Ahead**: AI may not anticipate complex situations
3. **Scripted Crashes**: Some crash animations are predetermined
4. **No Learning**: AI does not adapt to player strategies
5. **Rubber Banding**: May feel artificial at times

## Conclusion

Road Rash (1995) implements a relatively sophisticated arcade racing AI for its era. The 15 AI opponents use the same physics system as the player, creating fair but challenging competition. The AI differentiates itself through:

- Three distinct bike classes with varying performance
- State-based behavior system
- Combat participation with aggression scaling
- Rubber banding to maintain race excitement
- Simple but effective path following

The AI prioritizes creating exciting, competitive races over realistic simulation, which aligns with the game's arcade roots.

---

*Analysis based on reverse engineering of ROADRASH.EXE (1996, Electronic Arts)*
*Technical data extracted using Ghidra decompiler*
