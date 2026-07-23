/**
 * AeroKeys - Air Piano Application Logic
 * Integrates MediaPipe Hands, Tone.js Sampler, Canvas Overlay, and Sequencer
 */

// --- Global App State ---
const state = {
  audioInitialized: false,
  webcamActive: false,
  trackingActive: false,
  
  // Audio Engine Settings
  audioEngine: 'sampler', // 'sampler' or 'synth'
  masterVolume: 0.8,      // 0 to 1
  octaveOffset: 4,        // Default base C4
  samplerLoaded: false,
  
  // Keyboard Calibration (percentage of canvas height)
  kbYPercent: 60,         // Vertical position of keyboard top
  kbHPercent: 30,         // Height of keyboard
  
  // Synth Settings
  synthWave: 'triangle',
  synthAttack: 0.01,      // seconds
  synthRelease: 0.8,     // seconds

  // Hand Tracker Play States (indexed by 'Left' or 'Right')
  handStates: {
    Left: { currentNote: null, tracking: false, lastActiveTime: 0 },
    Right: { currentNote: null, tracking: false, lastActiveTime: 0 }
  },

  // Sequencer / Recorder State
  recorder: {
    isRecording: false,
    isPlaying: false,
    startTime: 0,
    notes: [],            // List of recorded note events: { note, time, duration, velocity }
    activeNoteTriggers: {}, // Tracks notes currently being recorded for duration mapping
    playheadTime: 0,      // Current playback progress (sec)
    duration: 0           // Length of full recorded sequence (sec)
  }
};

// --- UI Elements ---
const DOM = {
  splash: document.getElementById('splash-screen'),
  btnStart: document.getElementById('btn-start'),
  loaderProgress: document.getElementById('loader-progress'),
  loaderStatus: document.getElementById('loader-status'),
  appContainer: document.getElementById('app-container'),
  
  // Statuses
  statusCamera: document.getElementById('status-camera'),
  statusTracking: document.getElementById('status-tracking'),
  statusAudio: document.getElementById('status-audio'),
  
  // Control Panel
  engineSampler: document.getElementById('engine-sampler'),
  engineSynth: document.getElementById('engine-synth'),
  sliderVolume: document.getElementById('slider-volume'),
  volumeVal: document.getElementById('volume-val'),
  octaveDown: document.getElementById('octave-down'),
  octaveUp: document.getElementById('octave-up'),
  currentOctave: document.getElementById('current-octave'),
  sliderKbY: document.getElementById('slider-kb-y'),
  kbYVal: document.getElementById('kb-y-val'),
  sliderKbH: document.getElementById('slider-kb-h'),
  kbHVal: document.getElementById('kb-h-val'),
  
  // Synth Settings Panel
  synthSettingsPanel: document.getElementById('synth-settings'),
  synthWave: document.getElementById('synth-wave'),
  sliderAttack: document.getElementById('slider-attack'),
  attackVal: document.getElementById('attack-val'),
  sliderRelease: document.getElementById('slider-release'),
  releaseVal: document.getElementById('release-val'),
  
  // Camera Elements
  video: document.getElementById('webcam'),
  canvas: document.getElementById('camera-canvas'),
  cameraPrompt: document.getElementById('camera-prompt'),
  
  // Composer Elements
  recorderStatus: document.getElementById('recorder-status'),
  btnRecord: document.getElementById('btn-record'),
  btnPlaySeq: document.getElementById('btn-play-sequence'),
  btnStopSeq: document.getElementById('btn-stop-sequence'),
  btnClearSeq: document.getElementById('btn-clear-sequence'),
  btnExportSeq: document.getElementById('btn-export-sequence'),
  pianoRollNotes: document.getElementById('piano-roll-notes'),
  pianoRollEmpty: document.getElementById('piano-roll-empty'),
  playhead: document.getElementById('playhead')
};

// --- Keyboard Layout Configuration ---
// Scale defined starting at C (11 white keys, 7 black keys)
// White keys range: C, D, E, F, G, A, B, C, D, E, F
// Black keys: C#, D#, F#, G#, A#, C#, D#
const whiteKeyOffsets = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17]; // semitones relative to base C
const whiteKeyNames = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C', 'D', 'E', 'F'];
const whiteKeyOctaveOffsets = [0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1];

// Black keys: relative white key index (0-indexed) they sit to the right of
const blackKeyConfigs = [
  { leftWhiteIndex: 0, label: 'C#', semitoneOffset: 1, octaveOffset: 0 },
  { leftWhiteIndex: 1, label: 'D#', semitoneOffset: 3, octaveOffset: 0 },
  { leftWhiteIndex: 3, label: 'F#', semitoneOffset: 6, octaveOffset: 0 },
  { leftWhiteIndex: 4, label: 'G#', semitoneOffset: 8, octaveOffset: 0 },
  { leftWhiteIndex: 5, label: 'A#', semitoneOffset: 10, octaveOffset: 0 },
  { leftWhiteIndex: 7, label: 'C#', semitoneOffset: 13, octaveOffset: 1 },
  { leftWhiteIndex: 8, label: 'D#', semitoneOffset: 15, octaveOffset: 1 }
];

