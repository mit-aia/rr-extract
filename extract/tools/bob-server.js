#!/usr/bin/env node
/**
 * BOB Horizon Aspect Ratio Testing Server
 * 
 * Serves raw BOB files and provides an interactive web interface
 * to test different aspect ratios by dynamically redrawing the pixels
 * 
 * Usage: node tools/bob-server.js
 * Then open http://localhost:3000 in your browser
 */

const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// Serve raw BOB files from dump directory (note: double IMAGES folder)
app.use('/raw', express.static(path.join(__dirname, '..', 'dump', 'IMAGES', 'IMAGES')));

// Serve raw FAM files from dump directory
app.use('/raw-fam', express.static(path.join(__dirname, '..', 'dump', 'DATA', 'FAMILIES')));

// Serve palette file
app.get('/palette.json', (req, res) => {
  const palettePath = path.join(__dirname, '..', 'output', 'palette', 'palette.json');
  if (fs.existsSync(palettePath)) {
    res.sendFile(palettePath);
  } else {
    res.status(404).json({ error: 'Palette not found' });
  }
});

// Serve the HTML interfaces
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'bob-viewer.html'));
});

app.get('/fam', (req, res) => {
  res.sendFile(path.join(__dirname, 'fam-viewer.html'));
});

// Store saved ratios, FAM configs, and marked image data
const savedRatios = [];
const savedFamConfigs = [];
const savedFamMarkers = [];
const RATIOS_FILE = path.join(__dirname, 'saved-ratios.json');
const FAM_CONFIGS_FILE = path.join(__dirname, 'saved-fam-configs.json');
const FAM_MARKERS_FILE = path.join(__dirname, 'saved-fam-markers.json');

// Load saved data if files exist
if (fs.existsSync(RATIOS_FILE)) {
  try {
    const data = fs.readFileSync(RATIOS_FILE, 'utf8');
    const loaded = JSON.parse(data);
    savedRatios.push(...loaded);
    console.log(`📁 Loaded ${loaded.length} saved ratios from ${RATIOS_FILE}`);
  } catch (e) {
    console.log('⚠️ Could not load saved ratios');
  }
}

if (fs.existsSync(FAM_CONFIGS_FILE)) {
  try {
    const data = fs.readFileSync(FAM_CONFIGS_FILE, 'utf8');
    const loaded = JSON.parse(data);
    savedFamConfigs.push(...loaded);
    console.log(`📁 Loaded ${loaded.length} FAM configurations from ${FAM_CONFIGS_FILE}`);
  } catch (e) {
    console.log('⚠️ Could not load saved FAM configs');
  }
}

// Load FAM markers if exists
if (fs.existsSync(FAM_MARKERS_FILE)) {
  try {
    const data = fs.readFileSync(FAM_MARKERS_FILE, 'utf8');
    const loaded = JSON.parse(data);
    savedFamMarkers.push(...loaded);
    console.log(`📁 Loaded ${loaded.length} FAM marker documents from ${FAM_MARKERS_FILE}`);
  } catch (e) {
    console.log('⚠️ Could not load saved FAM markers');
  }
}

// Save ratio endpoint
app.post('/save-ratio', (req, res) => {
  const ratio = req.body;
  ratio.id = Date.now();
  savedRatios.push(ratio);

  // Save to file
  try {
    fs.writeFileSync(RATIOS_FILE, JSON.stringify(savedRatios, null, 2));
    console.log(`💾 Saved: ${ratio.file} → ${ratio.width}×${ratio.height} (${ratio.aspect}:1)`);
  } catch (e) {
    console.error('❌ Failed to save ratio:', e);
  }

  res.json({ success: true, ratio });
});

// Get all saved ratios
app.get('/ratios', (req, res) => {
  res.json(savedRatios);
});

// Clear all saved ratios
app.delete('/ratios', (req, res) => {
  savedRatios.length = 0;
  if (fs.existsSync(RATIOS_FILE)) {
    fs.unlinkSync(RATIOS_FILE);
  }
  res.json({ success: true });
});

// Save FAM configuration endpoint
app.post('/save-fam-config', (req, res) => {
  const config = req.body;
  config.id = Date.now();
  savedFamConfigs.push(config);

  // Save to file
  try {
    fs.writeFileSync(FAM_CONFIGS_FILE, JSON.stringify(savedFamConfigs, null, 2));
    const spriteCount = config.sprites ? config.sprites.length : 0;
    console.log(`💾 Saved FAM config: ${config.file} → ${config.width}×${config.height} (offset: ${config.offset}, sprites: ${spriteCount})`);
  } catch (e) {
    console.error('❌ Failed to save FAM config:', e);
  }

  res.json({ success: true, config });
});

// Get all saved FAM configs
app.get('/fam-configs', (req, res) => {
  res.json(savedFamConfigs);
});

// Clear all saved FAM configs
app.delete('/fam-configs', (req, res) => {
  savedFamConfigs.length = 0;
  if (fs.existsSync(FAM_CONFIGS_FILE)) {
    fs.unlinkSync(FAM_CONFIGS_FILE);
  }
  res.json({ success: true });
});

// Save FAM markers endpoint (NEW)
app.post('/save-fam-markers', (req, res) => {
  const markers = req.body;
  markers.id = Date.now();
  savedFamMarkers.push(markers);

  // Save to file
  try {
    fs.writeFileSync(FAM_MARKERS_FILE, JSON.stringify(savedFamMarkers, null, 2));
    const imgCount = markers.markedImages ? markers.markedImages.length : 0;
    console.log(`💾 Saved FAM markers: ${markers.file} → ${imgCount} images documented`);
  } catch (e) {
    console.error('❌ Failed to save FAM markers:', e);
  }

  res.json({ success: true, markers });
});

// Get all saved FAM markers
app.get('/fam-markers', (req, res) => {
  res.json(savedFamMarkers);
});

// Clear all saved FAM markers
app.delete('/fam-markers', (req, res) => {
  savedFamMarkers.length = 0;
  if (fs.existsSync(FAM_MARKERS_FILE)) {
    fs.unlinkSync(FAM_MARKERS_FILE);
  }
  res.json({ success: true });
});

// Start server
app.listen(PORT, () => {
  console.log(`\n🌐 Road Rash Binary Viewer Server running at http://localhost:${PORT}`);
  console.log(`📁 BOB Viewer: http://localhost:${PORT}/`);
  console.log(`📁 FAM Viewer: http://localhost:${PORT}/fam`);
  console.log(`\nInstructions for FAM viewer:`);
  console.log(`1. Open http://localhost:${PORT}/fam in your browser`);
  console.log(`2. Select a FAM file from the dropdown or upload a .bin/.raw file`);
  console.log(`3. Use Zoom controls (2x-8x) to see small images clearly`);
  console.log(`4. Click on the canvas where an image starts`);
  console.log(`5. Set the image dimensions (default 128×128)`);
  console.log(`6. Click "Mark Image" to record the offset and dimensions`);
  console.log(`7. Use large offset controls (supports up to 10MB offsets)`);
  console.log(`8. View marked images in the list with their file offsets`);
  console.log(`9. Click "Save JSON" to save to server or "Download JSON" for file`);
  console.log(`10. JSON document tracks: name, startOffset (bytes), width, height`);
  console.log(`\nExample: FAM_1 frame at offset 456, 128×128 pixels`);
  console.log(`\nPress Ctrl+C to stop\n`);
});
