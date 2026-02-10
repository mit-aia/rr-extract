# Road Rash Format Processing Status

Based on the current development of the extraction suite, here is the status of supported and unsupported file formats found in the game directory.

## ✅ Supported Formats

These formats can be currently extracted, parsed, or packed using the tools in the `extract/` directory.

| Format | Description | Tool | Output |
| :--------- | :---------------------------------------------------------------------- | :------------------------------------- | :----------------------------------------------- |
| **`.DAT`** | Sprite and texture containers (Bikers, UI elements). | `rrdump.js`, `rrload.js` | PNG/BMP Spritesheets + JSON Atlas |
| **`.CRS`** | Course Resource files (Track geometry, segments, and metadata). | `rsrc_extractor.js` | Recursive folder structure with `.raw` fragments |
| **`.RSC`** | Game Resource containers (Object families, bike specs, global assets). | `rsrc_extractor.js` | Recursive folder structure with `.raw` fragments |
| **`.RAW`** | Raw binary data (Palette data, extracted image frames, track segments). | `sprite_factory.js`, `track_parser.js` | BMP images or `city_track.json` |
| **`.BOB`** | Background/Blob files for 2D UI layers and parallax horizons (clouds, track backdrops, dashboards). | `extract-bobs.ts` | PNG images with correct aspect ratios |
| **`.RRI`** | Proprietary image format for UI and high-res static screens. Actually standard JPEG with .RRI extension. | `index.ts` (direct copy) | JPG images (can be viewed by renaming extension) |

---

## ❌ Unsupported Formats

These formats are present in the game files but currently lack dedicated parsing or conversion logic.

| Format | Description | Location | Note |
| :--------- | :----------------------------------------------------------------- | :-------- | :-------------------------------------------------------------------------------------- |
| **`.AVI`** | Video cutscenes and FMV sequences. | `VIDEO/` | Uses standard Indeo or Cinepak codecs; can be played via OS but not processed by tools. |
| **`.DLL`** | Resource libraries containing localized text (Enu, ESP, FRA, ITA). | `TEXT/` | Requires a PE resource extractor to pull string tables. |
| **`.MIP`** | Likely "Mipmaps" or low-res solid color tile textures. | N/A | Often found as small, solid-colored pictures. |
| **Audio** | Music and Sound Effects. | `AUDIO/` | Standard `.WAV` files found in `AUDIO/EFFECTS/`. |

---

## 🏗️ Binary & Shared Libraries (.DLL)

These system files contain the game's executable code, resources, and localized text.

| File               | Purpose                                       | Location     |
| :----------------- | :-------------------------------------------- | :----------- |
| **`AWEMAN32.DLL`** | Creative AWE32/64 Sound Manager.              | Project Root |
| **`RASHICON.DLL`** | Road Rash Icons and Windows resource markers. | Project Root |
| **`RASHPROP.DLL`** | Road Rash Shell Property Sheet extension.     | Project Root |
| **`ENU.DLL`**      | **English** localized text and string tables. | `TEXT/`      |
| **`DEU.DLL`**      | **German** (Deutsch) localized text.          | `TEXT/`      |
| **`FRA.DLL`**      | **French** (Français) localized text.         | `TEXT/`      |
| **`ESP.DLL`**      | **Spanish** (Español) localized text.         | `TEXT/`      |
| **`ITA.DLL`**      | **Italian** (Italiano) localized text.        | `TEXT/`      |

---

## 🛠️ Internal Track Fragments (Parsed from RAW)

The `track_parser.js` can specifically identify and extract the following internal Road Rash "Tags":

- **`TULP`**: Track Look-Up Parameters (Curves and Elevation).
- **`BORR`**: Road Block definitions.
- **`DLSR`**: Display List for sprite and object placement.
- **`NOD`**: Node markers for physics and logic.