let keysLayout = {};

// --- Audio Engine Setup ---
// Safe global declarations. Tone nodes will be initialized dynamically 
// inside functions to prevent script execution block if CDN is blocked/slow.
let mainVolumeNode = null;
let synth = null;
let sampler = null;
let isAudioActive = false;

// Loader states
let webcamLoaded = false;
let audioLoaded = false;

function checkLoadingComplete() {
  if (webcamLoaded && audioLoaded) {
    setLoaderProgress(100, "AeroKeys Ready!");
    DOM.btnStart.disabled = false;
  }
}

// Audio activation gate
async function initAudio() {
  if (state.audioInitialized) return;
  
  if (typeof Tone !== 'undefined') {
    await Tone.start();
    
    if (!mainVolumeNode) {
      mainVolumeNode = new Tone.Volume(Tone.gainToDb(state.masterVolume)).toDestination();
    }
    
    if (!synth) {
      synth = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: state.synthWave },
        envelope: {
          attack: state.synthAttack,
          decay: 0.3,
          sustain: 0.1,
          release: state.synthRelease
        }
      }).connect(mainVolumeNode);
    }
  }
  
  state.audioInitialized = true;
  updateAudioStatus('active');
}

function updateAudioStatus(status) {
  const badge = DOM.statusAudio;
  const ind = badge.querySelector('.status-indicator');
  const txt = badge.querySelector('.status-text');
  
  ind.className = 'status-indicator';
  if (status === 'active') {
    ind.classList.add('green');
    txt.textContent = 'Audio: Engine Ready';
  } else if (status === 'loading') {
    ind.classList.add('yellow');
    txt.textContent = 'Audio: Loading Samples...';
  } else {
    ind.classList.add('red');
    txt.textContent = 'Audio: Standby';
  }
}

function setupSampler() {
  try {
    updateAudioStatus('loading');
    
    if (typeof Tone === 'undefined') {
      throw new Error("Tone.js library failed to load.");
    }
    
    if (!mainVolumeNode) {
      mainVolumeNode = new Tone.Volume(Tone.gainToDb(state.masterVolume)).toDestination();
    }
    
    // Salamander Grand Piano Samples
    // Selecting a subset to speed up download. Tone.js pitches the rest automatically.
    sampler = new Tone.Sampler({
      urls: {
        A0: "A0.mp3",
        C1: "C1.mp3",
        "D#1": "Dsharp1.mp3",
        "F#1": "Fsharp1.mp3",
        A1: "A1.mp3",
        C2: "C2.mp3",
        "D#2": "Dsharp2.mp3",
        "F#2": "Fsharp2.mp3",
        A2: "A2.mp3",
        C3: "C3.mp3",
        "D#3": "Dsharp3.mp3",
        "F#3": "Fsharp3.mp3",
        A3: "A3.mp3",
        C4: "C4.mp3",
        "D#4": "Dsharp4.mp3",
        "F#4": "Fsharp4.mp3",
        A4: "A4.mp3",
        C5: "C5.mp3",
        "D#5": "Dsharp5.mp3",
        "F#5": "Fsharp5.mp3",
        A5: "A5.mp3",
        C6: "C6.mp3",
        "D#6": "Dsharp6.mp3",
        "F#6": "Fsharp6.mp3",
        A6: "A6.mp3"
      },
      release: 1.2,
      baseUrl: "https://tonejs.github.io/audio/salamander/",
      onload: () => {
        state.samplerLoaded = true;
        audioLoaded = true;
        updateAudioStatus('active');
        setLoaderProgress(90, "Piano sounds loaded!");
        checkLoadingComplete();
      },
      onerror: (err) => {
        console.warn("Could not load Salamander Grand Piano samples from CDN. Falling back to Synthesizer.", err);
        state.samplerLoaded = false;
        audioLoaded = true;
        state.audioEngine = 'synth';
        // Sync UI
        DOM.engineSampler.classList.remove('active');
        DOM.engineSynth.classList.add('active');
        DOM.synthSettingsPanel.classList.remove('hidden');
        updateAudioStatus('active');
        setLoaderProgress(90, "Synth sounds loaded (fallback)!");
        checkLoadingComplete();
      }
    }).connect(mainVolumeNode);
  } catch (err) {
    console.error("Audio engine setup failed:", err);
    audioLoaded = true;
    state.samplerLoaded = false;
    state.audioEngine = 'synth';
    updateAudioStatus('failed');
    setLoaderProgress(90, "Audio engine offline.");
    checkLoadingComplete();
  }
}

