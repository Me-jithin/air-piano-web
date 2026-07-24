# 🎹 AeroKeys — WebCam Air Piano

> **Touch-Free Virtual Piano Powered by MediaPipe Hand Tracking & Tone.js Web Audio Synthesis**

---

## 📌 Overview

**AeroKeys (Air Piano)** is a modern, high-performance web application that turns any webcam into an interactive spatial air piano. By leveraging Google MediaPipe Hand Landmark Tracking and Tone.js sound synthesis, AeroKeys tracks 21 3D hand joints in real time to trigger natural piano notes, chords, and velocity-sensitive dynamics—**completely touch-free without physical instruments or hardware controllers**.

---

## ✨ Features & Highlights

- 🖐️ **Dual-Hand 21-Landmark Tracking**: Tracks left (Cyan) and right (Magenta) hands independently with sub-millisecond precision.
- 🎹 **Salamander Grand Piano Soundfont**: High-fidelity sampled audio with automatic fallback to a customizable Web Audio Synthesizer (Triangle, Sine, Sawtooth, Square waveforms).
- 🔊 **Dynamic Velocity Sensitivity**: Calculates finger vertical depth and push velocity to control note volume and attack dynamically.
- 🎼 **Integrated Melody Composer & Piano Roll**: Record compositions in real-time, replay them with a scrolling visualizer grid, and export audio sequences to standard `.json` format.
- 🎛️ **Spatial Calibration Controls**: Live adjustment sliders for keyboard vertical height, scale, octave range (C3–F6), and ADSR envelope parameters.
- ⚡ **Zero Installation Required**: Runs entirely client-side in any modern WebGL/WebRTC enabled browser.

---

## 🏗️ System Architecture & Landmark Engine

```mermaid
flowchart TD
    A[Webcam Video Stream] --> B[MediaPipe Hands Engine]
    B --> C[Extract 21 3D Hand Landmarks per Hand]
    
    C --> D[Index Fingertip Landmark #8 & Wrist #0]
    D --> E{Crosses Trigger Boundary?}
    
    E -- Yes --> F[Calculate Vertical Depth Velocity]
    F --> G[Tone.js Audio Engine Trigger\nSalamander Grand Piano / Synth]
    G --> H[Render Canvas Skeleton & Key Illumination]
    
    E -- No --> I[Note Off Release Signal]
```

### Hand Landmark Mapping

```
     8 (Index Tip)  ← Primary Trigger Node
     |
     7
     |
     6
     |
     5 (Index MCP)
     |
     0 (Wrist Base)
```

- **Trigger Landmark**: Index Fingertip (Landmark `#8`).
- **Velocity Calculation**: $V = \frac{\Delta y_{fused}}{\Delta t}$ measured relative to key boundary penetration depth.

---

## 🚀 Quickstart: Running Locally

Because browsers enforce strict Security Policy (CORS) on webcam feeds, **run a local HTTP server** instead of opening the HTML file directly (`file://`).

### Option 1: Python HTTP Server (Recommended)
```bash
# 1. Open terminal in the project directory
cd c:/Users/JITHIIN/Downloads/air-piano-web

# 2. Start Python server
python -m http.server 8000
```
👉 Open **`http://localhost:8000`** in Google Chrome, Microsoft Edge, or Brave.

### Option 2: Node.js `npx http-server`
```bash
npx http-server -p 8000
```

---

## 🎮 How to Play & Controls

### 1. Positioning
- Stand or sit **2 to 4 feet** in front of your webcam in a well-lit area.
- Position your hands above the on-screen **Keyboard Overlay**.

### 2. Playing Notes
- Hover your index finger above the **Cyan Dashed Trigger Boundary**.
- Dip your **Index Fingertip (glowing orb landmark #8)** downward into a piano key box to trigger the note.
- Pushing deeper into the key increases volume (velocity).
- Lift your finger above the dashed line to release the note.

### 3. Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| **`Space`** | Start / Stop Melody Recording Playback |
| **`R`** | Toggle Real-time Sequence Recorder |
| **`Esc`** | Stop Playback & Reset Audio |
| **`Left Arrow` / `Right Arrow`** | Shift Octave Range (C3-F4, C4-F5, C5-F6) |

---

## 📁 Repository Structure

```
air-piano-web/
├── index.html          # Application structure & UI dashboard
├── app.js              # MediaPipe Hand Tracking & Tone.js audio pipeline logic
├── styles.css          # Modern glassmorphism UI design system
├── piano_bg.png        # Ambient UI background graphics
├── piano_graphic.png   # Key visualization graphic assets
├── README.md           # Documentation & Architecture Overview
└── .gitignore          # Git exclusion rules
```

---

## 📜 License
MIT License — Open Source for educational and creative applications.
