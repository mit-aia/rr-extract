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

// Serve the HTML interface
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'bob-viewer.html'));
});

// Store saved ratios
const savedRatios = [];
const RATIOS_FILE = path.join(__dirname, 'saved-ratios.json');

// Load saved ratios if they exist
if (fs.existsSync(RATIOS_FILE)) {
    try {
        const data = fs.readFileSync(RATIOS_FILE, 'utf8');
        const loaded = JSON.parse(data);
        savedRatios.push(...loaded);
        console.log(`📁 Loaded ${loaded.length} saved ratios from ${RATIOS_FILE}`);
    } catch (e) {
        console.log('⚠️  Could not load saved ratios');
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

// Start server
app.listen(PORT, () => {
    console.log(`\n🌐 BOB Horizon Viewer Server running at http://localhost:${PORT}`);
    console.log(`\n📁 Serving raw BOB files from: dump/IMAGES/`);
    console.log(`\nInstructions:`);
    console.log(`1. Open http://localhost:${PORT} in your browser`);
    console.log(`2. Select a BOB file from the dropdown`);
    console.log(`3. Use sliders to test different aspect ratios`);
    console.log(`4. The canvas will redraw all ${'230,400'.cyan} pixels in real-time`);
    console.log(`5. Click "Save This Ratio" when you find the correct dimensions`);
    console.log(`\nPress Ctrl+C to stop\n`);
});