// Trigger Note On
function playNote(note, velocity = 0.8, time = undefined) {
  if (!state.audioInitialized) return;
  
  const triggerTime = time || Tone.now();
  
  if (state.audioEngine === 'sampler' && state.samplerLoaded) {
    try {
      sampler.triggerAttack(note, triggerTime, velocity);
    } catch(e) {
      synth.triggerAttack(note, triggerTime, velocity);
    }
  } else {
    synth.triggerAttack(note, triggerTime, velocity);
  }
  
  // Record Event
  if (state.recorder.isRecording) {
    const elapsed = triggerTime - state.recorder.startTime;
    state.recorder.activeNoteTriggers[note] = {
      note: note,
      startTime: elapsed,
      velocity: velocity
    };
  }
}

// Trigger Note Off
function releaseNote(note, time = undefined) {
  if (!state.audioInitialized) return;
  
  const triggerTime = time || Tone.now();
  
  if (state.audioEngine === 'sampler' && state.samplerLoaded) {
    try {
      sampler.triggerRelease(note, triggerTime);
    } catch(e) {
      synth.triggerRelease(note, triggerTime);
    }
  } else {
    synth.triggerRelease(note, triggerTime);
  }
  
  // Record Release
  if (state.recorder.isRecording && state.recorder.activeNoteTriggers[note]) {
    const elapsed = triggerTime - state.recorder.startTime;
    const noteStartEvent = state.recorder.activeNoteTriggers[note];
    const duration = elapsed - noteStartEvent.startTime;
    
    // Add completed note to track (only if duration > 0.05 seconds to filter glitches)
    if (duration > 0.05) {
      state.recorder.notes.push({
        note: noteStartEvent.note,
        time: noteStartEvent.startTime,
        duration: duration,
        velocity: noteStartEvent.velocity
      });
      updatePianoRoll();
    }
    
    delete state.recorder.activeNoteTriggers[note];
  }
}

// --- Keyboard Layout & Labeled Notes (DOM-based) ---
function calculateKeyboardLayout() {
  const kbContainer = document.getElementById('html-keyboard');
  if (kbContainer) {
    kbContainer.style.top = `${state.kbYPercent}%`;
    kbContainer.style.height = `${state.kbHPercent}%`;
  }
  updateKeyboardNoteNames();
}

