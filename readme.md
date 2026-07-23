# AeroKeys - Interactive Air Piano

AeroKeys is a premium, web-based virtual air piano. Using Google MediaPipe Hand Tracking and the Tone.js sound synthesis library, it translates your finger movements in front of your webcam into beautiful piano chords and melodies—completely touch-free.

---

## ⚡ Quick Start: Running the App

Modern web browsers enforce strict security policies regarding camera access. To play, you **must run a local server**. Opening the HTML file directly (`file://...`) will cause webcam permission errors.

Follow these simple steps to run the application:

### Option 1: Using Python (Recommended)
1. Open PowerShell or Command Prompt.
2. Navigate to this directory:
   ```powershell
   cd C:\Users\JITHIIN\.gemini\antigravity\scratch\air-piano
   ```
3. Start Python's built-in web server:
   ```powershell
   python -m http.server 8000
   ```
4. Open Google Chrome or Microsoft Edge and navigate to:
   ```
   http://localhost:8000
   ```

### Option 2: Using Node.js / NPM
1. Open PowerShell or Command Prompt.
2. Run http-server directly using npx:
   ```powershell
   npx http-server -p 8000 C:\Users\JITHIIN\.gemini\antigravity\scratch\air-piano
   ```
3. Open your browser and go to `http://localhost:8000`.

---

## 🎹 How to Play and Calibrate

1. **Splash Screen Load**: When the page loads, the app will request camera permissions and fetch the **Salamander Grand Piano** soundfont. If you are offline or loading fails, it will automatically fall back to the built-in **Synthesizer Engine** so you can play immediately.
2. **Start experience**: Click **START EXPERIENCE** to open the main dashboard.
3. **Webcam Alignment**: 
   - Position yourself 2 to 4 feet in front of the webcam.
   - You will see a mirrored reflection of yourself with a **cyan** (left hand) or **magenta** (right hand) skeletal overlay.
   - Look at the **cyan dashed line** labeled `KEYBOARD TRIGGER SURFACE`. This is your trigger boundary.
4. **Triggering Notes**: 
   - Hover your hands above the keyboard overlay. 
   - **Dip your index fingertip (landmark #8 - highlighted as a glowing orb)** below the trigger line into a piano key's bounding box.
   - Once your index finger enters a key, the sound is triggered (Note On).
   - How far down you push into the key determines the **velocity (volume)** of the note—pushing deeper produces a louder sound.
   - Lift your index finger back above the dashed line to release the note (Note Off).
5. **Moving Between Keys**: Slide your finger left or right. As you exit one key and enter another, the app will automatically release the previous note and trigger the new one. Both hands can be tracked simultaneously, enabling two-note chords!
6. **Calibration Sliders**:
   - **Keyboard Vertical Position**: If the keys are too high or low on your camera feed, adjust this slider to reposition the overlay.
   - **Keyboard Height Scale**: Shrink or stretch the keys vertically to match your hand size/movement range.

---

## 🎵 Control Panel & Keyboard Shortcuts

- **Octave Selectors**: Click the UI buttons or use the **Left/Right Arrow Keys** to shift the keyboard up or down (C3-F4, C4-F5, C5-F6) to access different pitch ranges.
- **Audio Engine Toggle**: Toggle between the realistic Grand Piano and a retro Synthesizer Pluck.
- **Synthesizer Controls**: Fine-tune the fallback synth's waveform (Triangle, Sine, Sawtooth, Square) and ADSR envelope parameters (Attack and Release speeds).
- **Melody Composer (Sequencer)**:
  - **Record (Key: R)**: Starts/stops recording your notes with timestamps.
  - **Play (Key: Space)**: Replays your composition on a scrolling grid (Piano Roll).
  - **Stop (Key: Esc)**: Stops playback.
  - **Export JSON**: Downloads your composition as a JSON file, capturing note names, timings, and velocities.
