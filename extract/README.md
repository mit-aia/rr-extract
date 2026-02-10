# Road Rash Asset Extraction Suite

A collection of Node.js utilities designed to reverse-engineer and export assets from the 1996 PC version of **Road Rash**.

This project aims to extract all of Road Rash's assets from proprietary binary formats into modern, open formats (PNG, BMP, JSON) suitable for consumption by modern game engines like **PhaserJS**.

## 🏗️ Code Guidelines

This project follows a strict set of architectural principles to ensure maintainability and robustness:

- **Modularity**: Logic is strictly encapsulated. Binary parsing is handled by the `extractor` layer, while data transformation lives in the `converter` layer.
- **Maturity**: We favor clean, class-based implementations with clear interfaces. Extractors should be "pure" parsers that return data structures without performing side effects like disk I/O.
- **Composability**: Small, focused components designed to be chained together. A typical pipeline flows from **File** -> **Extractor** -> **Converter** -> **Exporter**.
- **Portability**: All paths are resolved dynamically relative to the project structure. No hardcoded absolute paths.

---

## 📂 Project Structure

The project is organized to separate the source code from intermediate research data and final assets.

```text
ROADRASH/
├── game/               # Original Road Rash installation (Input Source)
└── extract/            # Extraction Project
    ├── src/            # Core Source Code
    │   ├── extractor/  # Raw binary parsers (e.g., dat.js, crs.js)
    │   ├── converter/  # Logic to transform raw data to Phaser-ready formats
    │   └── index.js    # Project entry point and orchestrator
    ├── dump/          # EXCLUDED: Raw binary fragments (Intermediate)
    ├── output/         # EXCLUDED: Final processed assets (PNG, JSON, etc.)
    ├── README.md
    └── FORMAT_STATUS.md # Current reverse-engineering discoveries
```

---

## 🛠️ Usage

### Primary Entry Point

The suite is controlled via `src/index.js`.

```bash
# Extract raw frames from a .DAT file into the dump/ folder
node src/index.js ../game/DATA/BIKERS/LOCOP.DAT
```

### Legacy Tools (To be refactored into src/)

- `rrdump.js`: Original sprite extractor (Individual files).
- `rsrc_extractor.js`: Original recursive container explorer.
- `track_parser.js`: Experimental track geometry synthesizer.

---

## 📊 Format Support

For a detailed breakdown of which Road Rash formats are currently supported or under investigation, check out [FORMAT_STATUS.md](./FORMAT_STATUS.md).

---

## 💻 Technical Requirements

- **Node.js**: v20.0 or higher.
- **Road Rash (1996)**: Original game files are required as input.