function updateKeyboardNoteNames() {
  const keys = document.querySelectorAll('.piano-key');
  keys.forEach(key => {
    const baseNote = key.getAttribute('data-note');
    const match = baseNote.match(/^([A-G]#?)(-?\d+)$/);
    if (match) {
      const pitch = match[1];
      const originalOctave = parseInt(match[2]);
      
      const octaveShift = state.octaveOffset - 4;
      const targetOctave = originalOctave + octaveShift;
      const targetNote = `${pitch}${targetOctave}`;
      
      key.setAttribute('data-target-note', targetNote);
      const span = key.querySelector('.key-label');
      if (span) {
        span.textContent = targetNote;
      }
    }
  });
}

// Draw Keyboard Surface line boundary overlay on Canvas
function drawKeyboard(ctx) {
  const canvas = DOM.canvas;
  const kbY = (state.kbYPercent / 100) * canvas.height;
  
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.moveTo(0, kbY);
  ctx.lineTo(canvas.width, kbY);
  ctx.stroke();
  ctx.setLineDash([]); // Reset line dash
  
  // Boundary helper label
  ctx.fillStyle = 'rgba(0, 240, 255, 0.8)';
  ctx.font = '700 10px "Outfit"';
  ctx.textAlign = 'left';
  ctx.fillText('KEYBOARD TRIGGER SURFACE (DIP BELOW TO PLAY)', 15, kbY - 8);
  ctx.restore();
}

// Utility to retrieve CSS variables color string
function varColor(name) {
  if (name === 'cyan') return '#00f0ff';
  if (name === 'magenta') return '#ff007f';
  return '#ffffff';
}

// --- MediaPipe Hand Tracking Interface ---
let handsTracker = null;
let cameraHelper = null;

function initHandTracking() {
  try {
    setLoaderProgress(20, "Loading MediaPipe AI model...");
    
    if (typeof Hands === 'undefined' || typeof Camera === 'undefined') {
      throw new Error("MediaPipe library failed to load.");
    }
    
    handsTracker = new Hands({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
    });
    
    handsTracker.setOptions({
      maxNumHands: 2,
      modelComplexity: 1,
      minDetectionConfidence: 0.6,
      minTrackingConfidence: 0.6
    });
    
    handsTracker.onResults(onHandResults);
    
    // Setup Camera loop
    setLoaderProgress(50, "Requesting webcam stream...");
    cameraHelper = new Camera(DOM.video, {
      onFrame: async () => {
        if (state.trackingActive) {
          await handsTracker.send({ image: DOM.video });
        }
      },
      width: 640,
      height: 480
    });

    cameraHelper.start()
      .then(() => {
        state.webcamActive = true;
        webcamLoaded = true;
        updateCameraStatus('ready');
        setLoaderProgress(60, "Camera online!");
        checkLoadingComplete();
      })
      .catch(err => {
        console.error("Camera access failed", err);
        webcamLoaded = true;
        updateCameraStatus('failed');
        setLoaderProgress(60, "Camera blocked.");
        DOM.cameraPrompt.innerHTML = `
          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="prompt-icon red">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
          </svg>
          <p class="red">Webcam access denied. Please allow camera permissions and reload.</p>
        `;
        checkLoadingComplete();
      });
  } catch (err) {
    console.error("Hand tracking startup failed:", err);
    webcamLoaded = true;
    updateCameraStatus('failed');
    setLoaderProgress(60, "Hand tracking offline.");
    DOM.cameraPrompt.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="prompt-icon red">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
      </svg>
      <p class="red">Could not initialize hand tracking. Mouse click fallback enabled.</p>
    `;
    checkLoadingComplete();
  }
}

function updateCameraStatus(status) {
  const badge = DOM.statusCamera;
  const ind = badge.querySelector('.status-indicator');
  const txt = badge.querySelector('.status-text');
  
  ind.className = 'status-indicator';
  if (status === 'ready') {
    ind.classList.add('green');
    txt.textContent = 'Webcam: Online';
    DOM.cameraPrompt.classList.add('hidden');
  } else if (status === 'failed') {
    ind.classList.add('red');
    txt.textContent = 'Webcam: Blocked';
  } else {
    ind.classList.add('yellow');
    txt.textContent = 'Webcam: Standby';
  }
}

function updateTrackingStatus(status) {
  const badge = DOM.statusTracking;
  const ind = badge.querySelector('.status-indicator');
  const txt = badge.querySelector('.status-text');
  
  ind.className = 'status-indicator';
  if (status === 'active') {
    ind.classList.add('green');
    txt.textContent = 'Tracking: Active';
  } else {
    ind.classList.add('yellow');
    txt.textContent = 'Tracking: Idle';
  }
}

// MediaPipe Results Processing Callback
function onHandResults(results) {
  const canvas = DOM.canvas;
  const ctx = canvas.getContext('2d');
  
  // Clear canvas
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  
  // 1. Draw mirrored webcam feed background
  ctx.save();
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  if (results.image) {
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
  }
  ctx.restore();
  
  // Mark all hands as inactive initially
  state.handStates.Left.tracking = false;
  state.handStates.Right.tracking = false;
  
  let activeHandLabels = [];
  
  // 2. Process Hand Tracking Data
  if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
    state.trackingActive = true;
    updateTrackingStatus('active');
    
    for (let i = 0; i < results.multiHandLandmarks.length; i++) {
      const landmarks = results.multiHandLandmarks[i];
      const handedness = results.multiHandedness[i];
      // MediaPipe handedness is mirrored, so we swap Left/Right labels to match mirrored display!
      const handLabel = handedness.label === 'Left' ? 'Right' : 'Left';
      activeHandLabels.push(handLabel);
      
      const handState = state.handStates[handLabel];
      handState.tracking = true;
      handState.lastActiveTime = Date.now();
      
      const color = handLabel === 'Left' ? varColor('cyan') : varColor('magenta');
      
      // Draw Hand skeleton joints
      drawHandSkeleton(ctx, landmarks, color);
      
      // Landmark #8 is the Index Fingertip
      const tip = landmarks[8];
      
      // Map normalized coordinates to mirrored canvas coordinates
      const xCanvas = (1 - tip.x) * canvas.width;
      const yCanvas = tip.y * canvas.height;
      
      // Draw glowing Index fingertip
      drawGlowingFingertip(ctx, xCanvas, yCanvas, color);
      
      // Draw vertical alignment laser line to keyboard
      drawAlignmentLaser(ctx, xCanvas, yCanvas, color);
      
      // Perform Hit Testing using document.elementFromPoint
      const rect = canvas.getBoundingClientRect();
      const clientX = rect.left + (1 - tip.x) * rect.width;
      const clientY = rect.top + tip.y * rect.height;
      
      const element = document.elementFromPoint(clientX, clientY);
      const keyEl = element ? element.closest('.piano-key') : null;
      
      if (keyEl) {
        const note = keyEl.getAttribute('data-target-note');
        
        // Calculate velocity based on depth inside the key element (0.3 to 1.0)
        const keyRect = keyEl.getBoundingClientRect();
        const relativeDepth = (clientY - keyRect.top) / keyRect.height;
        const velocity = 0.3 + 0.7 * Math.max(0, Math.min(1, relativeDepth));
        
        // Audio Trigger Gate
        if (handState.currentNote === null) {
          playNote(note, velocity);
          handState.currentNote = note;
        } else if (handState.currentNote !== note) {
          releaseNote(handState.currentNote);
          playNote(note, velocity);
          handState.currentNote = note;
        }
      } else {
        // Fingertip is above or outside keyboard bounds
        if (handState.currentNote !== null) {
          releaseNote(handState.currentNote);
          handState.currentNote = null;
        }
      }
    }
  } else {
    // No hands tracked
    updateTrackingStatus('idle');
  }
  
  // Clean up any notes from hands that vanished or stopped tracking
  for (let label in state.handStates) {
    if (!activeHandLabels.includes(label)) {
      const handState = state.handStates[label];
      if (handState.currentNote !== null) {
        releaseNote(handState.currentNote);
        handState.currentNote = null;
      }
    }
  }
  
  // 3. Update HTML Keyboard active visual styles
  const activeLeft = state.handStates.Left.currentNote;
  const activeRight = state.handStates.Right.currentNote;
  
  const domKeys = document.querySelectorAll('.piano-key');
  domKeys.forEach(key => {
    const keyNote = key.getAttribute('data-target-note');
    const isLeftPlaying = (activeLeft !== null && keyNote === activeLeft);
    const isRightPlaying = (activeRight !== null && keyNote === activeRight);
    
    if (isLeftPlaying) {
      key.classList.add('active');
    } else {
      key.classList.remove('active');
    }
    
    if (isRightPlaying) {
      key.classList.add('active-magenta');
    } else {
      key.classList.remove('active-magenta');
    }
  });
  
  // 4. Draw Piano Trigger line on top of canvas
  drawKeyboard(ctx);
  
  // 5. Update timeline playback head indicator if playing sequence
  if (state.recorder.isPlaying) {
    updatePlayhead();
  }
}

// Draw skeleton line connections
function drawHandSkeleton(ctx, landmarks, color) {
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 4;
  
  const connections = [
    [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
    [0, 5], [5, 6], [6, 7], [7, 8], // Index
    [5, 9], [9, 10], [10, 11], [11, 12], // Middle
    [9, 13], [13, 14], [14, 15], [15, 16], // Ring
    [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
    [0, 17] // Wrist base
  ];
  
  // Draw bones
  for (let connection of connections) {
    const pt1 = landmarks[connection[0]];
    const pt2 = landmarks[connection[1]];
    
    ctx.beginPath();
    ctx.moveTo((1 - pt1.x) * ctx.canvas.width, pt1.y * ctx.canvas.height);
    ctx.lineTo((1 - pt2.x) * ctx.canvas.width, pt2.y * ctx.canvas.height);
    ctx.stroke();
  }
  
  // Draw joint nodes
  ctx.fillStyle = '#ffffff';
  ctx.shadowBlur = 0;
  for (let lm of landmarks) {
    ctx.beginPath();
    ctx.arc((1 - lm.x) * ctx.canvas.width, lm.y * ctx.canvas.height, 4, 0, 2 * Math.PI);
    ctx.fill();
  }
  
  ctx.restore();
}

// Glowing fingertip orb
function drawGlowingFingertip(ctx, x, y, color) {
  ctx.save();
  
  // Inner white center
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = color;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.arc(x, y, 9, 0, 2 * Math.PI);
  ctx.fill();
  
  // Outer gradient halo
  const grad = ctx.createRadialGradient(x, y, 8, x, y, 22);
  grad.addColorStop(0, color + '77'); // Transparent hex alpha
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x, y, 22, 0, 2 * Math.PI);
  ctx.fill();
  
  ctx.restore();
}

// Laser line showing key alignment
function drawAlignmentLaser(ctx, x, y, color) {
  const kbY = (state.kbYPercent / 100) * ctx.canvas.height;
  
  if (y < kbY) {
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = color + '66'; // transparent
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x, kbY);
    ctx.stroke();
    
    // Tiny intersection dot on the keyboard surface
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, kbY, 3, 0, 2 * Math.PI);
    ctx.fill();
    
    ctx.restore();
  }
}

// --- Sequence Recorder & Timeline Roll ---
let playbackScheduler = null;

function toggleRecord() {
  if (!state.audioInitialized) return;
  
  if (state.recorder.isRecording) {
    // Stop recording
    state.recorder.isRecording = false;
    DOM.btnRecord.classList.remove('active');
    DOM.recorderStatus.className = 'recorder-badge idle';
    DOM.recorderStatus.textContent = 'Idle';
    
    // Set sequence total duration
    const elapsed = Tone.now() - state.recorder.startTime;
    state.recorder.duration = Math.max(elapsed, 1.0);
    
    // Release any notes currently recording
    for (let note in state.recorder.activeNoteTriggers) {
      const noteStartEvent = state.recorder.activeNoteTriggers[note];
      const duration = elapsed - noteStartEvent.startTime;
      if (duration > 0.05) {
        state.recorder.notes.push({
          note: note,
          time: noteStartEvent.startTime,
          duration: duration,
          velocity: noteStartEvent.velocity
        });
      }
    }
    state.recorder.activeNoteTriggers = {};
    
    // Sort notes chronologically
    state.recorder.notes.sort((a, b) => a.time - b.time);
    
    console.log("Recording stopped. Saved notes:", state.recorder.notes);
    updatePianoRoll();
    
    // Update button states
    if (state.recorder.notes.length > 0) {
      DOM.btnPlaySeq.disabled = false;
      DOM.btnClearSeq.disabled = false;
      DOM.btnExportSeq.disabled = false;
    }
  } else {
    // Start recording
    if (state.recorder.isPlaying) stopPlayback();
    
    state.recorder.notes = [];
    state.recorder.activeNoteTriggers = {};
    state.recorder.startTime = Tone.now();
    state.recorder.isRecording = true;
    
    DOM.btnRecord.classList.add('active');
    DOM.recorderStatus.className = 'recorder-badge recording';
    DOM.recorderStatus.textContent = 'Recording';
    DOM.pianoRollEmpty.classList.add('hidden');
    DOM.pianoRollNotes.innerHTML = '';
    
    DOM.btnPlaySeq.disabled = true;
    DOM.btnStopSeq.disabled = true;
    DOM.btnClearSeq.disabled = true;
    DOM.btnExportSeq.disabled = true;
  }
}

function startPlayback() {
  if (state.recorder.notes.length === 0 || state.recorder.isPlaying) return;
  
  state.recorder.isPlaying = true;
  DOM.recorderStatus.className = 'recorder-badge playing';
  DOM.recorderStatus.textContent = 'Playing';
  
  DOM.btnPlaySeq.disabled = true;
  DOM.btnStopSeq.disabled = false;
  DOM.btnRecord.disabled = true;
  DOM.playhead.classList.remove('hidden');
  
  const startTime = Tone.now();
  
  // Set up scheduling event timers for playback
  const events = state.recorder.notes;
  playbackScheduler = [];
  
  events.forEach(evt => {
    // Note trigger on
    const onId = Tone.Transport.schedule((time) => {
      // Trigger note on
      playNote(evt.note, evt.velocity, time);
      highlightNoteVisual(evt.time, true);
    }, startTime + evt.time);
    
    // Note release off
    const offId = Tone.Transport.schedule((time) => {
      releaseNote(evt.note, time);
      highlightNoteVisual(evt.time, false);
    }, startTime + evt.time + evt.duration);
    
    playbackScheduler.push(onId, offId);
  });
  
  // Schedule timeline end event
  const endId = Tone.Transport.schedule(() => {
    stopPlayback();
  }, startTime + state.recorder.duration);
  playbackScheduler.push(endId);
  
  // Transport playhead tracking timer
  state.recorder.startTime = startTime;
  Tone.Transport.start();
}

function stopPlayback() {
  if (!state.recorder.isPlaying) return;
  
  state.recorder.isPlaying = false;
  DOM.recorderStatus.className = 'recorder-badge idle';
  DOM.recorderStatus.textContent = 'Idle';
  
  DOM.btnPlaySeq.disabled = false;
  DOM.btnStopSeq.disabled = true;
  DOM.btnRecord.disabled = false;
  DOM.playhead.classList.add('hidden');
  
  // Clear transport events
  Tone.Transport.stop();
  if (playbackScheduler) {
    playbackScheduler.forEach(id => Tone.Transport.clear(id));
    playbackScheduler = null;
  }
  
  // Release any lingering synth nodes
  if (state.audioEngine === 'sampler' && state.samplerLoaded) {
    sampler.releaseAll();
  } else {
    synth.releaseAll();
  }
  
  // Reset note visualization highlights
  document.querySelectorAll('.sequencer-note').forEach(el => el.classList.remove('playing'));
}

function clearSequence() {
  stopPlayback();
  state.recorder.notes = [];
  state.recorder.duration = 0;
  DOM.pianoRollNotes.innerHTML = '';
  DOM.pianoRollEmpty.classList.remove('hidden');
  
  DOM.btnPlaySeq.disabled = true;
  DOM.btnClearSeq.disabled = true;
  DOM.btnExportSeq.disabled = true;
}

// Render recorded sequence notes in the scrollable timeline
function updatePianoRoll() {
  const container = DOM.pianoRollNotes;
  container.innerHTML = '';
  
  if (state.recorder.notes.length === 0) {
    DOM.pianoRollEmpty.classList.remove('hidden');
    return;
  }
  
  DOM.pianoRollEmpty.classList.add('hidden');
  
  const containerW = container.clientWidth || 600;
  const containerH = container.clientHeight || 150;
  const totalDur = state.recorder.duration;
  
  // Sort sequence to map pitches to horizontal lines
  // White keys midi range: 60 + semitones
  const minMidi = 60 + (state.octaveOffset - 4) * 12; // C
  const maxMidi = minMidi + 17; // F octave up
  const midiRange = maxMidi - minMidi;
  
  state.recorder.notes.forEach(note => {
    // Retrieve midi number to map vertical height
    const tempMidi = getMidiNumber(note.note);
    const relativePitch = (tempMidi - minMidi) / midiRange; // 0 to 1
    
    // Positions mapping
    const left = (note.time / totalDur) * 92 + 4; // leave 4% margin left/right
    const width = (note.duration / totalDur) * 92;
    const bottom = relativePitch * 75 + 12; // vertical position (12% margin)
    
    const noteEl = document.createElement('div');
    noteEl.className = 'sequencer-note';
    noteEl.id = `note-${note.time.toFixed(3)}`;
    noteEl.style.left = `${left}%`;
    noteEl.style.width = `${width}%`;
    noteEl.style.bottom = `${bottom}%`;
    container.appendChild(noteEl);
  });
}

function getMidiNumber(noteName) {
  // Parse note names (C4, D#5, etc.) to MIDI
  const noteMatch = noteName.match(/^([A-G]#?)(-?\d+)$/);
  if (!noteMatch) return 60;
  
  const pitch = noteMatch[1];
  const oct = parseInt(noteMatch[2]);
  
  const semitones = {
    'C': 0, 'C#': 1, 'D': 2, 'D#': 3, 'E': 4, 'F': 5, 
    'F#': 6, 'G': 7, 'G#': 8, 'A': 9, 'A#': 10, 'B': 11
  };
  
  return (oct + 1) * 12 + semitones[pitch];
}

// Highlight notes playing back
function highlightNoteVisual(timeKey, isPlaying) {
  const el = document.getElementById(`note-${timeKey.toFixed(3)}`);
  if (el) {
    if (isPlaying) {
      el.classList.add('playing');
    } else {
      el.classList.remove('playing');
    }
  }
}

// Update playback playhead
function updatePlayhead() {
  const elapsed = Tone.now() - state.recorder.startTime;
  const progress = elapsed / state.recorder.duration;
  
  if (progress >= 0 && progress <= 1) {
    DOM.playhead.style.left = `${progress * 92 + 4}%`;
  }
}

function exportSequence() {
  if (state.recorder.notes.length === 0) return;
  
  const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(state.recorder.notes, null, 2));
  const dlAnchorElem = document.createElement('a');
  dlAnchorElem.setAttribute("href", dataStr);
  dlAnchorElem.setAttribute("download", "aerokeys_composition.json");
  dlAnchorElem.click();
}

// --- Loading Dashboard controls ---
function setLoaderProgress(percent, statusText) {
  DOM.loaderProgress.style.width = `${percent}%`;
  DOM.loaderStatus.textContent = statusText;
}

// --- Interactive Events & Init ---
function registerEventListeners() {
  // Splash Start
  DOM.btnStart.addEventListener('click', async () => {
    DOM.splash.classList.add('hidden');
    DOM.appContainer.classList.remove('hidden');
    
    // Trigger Tone initialization on first gesture
    await initAudio();
    
    // Activate camera frame callbacks
    state.trackingActive = true;
    calculateKeyboardLayout();
  });
  
  // Sound source toggle
  DOM.engineSampler.addEventListener('click', () => {
    if (!state.samplerLoaded) return; // Prevent selection if sampler isn't loaded
    state.audioEngine = 'sampler';
    DOM.engineSampler.classList.add('active');
    DOM.engineSynth.classList.remove('active');
    DOM.synthSettingsPanel.classList.add('hidden');
  });
  
  DOM.engineSynth.addEventListener('click', () => {
    state.audioEngine = 'synth';
    DOM.engineSynth.classList.add('active');
    DOM.engineSampler.classList.remove('active');
    DOM.synthSettingsPanel.classList.remove('hidden');
  });
  
  // Volume Slider
  DOM.sliderVolume.addEventListener('input', (e) => {
    const val = parseInt(e.target.value);
    DOM.volumeVal.textContent = `${val}%`;
    state.masterVolume = val / 100;
    if (mainVolumeNode) {
      mainVolumeNode.volume.value = Tone.gainToDb(state.masterVolume);
    }
  });
  
  // Octaves
  DOM.octaveDown.addEventListener('click', () => {
    if (state.octaveOffset > 2) {
      state.octaveOffset--;
      updateOctaveDisplay();
    }
  });
  
  DOM.octaveUp.addEventListener('click', () => {
    if (state.octaveOffset < 6) {
      state.octaveOffset++;
      updateOctaveDisplay();
    }
  });
  
  // Keyboard Calibration Sliders
  DOM.sliderKbY.addEventListener('input', (e) => {
    state.kbYPercent = parseInt(e.target.value);
    DOM.kbYVal.textContent = `${state.kbYPercent}%`;
    calculateKeyboardLayout();
  });
  
  DOM.sliderKbH.addEventListener('input', (e) => {
    state.kbHPercent = parseInt(e.target.value);
    DOM.kbHVal.textContent = `${state.kbHPercent}%`;
    calculateKeyboardLayout();
  });
  
  // Fallback Synth Settings
  DOM.synthWave.addEventListener('change', (e) => {
    state.synthWave = e.target.value;
    if (synth) {
      synth.set({ oscillator: { type: state.synthWave } });
    }
  });
  
  DOM.sliderAttack.addEventListener('input', (e) => {
    const val = parseInt(e.target.value) / 100;
    DOM.attackVal.textContent = `${val.toFixed(2)}s`;
    state.synthAttack = val;
    if (synth) {
      synth.set({ envelope: { attack: state.synthAttack } });
    }
  });
  
  DOM.sliderRelease.addEventListener('input', (e) => {
    const val = parseInt(e.target.value) / 100;
    DOM.releaseVal.textContent = `${val.toFixed(2)}s`;
    state.synthRelease = val;
    if (synth) {
      synth.set({ envelope: { release: state.synthRelease } });
    }
  });
  
  // Sequencer control hooks
  DOM.btnRecord.addEventListener('click', toggleRecord);
  DOM.btnPlaySeq.addEventListener('click', startPlayback);
  DOM.btnStopSeq.addEventListener('click', stopPlayback);
  DOM.btnClearSeq.addEventListener('click', clearSequence);
  DOM.btnExportSeq.addEventListener('click', exportSequence);
  
  // Handle window resizing
  window.addEventListener('resize', () => {
    // Redraw keyboard to match new dimensions
    calculateKeyboardLayout();
    updatePianoRoll();
  });
  
  // Keyboard Shortcuts (Arrow keys, space, Esc, R)
  window.addEventListener('keydown', (e) => {
    if (DOM.splash.classList.contains('hidden') === false) return; // ignore on splash
    
    if (e.key === 'ArrowLeft') {
      DOM.octaveDown.click();
    } else if (e.key === 'ArrowRight') {
      DOM.octaveUp.click();
    } else if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (state.recorder.isPlaying) {
        stopPlayback();
      } else {
        startPlayback();
      }
    } else if (e.key === 'Escape') {
      stopPlayback();
    } else if (e.key === 'r' || e.key === 'R') {
      toggleRecord();
    }
  });

  // Pointer/Mouse events fallback for clicking keys directly on canvas
  let isMouseDown = false;
  let mouseActiveNote = null;
  
  DOM.canvas.addEventListener('mousedown', (e) => {
    if (!state.audioInitialized) return;
    isMouseDown = true;
    playNoteFromPointer(e);
  });
  
  DOM.canvas.addEventListener('mousemove', (e) => {
    if (!isMouseDown) return;
    playNoteFromPointer(e);
  });
  
  window.addEventListener('mouseup', () => {
    if (!isMouseDown) return;
    isMouseDown = false;
    if (mouseActiveNote) {
      releaseNote(mouseActiveNote);
      mouseActiveNote = null;
    }
    // Clear active classes
    const domKeys = document.querySelectorAll('.piano-key');
    domKeys.forEach(key => key.classList.remove('active', 'active-magenta'));
  });
  
  DOM.canvas.addEventListener('touchstart', (e) => {
    if (!state.audioInitialized) return;
    isMouseDown = true;
    playNoteFromPointer(e);
  }, { passive: true });
  
  DOM.canvas.addEventListener('touchmove', (e) => {
    if (!isMouseDown) return;
    playNoteFromPointer(e);
  }, { passive: true });
  
  window.addEventListener('touchend', () => {
    if (!isMouseDown) return;
    isMouseDown = false;
    if (mouseActiveNote) {
      releaseNote(mouseActiveNote);
      mouseActiveNote = null;
    }
    // Clear active classes
    const domKeys = document.querySelectorAll('.piano-key');
    domKeys.forEach(key => key.classList.remove('active', 'active-magenta'));
  });

  function playNoteFromPointer(e) {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    
    const element = document.elementFromPoint(clientX, clientY);
    const keyEl = element ? element.closest('.piano-key') : null;
    
    // Clear active classes before hitting new note
    const domKeys = document.querySelectorAll('.piano-key');
    domKeys.forEach(key => key.classList.remove('active', 'active-magenta'));
    
    if (keyEl) {
      const note = keyEl.getAttribute('data-target-note');
      
      const keyRect = keyEl.getBoundingClientRect();
      const relativeDepth = (clientY - keyRect.top) / keyRect.height;
      const velocity = 0.3 + 0.7 * Math.max(0, Math.min(1, relativeDepth));
      
      keyEl.classList.add('active'); // play left hand cyan visual glow
      
      if (mouseActiveNote === null) {
        playNote(note, velocity);
        mouseActiveNote = note;
      } else if (mouseActiveNote !== note) {
        releaseNote(mouseActiveNote);
        playNote(note, velocity);
        mouseActiveNote = note;
      }
    } else {
      if (mouseActiveNote !== null) {
        releaseNote(mouseActiveNote);
        mouseActiveNote = null;
      }
    }
  }
}

function updateOctaveDisplay() {
  const start = `C${state.octaveOffset}`;
  const end = `F${state.octaveOffset + 1}`;
  DOM.currentOctave.textContent = `${start} - ${end}`;
  calculateKeyboardLayout();
  updatePianoRoll();
}

function startApp() {
  // Init layout bounds
  calculateKeyboardLayout();
  registerEventListeners();
  
  // Render initial keyboard on black canvas
  const ctx = DOM.canvas.getContext('2d');
  ctx.fillStyle = '#070a13';
  ctx.fillRect(0, 0, DOM.canvas.width, DOM.canvas.height);
  drawKeyboard(ctx);
  
  // Start pipeline dependencies load
  setLoaderProgress(10, "Initializing systems...");
  initHandTracking();
  setupSampler();
}

// Start application loading
if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}
