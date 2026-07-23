# Air Piano — Implementation Plan

## Overview
A browser-based Air Piano where users move their hands over a webcam feed to play piano notes.
MediaPipe Hands maps finger X-position → piano key, Y-position → note velocity/volume.

## Stack
- **HTML/CSS/JS** — Single-file app, no build step needed
- **MediaPipe Hands** — CDN, real-time hand landmark tracking
- **Tone.js** — CDN, Salamander piano samples (real piano sounds from a CDN)
- **Web Audio API** — underlying audio engine

## Features
1. **Piano Keyboard UI** — 2 octaves (C3–B4), white & black keys rendered in CSS
2. **Real Piano Sounds** — Tone.js Salamander Grand Piano samples loaded from CDN
3. **Webcam + MediaPipe** — Live hand tracking overlay canvas
4. **Key Mapping** — Index fingertip X → key, Y → velocity (0.2–1.0)
5. **Visual Feedback** — Highlighted key when played, ripple animation
6. **Ghost Cursor** — Floating dot following fingertip on screen
7. **HUD** — Current note name, velocity bar, FPS counter
8. **Controls** — Start/Stop camera, octave shift, sustain toggle

## Files
- `index.html` — Everything in one file
