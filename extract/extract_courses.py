"""
extract_courses.py
==================
Reads Road Rash 1995 .CRS binary files directly and outputs correct course JSON.

Replaces the buggy track_parser.js which read garbage bytes past the TULP
boundaries by scanning the full binary from TULP+12 to end-of-file.

CORRECT STRUCTURE (per .CRS file)
──────────────────────────────────
  CRS container (CRSR)
  ├── CEL_1 (TSFO)   ← TULP1: 11 primary segments  (TULP.len1)
  ├── CEL_2 (TSFO)   ← TULP2: 19 primary segments  (TULP.len1)
  │                           includes ONE 0x7FFF junction marker
  │                   TULP2 secondary: 8 fork segments  (TULP.len2)
  ├── NOD_1 (DONR)   ← node/junction graph (not yet fully decoded)
  └── SGS_1 (SGSR)   ← scenery/sprite placement data

OUTPUT JSON FORMAT
──────────────────
  {
    "name":       "CITY",
    "curveScale": 0.01337,     // per-course loop-closure CURVE_SCALE for roadrash_to_ue5.py
    "segments":   [            // 29 main-path segments (0x7FFF marker stripped)
      {"curve": <float>, "elevation": <float>},
      ...
    ],
    "fork": {
      "splitAt":  11,          // main-path index where fork diverges (= end of TULP1)
      "joinAt":   20,          // main-path index where fork rejoins  (= marker position)
      "segments": [            // 8 alternate-route segments
        {"curve": <float>, "elevation": <float>},
        ...
      ]
    }
  }

Usage:
    python extract_courses.py
    python extract_courses.py CITY          # single course
"""

import struct, json, math, sys, os

GAME_DIR = os.path.join(os.path.dirname(__file__), '..', 'game', 'DATA', 'COURSES')
OUT_DIR  = os.path.join(os.path.dirname(__file__), 'output', 'DATA', 'COURSES')
COURSES  = ['CITY', 'NAPA', 'HIWAY', 'CANYN', 'MEDLY']

JUNCTION_THRESHOLD = 30000   # int16 values >= this are junction markers, not curve data


def find_tulp_blocks(data):
    """
    Find all TULP tags in the binary.  Returns list of dicts:
      { 'primary': [(curve, elev), ...],   # TULP.len1 / 4 segments
        'secondary': [(curve, elev), ...] }  # TULP.len2 / 4 segments
    """
    blocks, pos = [], 0
    while True:
        idx = data.find(b'TULP', pos)
        if idx == -1:
            break
        len1 = struct.unpack_from('<I', data, idx + 4)[0]
        len2 = struct.unpack_from('<I', data, idx + 8)[0]
        base = idx + 12

        def read_segs(offset, count):
            out = []
            for j in range(count):
                c = struct.unpack_from('<h', data, offset + j * 4)[0]
                e = struct.unpack_from('<h', data, offset + j * 4 + 2)[0]
                out.append((c, e))
            return out

        blocks.append({
            'primary':   read_segs(base,        len1 // 4),
            'secondary': read_segs(base + len1,  len2 // 4),
        })
        pos = idx + 1

    return blocks


def extract_course(crs_path, name):
    with open(crs_path, 'rb') as f:
        data = f.read()

    blocks = find_tulp_blocks(data)
    if len(blocks) < 2:
        raise ValueError(f"{name}: expected 2 TULP blocks, found {len(blocks)}")

    tulp1, tulp2 = blocks[0], blocks[1]

    # ── TULP1 primary: 11 main-path segments ──────────────────────────────────
    t1_segs = tulp1['primary']

    # ── TULP2 primary: find junction marker, split around it ──────────────────
    marker_idx = None
    for j, (c, e) in enumerate(tulp2['primary']):
        if abs(c) >= JUNCTION_THRESHOLD or abs(e) >= JUNCTION_THRESHOLD:
            marker_idx = j
            break

    t2_before = tulp2['primary'][:marker_idx] if marker_idx is not None else tulp2['primary']
    t2_after  = tulp2['primary'][marker_idx + 1:] if marker_idx is not None else []

    # ── Main path: TULP1 + TULP2-before-marker + TULP2-after-marker ───────────
    main_raw = t1_segs + t2_before + t2_after

    # ── Fork path: TULP2 secondary ────────────────────────────────────────────
    fork_raw  = tulp2['secondary']
    split_at  = len(t1_segs)                                    # fork diverges here
    join_at   = len(t1_segs) + len(t2_before)                   # fork rejoins here

    # ── Normalise to float (divide by 1024) ───────────────────────────────────
    def to_segs(raw):
        return [{'curve': c / 1024.0, 'elevation': e / 1024.0} for c, e in raw]

    main_segs = to_segs(main_raw)
    fork_segs = to_segs(fork_raw)

    # ── Per-course CURVE_SCALE for exactly one closed loop ────────────────────
    total_c = sum(abs(c) for c, _ in main_raw) / 1024.0
    curve_scale = (2.0 * math.pi / total_c) if total_c > 0 else 0.013

    return {
        'name':       name,
        'curveScale': round(curve_scale, 6),
        'segments':   main_segs,
        'fork': {
            'splitAt':  split_at,
            'joinAt':   join_at,
            'segments': fork_segs,
        },
    }


def main():
    target = sys.argv[1].upper() if len(sys.argv) > 1 else None
    courses = [target] if target else COURSES

    os.makedirs(OUT_DIR, exist_ok=True)

    for name in courses:
        crs = os.path.join(GAME_DIR, f'{name}.CRS')
        if not os.path.isfile(crs):
            print(f'[skip] {crs} not found')
            continue

        try:
            course = extract_course(crs, name)
        except Exception as e:
            print(f'[ERROR] {name}: {e}')
            continue

        out = os.path.join(OUT_DIR, f'{name}.json')
        with open(out, 'w') as f:
            json.dump(course, f, indent=2)

        fork = course['fork']
        print(
            f'[ok] {name}: {len(course["segments"])} main segs  '
            f'fork split={fork["splitAt"]} join={fork["joinAt"]} '
            f'({len(fork["segments"])} alt segs)  '
            f'curveScale={course["curveScale"]}'
        )


if __name__ == '__main__':
    main()
