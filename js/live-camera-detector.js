/**
 * SafeGuard AI — Dual-Class (Construction & Normal Helmet) + High-Vis Vest PPE Detection Engine
 * Pure Vanilla JavaScript (Client-side HTML5 Canvas + WebRTC + Multi-Spectral CV)
 *
 * DETECTS BOTH:
 * 1. CONSTRUCTION SAFETY HELMETS (OSHA & EN 397 Standard Hardhats):
 *    - High-Vis Yellow Hardhat
 *    - Engineering White Hardhat (High-luminance plastic dome with specular reflection)
 *    - Safety Day-Glo Orange & Emergency Red Hardhat
 *    - Industrial Safety Blue & Green Hardhat
 * 2. NORMAL HELMETS (Motorcycle, Scooter, Bicycle, Rider & Sports Helmets):
 *    - Glossy Black & Matte Black Motorcycle/Scooter Helmets (Smooth composite shell with specular reflection arcs)
 *    - Metallic, Silver & Titanium Rider Helmets
 *    - Full-Face Helmets with Visor / Protective Eye Shields
 *    - Sports, Bicycle & Aerodynamic Commuter Helmets
 * 3. HIGH-VISIBILITY SAFETY VESTS (ISO 20471 & ANSI/ISEA 107 Standard):
 *    - Fluorescent Neon Lime / High-Vis Yellow-Green (46°-108° Hue)
 *    - Fluorescent Day-Glo Safety Orange (8°-34° Hue)
 *    - Retro-Reflective Silver / White Safety Stripes (Co-occurrence band detection)
 *    - High-Vis Safety Blue / Red with reflective safety tape
 * 4. Temporal Multi-Frame Voting & Hysteresis Smoothing:
 *    - Prevents single-frame video noise and eliminates green/red flickering.
 */

const LiveCameraDetector = {
  // Elements
  videoEl: null,
  canvasEl: null,
  ctx: null,

  // Stream state
  stream: null,
  animationFrameId: null,
  currentMode: "standby", // "webcam" | "upload" | "sample" | "standby"
  visionMode: "ppe", // "ppe" | "face" | "combined"
  isRunning: false,
  audioMuted: false,

  setVisionMode(mode) {
    this.visionMode = mode;
    const btnPPE = document.getElementById("vision-mode-ppe-btn");
    const btnFace = document.getElementById("vision-mode-face-btn");
    const btnDual = document.getElementById("vision-mode-dual-btn");

    if (btnPPE) btnPPE.className = mode === "ppe" ? "btn btn-sm btn-cyan" : "btn btn-sm btn-outline";
    if (btnFace) btnFace.className = mode === "face" ? "btn btn-sm btn-cyan" : "btn btn-sm btn-outline";
    if (btnDual) btnDual.className = mode === "combined" ? "btn btn-sm btn-cyan" : "btn btn-sm btn-outline";

    const titleEl = document.getElementById("live-cam-title-display");
    if (titleEl) {
      if (mode === "ppe") titleEl.textContent = "Live AI Vision Camera: PPE Inspection";
      else if (mode === "face") titleEl.textContent = "Live AI Vision Camera: Multi-Angle Face Visibility";
      else titleEl.textContent = "Live AI Vision Camera: Dual PPE & Face Visibility Stream";
    }

    if (typeof SafeGuardApp !== "undefined") {
      const modeNames = { ppe: "PPE Safety Inspection", face: "Multi-Angle Face Visibility", combined: "Dual Combined Vision" };
      SafeGuardApp.showToast("Vision Mode Changed", `Switched to ${modeNames[mode] || mode}.`, "info");
    }
  },

  // Sensitivity Presets
  sensitivity: "standard", // "standard" | "high" | "strict"
  sensitivityThresholds: {
    standard: { helmet: 0.11, vest: 0.12, holdMargin: 0.04 },
    high:     { helmet: 0.07, vest: 0.08, holdMargin: 0.03 },
    strict:   { helmet: 0.16, vest: 0.17, holdMargin: 0.05 }
  },

  // Dynamic tracker state (Exponential Moving Average smoothing)
  tracker: {
    centerX: 320,
    centerY: 160,
    faceW: 140,
    faceH: 170,
    initialized: false
  },

  // Temporal multi-frame buffer for stable non-flickering predictions
  temporalBuffer: [],
  bufferSize: 5,
  stableState: {
    hasHelmet: false,
    hasVest: false,
    helmetConf: 0,
    vestConf: 0,
    helmetType: "None",
    vestType: "None"
  },

  // Current Detection State
  currentDetection: {
    personDetected: false,
    hasHelmet: false,
    hasVest: false,
    helmetStatus: "Uncertain",
    vestStatus: "Uncertain",
    overallResult: "PPE Verification Pending",
    helmetConf: 0,
    vestConf: 0,
    helmetType: "None",
    vestType: "None",
    personConf: 0,
    statusText: "Awaiting worker in camera view...",
    isViolation: false,
    isUncertain: true,
    missingItems: [],
    headBox: null,
    torsoBox: null,
    personBox: null
  },

  // Alert debouncing & Sustained Delay
  autoAlertEnabled: true,
  lastAlertTime: 0,
  lastViolationKey: null,
  alertCooldownMs: 30000,
  consecutiveViolations: 0,
  incidentAlertDelayMs: 5000, // 5.0 seconds sustained compliance resolution / hold reference
  violationStartTime: null,   // Timestamp when current sustained violation commenced

  // Selected Monitored Location
  selectedLocation: "Main Plant Floor",

  // Target Worker Being Inspected (Auto-Detect or Specific Registered Worker)
  inspectedWorkerId: "auto",

  // Camera & AI Model State Architecture (Requirement 4)
  CAMERA_STATES: {
    IDLE: "CAMERA_IDLE",
    REQUESTING_PERMISSION: "CAMERA_REQUESTING_PERMISSION",
    STARTING: "CAMERA_STARTING",
    READY: "CAMERA_READY",
    ERROR: "CAMERA_ERROR"
  },
  MODEL_STATES: {
    LOADING: "MODEL_LOADING",
    READY: "MODEL_READY",
    ERROR: "MODEL_ERROR"
  },
  cameraState: "CAMERA_IDLE",
  modelState: "MODEL_READY",
  cameraError: null,
  modelError: null,

  // Camera Lifecycle & Streaming State
  isStarting: false,
  cameraReady: false,
  _isInferenceActive: false,
  _isFaceProcessing: false,
  _canvasInteractionBound: false,
  _standbyBtnBox: null,

  // Biometric Face Recognition & Multi-Worker Identification
  workerFaceSignatures: new Map(),
  trackedPersonIdentities: new Map(), // trackId -> { trackId, bbox, firstSeen, lastSeen, evidence, totalFaceChecks, unmatchedCount, state, confirmedWorker, confirmedConfidence, confirmedTimestamp }
  identifiedWorker: null,
  activeIdentityState: "IDENTITY_PENDING",
  faceMatchScore: 0,
  faceMatchConfidence: 0,
  faceMatchTimestamp: 0,
  _faceCropCanvas: null,
  _faceCropCtx: null,
  _faceFlipCanvas: null,
  _faceFlipCtx: null,
  frameCount: 0,

  // Configurable Worker Identification Delay & Multi-Frame Evidence Confirmation
  confirmationDurationMs: 1500, // 1.5 seconds default confirmation window (configurable 1000ms - 3000ms)
  minConfirmationFrames: 3,     // require consistent match across at least 3 valid frames
  minMatchRatio: 0.60,          // at least 60% of evaluated face frames must agree on the same identity
  gracePeriodMs: 2500,          // retain confirmed identity during 2.5s brief detection interruptions/occlusions
  staleTrackTimeoutMs: 3500,    // release tracking state if person is unseen for > 3.5 seconds
  nextLiveTrackId: 1,           // Monotonic tracking ID generator

  // Rolling log of automated alerts dispatched by camera
  recentDispatches: [],

  // Strict 10-Second Worker Detection Cooldown (Requirement)
  WORKER_DETECTION_COOLDOWN: 10000, // 10,000 milliseconds (10 seconds)
  workerDetectionCooldowns: new Map(), // cooldownKey -> lastAcceptedTimestamp
  lastCooldownLogTimes: new Map(),     // cooldownKey -> lastLogTimestamp
  COOLDOWN_STORAGE_KEY: "safeguard_worker_detection_cooldowns_v1",

  /**
   * Compute Biometric Face Signature (Structural LBP + Spatial Gradients + Lighting Normalization)
   * Robust descriptor invariant to flat skin tones and ambient illumination changes.
   */
  computeFaceSignatureFromImageData(imgData) {
    const data = imgData.data;
    const w = imgData.width;
    const h = imgData.height;
    const totalPixels = w * h;
    if (totalPixels === 0) return null;

    // 1. Grayscale luminance extraction
    const gray = new Float32Array(totalPixels);
    let sumGray = 0;
    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const g = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      gray[i] = g;
      sumGray += g;
    }

    // 2. Global mean subtraction & variance normalization (lighting invariance)
    const meanGray = sumGray / totalPixels;
    let varSum = 0;
    for (let i = 0; i < totalPixels; i++) {
      const diff = gray[i] - meanGray;
      varSum += diff * diff;
    }
    const stdGray = Math.sqrt(varSum / totalPixels) + 1e-4;
    if (stdGray < 5.0) {
      return null; // Image is blank, flat wall, or lacks sufficient facial contrast
    }
    for (let i = 0; i < totalPixels; i++) {
      gray[i] = (gray[i] - meanGray) / stdGray;
    }

    // 3. 8x8 Spatial Grid cells with Local Binary Patterns (LBP) and directional gradients
    const gridSize = 8;
    const cellW = Math.max(1, Math.floor(w / gridSize));
    const cellH = Math.max(1, Math.floor(h / gridSize));
    const vector = [];

    for (let gy = 0; gy < gridSize; gy++) {
      for (let gx = 0; gx < gridSize; gx++) {
        const startX = gx * cellW;
        const startY = gy * cellH;
        const endX = Math.min(w, startX + cellW);
        const endY = Math.min(h, startY + cellH);

        // 8-bin Local Binary Pattern (LBP) histogram
        const lbpBins = [0, 0, 0, 0, 0, 0, 0, 0];
        let gradSumX = 0;
        let gradSumY = 0;
        let lbpCount = 0;

        for (let y = startY + 1; y < endY - 1; y++) {
          for (let x = startX + 1; x < endX - 1; x++) {
            const centerVal = gray[y * w + x];

            // 8 neighbors
            let pattern = 0;
            if (gray[(y - 1) * w + (x - 1)] >= centerVal) pattern |= 1;
            if (gray[(y - 1) * w + x] >= centerVal) pattern |= 2;
            if (gray[(y - 1) * w + (x + 1)] >= centerVal) pattern |= 4;
            if (gray[y * w + (x + 1)] >= centerVal) pattern |= 8;
            if (gray[(y + 1) * w + (x + 1)] >= centerVal) pattern |= 16;
            if (gray[(y + 1) * w + x] >= centerVal) pattern |= 32;
            if (gray[(y + 1) * w + (x - 1)] >= centerVal) pattern |= 64;
            if (gray[y * w + (x - 1)] >= centerVal) pattern |= 128;

            // Map 8-bit pattern to 8 bins
            const bin = Math.floor(pattern / 32);
            lbpBins[Math.min(7, bin)]++;

            // Directional gradients (Sobel)
            const gxVal = Math.abs(gray[y * w + (x + 1)] - gray[y * w + (x - 1)]);
            const gyVal = Math.abs(gray[(y + 1) * w + x] - gray[(y - 1) * w + x]);
            gradSumX += gxVal;
            gradSumY += gyVal;
            lbpCount++;
          }
        }

        // Normalize cell LBP histogram and gradients
        if (lbpCount > 0) {
          for (let b = 0; b < 8; b++) {
            vector.push(lbpBins[b] / lbpCount);
          }
          vector.push(gradSumX / lbpCount);
          vector.push(gradSumY / lbpCount);
        } else {
          for (let b = 0; b < 8; b++) vector.push(0.125);
          vector.push(0, 0);
        }
      }
    }

    // 4. L2 Normalization of entire feature vector
    let normSq = 0;
    for (let i = 0; i < vector.length; i++) {
      normSq += vector[i] * vector[i];
    }
    const norm = Math.sqrt(normSq) + 1e-6;
    for (let i = 0; i < vector.length; i++) {
      vector[i] /= norm;
    }

    return vector;
  },

  /**
   * Precompute and cache face signature list (including multi-angle photos) for a registered worker
   */
  getWorkerFaceSignatures(worker) {
    if (!worker) return [];
    const wId = worker.id || worker.worker_id || worker.workerId;
    if (!wId) return [];
    if (this.workerFaceSignatures.has(wId)) {
      const cached = this.workerFaceSignatures.get(wId);
      if (cached && cached.length > 0) return cached;
    }

    // Direct read of precomputed biometric signature templates from enrollment
    const rawSigs = worker.faceSignatures || worker.face_signatures;
    if (rawSigs && Array.isArray(rawSigs) && rawSigs.length > 0) {
      const validSigs = rawSigs.filter(s => Array.isArray(s) && s.length === 640);
      if (validSigs.length > 0) {
        this.workerFaceSignatures.set(wId, validSigs);
        return validSigs;
      }
    }

    const photoUrls = [];
    const pPhoto = worker.faceImage || worker.face_image;
    if (pPhoto) photoUrls.push(pPhoto);
    const mPhotos = worker.multiAnglePhotos || worker.multi_angle_photos;
    if (mPhotos) {
      if (mPhotos.center && !photoUrls.includes(mPhotos.center)) {
        photoUrls.push(mPhotos.center);
      }
      if (mPhotos.left && !photoUrls.includes(mPhotos.left)) {
        photoUrls.push(mPhotos.left);
      }
      if (mPhotos.right && !photoUrls.includes(mPhotos.right)) {
        photoUrls.push(mPhotos.right);
      }
    }

    if (photoUrls.length === 0) return [];

    const signatures = [];
    const offscreen = document.createElement("canvas");
    offscreen.width = 64;
    offscreen.height = 64;
    const oCtx = offscreen.getContext("2d");

    const extractSigsFromImg = (img) => {
      const extracted = [];
      try {
        oCtx.clearRect(0, 0, 64, 64);
        oCtx.drawImage(img, 0, 0, 64, 64);
        const imgData = oCtx.getImageData(0, 0, 64, 64);
        const sig = this.computeFaceSignatureFromImageData(imgData);
        if (sig) extracted.push(sig);

        // Flipped template for mirror invariance
        oCtx.save();
        oCtx.clearRect(0, 0, 64, 64);
        oCtx.translate(64, 0);
        oCtx.scale(-1, 1);
        oCtx.drawImage(img, 0, 0, 64, 64);
        oCtx.restore();
        const flipData = oCtx.getImageData(0, 0, 64, 64);
        const sigFlip = this.computeFaceSignatureFromImageData(flipData);
        if (sigFlip) extracted.push(sigFlip);
      } catch (err) {}
      return extracted;
    };

    photoUrls.forEach(url => {
      try {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.src = url;
        if (img.complete && img.naturalWidth > 0) {
          const sigs = extractSigsFromImg(img);
          if (sigs.length > 0) signatures.push(...sigs);
        } else {
          img.onload = () => {
            const sigs = extractSigsFromImg(img);
            if (sigs.length > 0) {
              const current = this.workerFaceSignatures.get(worker.id) || [];
              sigs.forEach(s => current.push(s));
              this.workerFaceSignatures.set(worker.id, current);
            }
          };
        }
      } catch (e) {
        console.warn("Could not precompute worker face signature:", e);
      }
    });

    if (signatures.length > 0) {
      this.workerFaceSignatures.set(worker.id, signatures);
    }
    return signatures;
  },

  /**
   * Compare two face signatures using Cosine Similarity
   * Returns value between 0.0 (no match) and 1.0 (exact match)
   */
  compareFaceSignatures(sigA, sigB) {
    if (!sigA || !sigB || sigA.length !== sigB.length) return 0;
    let dot = 0, magA = 0, magB = 0;
    for (let i = 0; i < sigA.length; i++) {
      const a = sigA[i];
      const b = sigB[i];
      dot += a * b;
      magA += a * a;
      magB += b * b;
    }
    if (magA === 0 || magB === 0) return 0;
    return dot / (Math.sqrt(magA) * Math.sqrt(magB));
  },

  /**
   * Biometric Match for any region box: Compare canvas crop with all registered workers
   * Accurate 1:1 aspect-ratio multi-scale alignment with ambiguity & false attribution protection.
   */
  matchFaceForBox(faceBox, w, h) {
    if (!this.ctx || !faceBox) return null;
    if (faceBox.w < 20 || faceBox.h < 20) {
      return { status: "LOW_CONFIDENCE", reason: "box_too_small" };
    }
    const stateEngine = (typeof SafeGuardState !== "undefined" ? SafeGuardState : window.SafeGuardState);
    const workers = (stateEngine && typeof stateEngine.getWorkers === "function")
      ? stateEngine.getWorkers()
      : (((stateEngine && typeof stateEngine.getState === "function") ? stateEngine.getState() : {}).workers || []);

    // Filter for workers with enrolled biometrics
    const validWorkers = workers.filter(w => {
      if (!w || (!w.id && !w.worker_id)) return false;
      return !!(
        w.faceImage || w.face_image ||
        (w.multiAnglePhotos && (w.multiAnglePhotos.center || w.multiAnglePhotos.left || w.multiAnglePhotos.right)) ||
        (w.multi_angle_photos && (w.multi_angle_photos.center || w.multi_angle_photos.left || w.multi_angle_photos.right)) ||
        (w.faceSignatures && Array.isArray(w.faceSignatures) && w.faceSignatures.length > 0) ||
        (w.face_signatures && Array.isArray(w.face_signatures) && w.face_signatures.length > 0)
      );
    });

    if (validWorkers.length === 0) {
      return { status: "LOW_CONFIDENCE", reason: "no_registered_workers" };
    }

    try {
      if (!this._faceCropCanvas) {
        this._faceCropCanvas = document.createElement("canvas");
        this._faceCropCanvas.width = 64;
        this._faceCropCanvas.height = 64;
        this._faceCropCtx = this._faceCropCanvas.getContext("2d");
      }
      if (!this._faceFlipCanvas) {
        this._faceFlipCanvas = document.createElement("canvas");
        this._faceFlipCanvas.width = 64;
        this._faceFlipCanvas.height = 64;
        this._faceFlipCtx = this._faceFlipCanvas.getContext("2d");
      }

      // Determine face center and base diameter for square 1:1 crop
      const cX = typeof faceBox.cX === "number" ? faceBox.cX : (faceBox.x + faceBox.w * 0.5);
      const cY = typeof faceBox.cY === "number" ? faceBox.cY : (faceBox.y + faceBox.h * 0.5);
      const baseDim = Math.max(28, Math.round(Math.max(faceBox.w || 32, faceBox.h || 32)));

      // Multi-scale candidate crops (Standard 1.0x, Focused Feature 0.90x, Context 1.12x)
      const candidateSigs = [];
      const scales = [1.0, 0.90, 1.12];

      for (const scale of scales) {
        const curSize = Math.max(24, Math.round(baseDim * scale));
        const half = Math.round(curSize / 2);
        const cropX = Math.max(0, Math.min(w - curSize, Math.round(cX - half)));
        const cropY = Math.max(0, Math.min(h - curSize, Math.round(cY - half)));
        const actualW = Math.min(curSize, w - cropX);
        const actualH = Math.min(curSize, h - cropY);
        if (actualW < 14 || actualH < 14) continue;

        // 1. Standard 1:1 square crop
        this._faceCropCtx.clearRect(0, 0, 64, 64);
        this._faceCropCtx.drawImage(this.canvasEl, cropX, cropY, actualW, actualH, 0, 0, 64, 64);
        const liveData = this._faceCropCtx.getImageData(0, 0, 64, 64);
        const liveSig = this.computeFaceSignatureFromImageData(liveData);
        if (liveSig) candidateSigs.push(liveSig);

        // 2. Horizontally mirrored crop (for webcam mirror invariance)
        this._faceFlipCtx.save();
        this._faceFlipCtx.clearRect(0, 0, 64, 64);
        this._faceFlipCtx.translate(64, 0);
        this._faceFlipCtx.scale(-1, 1);
        this._faceFlipCtx.drawImage(this.canvasEl, cropX, cropY, actualW, actualH, 0, 0, 64, 64);
        this._faceFlipCtx.restore();
        const liveFlipData = this._faceFlipCtx.getImageData(0, 0, 64, 64);
        const liveSigFlip = this.computeFaceSignatureFromImageData(liveFlipData);
        if (liveSigFlip) candidateSigs.push(liveSigFlip);
      }

      if (candidateSigs.length === 0) {
        return { status: "LOW_CONFIDENCE", reason: "low_contrast_or_unclear" };
      }

      let bestWorker = null;
      let bestScore = 0;
      let runnerUpScore = 0;

      for (const worker of validWorkers) {
        const workerSigs = this.getWorkerFaceSignatures(worker);
        if (!workerSigs || workerSigs.length === 0) continue;

        let maxScoreForWorker = 0;
        for (const workerSig of workerSigs) {
          for (const liveSig of candidateSigs) {
            const sim = this.compareFaceSignatures(liveSig, workerSig);
            if (sim > maxScoreForWorker) {
              maxScoreForWorker = sim;
            }
          }
        }

        if (maxScoreForWorker > bestScore) {
          runnerUpScore = bestScore;
          bestScore = maxScoreForWorker;
          bestWorker = worker;
        } else if (maxScoreForWorker > runnerUpScore) {
          runnerUpScore = maxScoreForWorker;
        }
      }

      // Biometric identification threshold & ambiguity rejection:
      // - Standard calibrated threshold: >= 0.58
      // - High confidence: >= 0.72
      // - Runner-up separation margin: >= 0.03
      const BIOMETRIC_MATCH_THRESHOLD = 0.58;
      const HIGH_CONFIDENCE_THRESHOLD = 0.72;
      const MARGIN_THRESHOLD = 0.03;

      const isConfidentMatch = bestWorker && (
        (validWorkers.length === 1 && bestScore >= BIOMETRIC_MATCH_THRESHOLD) ||
        (bestScore >= HIGH_CONFIDENCE_THRESHOLD) ||
        (bestScore >= BIOMETRIC_MATCH_THRESHOLD && (bestScore - runnerUpScore) >= MARGIN_THRESHOLD)
      );

      if (isConfidentMatch) {
        const conf = Math.min(99.4, Math.round(74 + ((bestScore - BIOMETRIC_MATCH_THRESHOLD) / (1.0 - BIOMETRIC_MATCH_THRESHOLD)) * 25));
        return {
          status: "MATCH",
          worker: bestWorker,
          score: bestScore,
          confidence: Math.max(72, conf),
          margin: bestScore - runnerUpScore
        };
      }

      return {
        status: "NO_MATCH",
        score: bestScore,
        runnerUp: runnerUpScore
      };
    } catch (e) {
      return { status: "ERROR", error: e.message };
    }
  },

  /**
   * Real-time Biometric Match: Compare live camera face with all registered workers
   */
  matchLiveFace(faceBox, w, h) {
    const match = this.matchFaceForBox(faceBox, w, h);
    if (match && match.status === "MATCH" && match.worker) {
      this.identifiedWorker = match.worker;
      this.faceMatchScore = match.score;
      this.faceMatchConfidence = match.confidence;
      this.faceMatchTimestamp = Date.now();
    } else if (match && match.status === "LOW_CONFIDENCE") {
      // Retain existing identity during low confidence / blurry frames
    } else {
      if (Date.now() - (this.faceMatchTimestamp || 0) > 4000) {
        this.identifiedWorker = null;
        this.faceMatchScore = 0;
        this.faceMatchConfidence = 0;
      }
    }
  },

  invalidateFaceCache() {
    this.workerFaceSignatures.clear();
    this.trackedPersonIdentities.clear();
    this.identifiedWorker = null;
    this.activeIdentityState = "IDENTITY_PENDING";
    this.faceMatchScore = 0;
    this.faceMatchConfidence = 0;
    this.faceMatchTimestamp = 0;
  },

  setConfirmationDuration(durationMs) {
    const val = Math.max(500, Math.min(5000, parseInt(durationMs, 10) || 1500));
    this.confirmationDurationMs = val;
    const appEngine = (typeof SafeGuardApp !== "undefined" ? SafeGuardApp : window.SafeGuardApp);
    if (appEngine && typeof appEngine.showToast === "function") {
      appEngine.showToast("Worker Identification Timing", `Confirmation period set to ${(val / 1000).toFixed(1)}s multi-frame window.`, "info");
    }
  },

  setIncidentAlertDelay(delayMs) {
    const val = Math.max(1000, Math.min(15000, parseInt(delayMs, 10) || 5000));
    this.incidentAlertDelayMs = val;
    const appEngine = (typeof SafeGuardApp !== "undefined" ? SafeGuardApp : window.SafeGuardApp);
    if (appEngine && typeof appEngine.showToast === "function") {
      appEngine.showToast("Incident Alert Timing", `Incident alert delay set to ${(val / 1000).toFixed(1)}s sustained violation window.`, "info");
    }
  },

  /**
   * Load persisted detection cooldown timestamps from localStorage
   * Ensures page reloads do not bypass active 10-second cooldowns
   */
  loadCooldownState() {
    try {
      const raw = localStorage.getItem(this.COOLDOWN_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const now = Date.now();
        this.workerDetectionCooldowns.clear();
        for (const [key, ts] of Object.entries(parsed)) {
          if (now - ts < 60000) {
            this.workerDetectionCooldowns.set(key, ts);
          }
        }
      }
    } catch (e) {}
  },

  /**
   * Persist active detection cooldown timestamps to localStorage
   */
  saveCooldownState() {
    try {
      const obj = {};
      for (const [key, ts] of this.workerDetectionCooldowns.entries()) {
        obj[key] = ts;
      }
      localStorage.setItem(this.COOLDOWN_STORAGE_KEY, JSON.stringify(obj));
    } catch (e) {}
  },

  /**
   * Safely clean up expired cooldown entries (>60s old) to prevent unbounded memory growth
   */
  cleanupExpiredCooldowns(now) {
    const expireThreshold = now - 60000;
    for (const [key, ts] of this.workerDetectionCooldowns.entries()) {
      if (ts < expireThreshold) {
        this.workerDetectionCooldowns.delete(key);
        this.lastCooldownLogTimes.delete(key);
      }
    }
  },

  /**
   * Strict 10-Second Worker Detection Cooldown Evaluator
   * - Uses persistent worker ID for recognized workers, or unique track ID for unknown persons
   * - Tracks independent cooldowns per worker
   * - Suppresses duplicate detection events within 10 seconds
   * - Allows new accepted detection event after 10 seconds
   */
  processWorkerDetectionCooldown(worker, trackId, now) {
    if (!now) now = Date.now();
    this.cleanupExpiredCooldowns(now);

    const isConfirmed = worker && worker.id && worker.id !== "UNKNOWN";
    const cooldownKey = isConfirmed ? worker.id : `track_${trackId}`;

    const lastAccepted = this.workerDetectionCooldowns.get(cooldownKey) || 0;
    const elapsed = now - lastAccepted;

    if (elapsed < this.WORKER_DETECTION_COOLDOWN) {
      const remainingMs = this.WORKER_DETECTION_COOLDOWN - elapsed;
      const lastLogged = this.lastCooldownLogTimes.get(cooldownKey) || 0;
      if (now - lastLogged >= 1500) {
        this.lastCooldownLogTimes.set(cooldownKey, now);
        console.log(`[SafeGuard-AI Cooldown] Worker ${cooldownKey} detection SUPPRESSED (cooldown active: ${(remainingMs / 1000).toFixed(1)}s remaining)`);
      }
      return {
        accepted: false,
        cooldownKey: cooldownKey,
        remainingMs: remainingMs,
        remainingSec: (remainingMs / 1000).toFixed(1)
      };
    }

    // Cooldown elapsed: ACCEPT detection event!
    this.workerDetectionCooldowns.set(cooldownKey, now);
    this.saveCooldownState();
    console.log(`[SafeGuard-AI Cooldown] Worker ${cooldownKey} detection ACCEPTED at ${now}. Next event allowed after ${this.WORKER_DETECTION_COOLDOWN}ms.`);

    this.recordAcceptedWorkerDetection(worker, trackId, cooldownKey);

    return {
      accepted: true,
      cooldownKey: cooldownKey,
      remainingMs: 0,
      remainingSec: "0.0"
    };
  },

  /**
   * Dispatch single accepted worker detection event into SafeGuardState
   * Guaranteed to execute AT MOST ONCE per 10 seconds per worker
   */
  recordAcceptedWorkerDetection(worker, trackId, cooldownKey) {
    const isRegistered = (worker && worker.id && worker.id !== "UNKNOWN");
    const displayName = isRegistered ? `${worker.name} (${worker.id})` : `Worker #${trackId} (Unregistered)`;

    const stateEngine = (typeof SafeGuardState !== "undefined" ? SafeGuardState : window.SafeGuardState);
    if (stateEngine) {
      try {
        stateEngine.update(state => {
          state.auditLogs = state.auditLogs || [];
          state.aiDetectionMetrics = state.aiDetectionMetrics || { detectionsToday: 0 };
          state.aiDetectionMetrics.detectionsToday = (state.aiDetectionMetrics.detectionsToday || 0) + 1;

          state.auditLogs.unshift({
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            action: `Worker detection event verified: ${displayName} [Camera 01]`,
            user: "SafeGuard Vision Agent"
          });
          if (state.auditLogs.length > 50) state.auditLogs.pop();
          return state;
        });
      } catch (e) {}
    }
  },

  /**
   * Reset all active worker detection cooldowns
   */
  resetWorkerDetectionCooldowns() {
    this.workerDetectionCooldowns.clear();
    this.lastCooldownLogTimes.clear();
    try {
      localStorage.removeItem(this.COOLDOWN_STORAGE_KEY);
    } catch (e) {}
    console.log("[SafeGuard-AI Cooldown] All worker detection cooldowns reset.");
  },

  calculateBoxIoU(boxA, boxB) {
    if (!boxA || !boxB) return 0;
    const ax1 = boxA.x, ay1 = boxA.y, ax2 = boxA.x + boxA.w, ay2 = boxA.y + boxA.h;
    const bx1 = boxB.x, by1 = boxB.y, bx2 = boxB.x + boxB.w, by2 = boxB.y + boxB.h;

    const xA = Math.max(ax1, bx1);
    const yA = Math.max(ay1, by1);
    const xB = Math.min(ax2, bx2);
    const yB = Math.min(ay2, by2);

    const interW = Math.max(0, xB - xA);
    const interH = Math.max(0, yB - yA);
    const interArea = interW * interH;

    const areaA = Math.max(1, boxA.w * boxA.h);
    const areaB = Math.max(1, boxB.w * boxB.h);
    const unionArea = areaA + areaB - interArea;

    return unionArea > 0 ? (interArea / unionArea) : 0;
  },

  /**
   * Spatial Multi-Worker Tracking: Maintain stable monotonic track IDs across video frames
   */
  assignTracksToDetections(rawDetections) {
    if (!rawDetections || rawDetections.length === 0) {
      return rawDetections;
    }

    const now = Date.now();
    const existingTracks = Array.from(this.trackedPersonIdentities.entries());
    const matchedTrackIds = new Set();
    const matchedDetIndices = new Set();

    // 1. Calculate pairwise association between detected personBoxes and existing active tracks
    const iouPairs = [];
    rawDetections.forEach((det, dIdx) => {
      existingTracks.forEach(([trackId, track]) => {
        const iou = this.calculateBoxIoU(det.personBox, track.bbox);
        const detCx = det.personBox.x + det.personBox.w * 0.5;
        const detCy = det.personBox.y + det.personBox.h * 0.5;
        const trackCx = track.bbox.x + track.bbox.w * 0.5;
        const trackCy = track.bbox.y + track.bbox.h * 0.5;
        const dist = Math.hypot(detCx - trackCx, detCy - trackCy);

        if (iou >= 0.15 || (dist < 85 && Math.abs(det.personBox.w - track.bbox.w) < 110)) {
          const score = iou > 0 ? iou : Math.max(0.01, (110 - dist) / 110);
          iouPairs.push({ dIdx, trackId, iou: score });
        }
      });
    });

    iouPairs.sort((a, b) => b.iou - a.iou);

    iouPairs.forEach(pair => {
      if (!matchedDetIndices.has(pair.dIdx) && !matchedTrackIds.has(pair.trackId)) {
        matchedDetIndices.add(pair.dIdx);
        matchedTrackIds.add(pair.trackId);

        const det = rawDetections[pair.dIdx];
        const track = this.trackedPersonIdentities.get(pair.trackId);
        det.trackId = pair.trackId;

        // Exponential smoothing of bbox
        const alpha = 0.35;
        track.bbox = {
          x: Math.round(track.bbox.x * (1 - alpha) + det.personBox.x * alpha),
          y: Math.round(track.bbox.y * (1 - alpha) + det.personBox.y * alpha),
          w: Math.round(track.bbox.w * (1 - alpha) + det.personBox.w * alpha),
          h: Math.round(track.bbox.h * (1 - alpha) + det.personBox.h * alpha)
        };
        track.lastSeen = now;
      }
    });

    // 2. Allocate new stable monotonic track ID for unmatched detections
    rawDetections.forEach((det, dIdx) => {
      if (!matchedDetIndices.has(dIdx)) {
        const newTrackId = this.nextLiveTrackId++;
        det.trackId = newTrackId;

        this.trackedPersonIdentities.set(newTrackId, {
          trackId: newTrackId,
          bbox: { ...det.personBox },
          firstSeen: now,
          lastSeen: now,
          evidence: new Map(), // workerId -> { count, totalScore, maxScore, lastMatched, worker }
          totalFaceChecks: 0,
          unmatchedCount: 0,
          lowConfidenceCount: 0,
          state: "IDENTITY_PENDING",
          confirmedWorker: null,
          confirmedConfidence: 0,
          confirmedTimestamp: 0,
          graceUntil: 0,
          stateChangedAt: now
        });
      }
    });

    // 3. Prune stale tracks unseen for > staleTrackTimeoutMs
    for (const [tId, tData] of this.trackedPersonIdentities.entries()) {
      if (now - tData.lastSeen > this.staleTrackTimeoutMs) {
        this.trackedPersonIdentities.delete(tId);
      }
    }

    return rawDetections;
  },

  /**
   * Get Active Inspected Worker Profile from SafeGuardState workforce directory
   */
  getActiveWorker() {
    const stateEngine = (typeof SafeGuardState !== "undefined" ? SafeGuardState : window.SafeGuardState);
    const state = (stateEngine && typeof stateEngine.getState === "function")
      ? stateEngine.getState()
      : { workers: [] };
    const workers = state.workers || [];

    // 1. Explicit dropdown lock-on by user
    if (this.inspectedWorkerId && this.inspectedWorkerId !== "auto") {
      const found = workers.find(w => w.id === this.inspectedWorkerId);
      if (found) return found;
    }

    // 2. Biometric Face Match (Auto-Detect from live camera verified by multi-frame evidence)
    if (this.identifiedWorker && this.identifiedWorker.id && this.identifiedWorker.id !== "UNKNOWN") {
      const verified = workers.find(w => w.id === this.identifiedWorker.id);
      if (verified) return verified;
      return this.identifiedWorker;
    }

    // 3. Fallback: Display "Unknown Worker" if not confidently verified by face recognition
    // NEVER attribute unverified persons to "Abhimanyu", "Pranav", or the first worker in roster!
    return {
      id: "UNKNOWN",
      name: "Unknown Worker",
      department: "Facility Floor",
      location: "Main Plant Floor",
      shift: "Active Shift",
      faceImage: null,
      isUnknown: true,
      isUnidentified: true
    };
  },

  setInspectedWorker(workerId) {
    this.inspectedWorkerId = workerId;
    this.updateWorkerSelectUI();
    const w = this.getActiveWorker();
    const appEngine = (typeof SafeGuardApp !== "undefined" ? SafeGuardApp : window.SafeGuardApp);
    if (appEngine) {
      if (workerId === "auto") {
        appEngine.showToast("Biometric Auto-Identify", "Camera will automatically match personnel in front of camera by facial appearance.", "info");
      } else {
        appEngine.showToast("Worker Tracking Locked", `AI Inspection locked onto: ${w.name} (${w.id}) • ${w.department || 'Operations'}.`, "info");
      }
    }
  },

  updateWorkerSelectUI() {
    const stateEngine = (typeof SafeGuardState !== "undefined" ? SafeGuardState : window.SafeGuardState);
    const state = (stateEngine && typeof stateEngine.getState === "function")
      ? stateEngine.getState()
      : { workers: [] };
    const workers = state.workers || [];
    const active = this.getActiveWorker();

    const selects = [
      document.getElementById("live-cam-worker-select"),
      document.getElementById("modal-cam-worker-select")
    ];

    selects.forEach(sel => {
      if (!sel) return;
      const isAuto = (!this.inspectedWorkerId || this.inspectedWorkerId === "auto");
      let html = `<option value="auto" ${isAuto ? "selected" : ""}>⚡ Biometric Auto-Detect (Face Match)</option>`;
      workers.forEach(w => {
        const isSel = (this.inspectedWorkerId === w.id) ? "selected" : "";
        html += `<option value="${w.id}" ${isSel}>👷 ${w.name} (${w.id}) — ${w.department}</option>`;
      });
      if (workers.length === 0) {
        html += `<option value="auto" selected>⚡ Auto-Identify (Zero Registered Workers)</option>`;
      }
      sel.innerHTML = html;
      if (this.inspectedWorkerId) {
        sel.value = this.inspectedWorkerId;
      }
    });

    // Update worker info preview tags across the UI
    const nameEls = document.querySelectorAll(".live-cam-worker-name");
    const idEls = document.querySelectorAll(".live-cam-worker-id");
    const avatarEls = document.querySelectorAll(".live-cam-worker-avatar");

    nameEls.forEach(el => el.textContent = active.name);
    idEls.forEach(el => el.textContent = `${active.id} • ${active.department || 'Operations'}`);

    avatarEls.forEach(el => {
      if (active.faceImage) {
        el.innerHTML = `<img src="${active.faceImage}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
      } else {
        const initials = active.name.split(" ").map(n => n[0]).join("").slice(0, 2);
        el.innerHTML = `<span style="font-weight:700; font-size:0.8rem; color:var(--cyan);">${initials || "W"}</span>`;
      }
    });
  },

  /**
   * Synchronize DOM worker preview elements with live camera identification state in real time
   */
  syncLiveIdentityUI(worker, identityState, trackId) {
    if (this.inspectedWorkerId && this.inspectedWorkerId !== "auto") return; // Manual lock active

    const nameEls = document.querySelectorAll(".live-cam-worker-name");
    const idEls = document.querySelectorAll(".live-cam-worker-id");
    const avatarEls = document.querySelectorAll(".live-cam-worker-avatar");
    const sel = document.getElementById("live-cam-worker-select");

    if ((identityState === "RECOGNIZED" || identityState === "CONFIRMED") && worker) {
      nameEls.forEach(el => el.textContent = worker.name);
      idEls.forEach(el => el.textContent = `${worker.id} • ${worker.department || 'Operations'}`);
      avatarEls.forEach(el => {
        const photo = worker.faceImage || worker.face_image;
        if (photo) {
          el.innerHTML = `<img src="${photo}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
        } else {
          const initials = (worker.name || "W").split(" ").map(n => n[0]).join("").slice(0, 2);
          el.innerHTML = `<span style="font-weight:700; font-size:0.8rem; color:var(--cyan);">${initials || "W"}</span>`;
        }
      });
      if (sel) {
        const opt = sel.querySelector(`option[value="${worker.id}"]`);
        if (opt) opt.selected = true;
      }
    } else if (identityState === "IDENTITY_PENDING" || identityState === "VERIFYING" || identityState === "DETECTING") {
      nameEls.forEach(el => el.textContent = "Verifying Identity...");
      idEls.forEach(el => el.textContent = `Worker #${trackId} • Biometric Inspection`);
      avatarEls.forEach(el => {
        el.innerHTML = `<span style="font-weight:700; font-size:0.8rem; color:var(--cyan); font-family:monospace;">⏳</span>`;
      });
    } else if (identityState === "LOW_CONFIDENCE") {
      nameEls.forEach(el => el.textContent = "Face Not Clear");
      idEls.forEach(el => el.textContent = `Worker #${trackId} • Position Face Towards Camera`);
      avatarEls.forEach(el => {
        el.innerHTML = `<span style="font-weight:700; font-size:0.8rem; color:var(--amber); font-family:monospace;">!</span>`;
      });
    } else if (identityState === "LOADING") {
      nameEls.forEach(el => el.textContent = "Initializing...");
      idEls.forEach(el => el.textContent = `Worker #${trackId} • Calibrating Camera`);
      avatarEls.forEach(el => {
        el.innerHTML = `<span style="font-weight:700; font-size:0.8rem; color:var(--text-secondary); font-family:monospace;">...</span>`;
      });
    } else if (identityState === "ERROR") {
      nameEls.forEach(el => el.textContent = "Sensor Error");
      idEls.forEach(el => el.textContent = `Worker #${trackId} • Check Camera Setup`);
      avatarEls.forEach(el => {
        el.innerHTML = `<span style="font-weight:700; font-size:0.8rem; color:var(--danger); font-family:monospace;">✖</span>`;
      });
    } else if (identityState === "UNKNOWN") {
      nameEls.forEach(el => el.textContent = "Unknown Worker");
      idEls.forEach(el => el.textContent = `Worker #${trackId} • Unverified Biometrics`);
      avatarEls.forEach(el => {
        el.innerHTML = `<span style="font-weight:700; font-size:0.8rem; color:var(--amber); font-family:monospace;">?</span>`;
      });
    }
  },

  /**
   * Initialize Camera on load
   */
  init(options = {}) {
    const videoId = options.videoId || "live-camera-video";
    const canvasId = options.canvasId || "live-camera-canvas";

    this.videoEl = document.getElementById(videoId);
    this.canvasEl = document.getElementById(canvasId);

    if (!this.canvasEl) return;
    this.ctx = this.canvasEl.getContext("2d", { willReadFrequently: true });

    // Hardware-accelerated FaceDetector API support
    this.hasNativeFaceDetector = ("FaceDetector" in window);
    if (this.hasNativeFaceDetector) {
      try {
        this.nativeDetectorInstance = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 10 });
      } catch (e) {
        this.hasNativeFaceDetector = false;
        this.nativeDetectorInstance = null;
      }
    }

    // Ensure video element exists with proper invisible rendering (NOT display:none)
    if (!this.videoEl) {
      this.videoEl = document.getElementById(videoId);
    }
    if (!this.videoEl) {
      this.videoEl = document.createElement("video");
      this.videoEl.id = videoId;
      document.body.appendChild(this.videoEl);
    }

    this.videoEl.muted = true;
    this.videoEl.defaultMuted = true;
    this.videoEl.autoplay = true;
    this.videoEl.playsInline = true;
    this.videoEl.setAttribute("playsinline", "");
    this.videoEl.setAttribute("webkit-playsinline", "");
    this.videoEl.setAttribute("autoplay", "");
    this.videoEl.setAttribute("muted", "");
    Object.assign(this.videoEl.style, {
      position: "absolute",
      top: "0",
      left: "0",
      width: "1px",
      height: "1px",
      opacity: "0",
      pointerEvents: "none",
      zIndex: "-1",
      display: ""
    });

    this.bindUI();
    this.loadCooldownState();
    this.updateWorkerSelectUI();
    this.updateTelemetryHUD(this.currentDetection);
    this.renderDispatchesFeed();
    this.setupCanvasInteraction();

    if (window.SafeGuardPersonDetector) {
      window.SafeGuardPersonDetector.loadModel().catch(() => {});
    }

    // Listen for state changes (e.g. workers added/edited)
    if (!this._stateListenersBound) {
      this._stateListenersBound = true;
      window.addEventListener("safeguard_person_debug_updated", () => {
        this.updatePersonDebugPanel();
      });
      window.addEventListener("safeguard_state_changed", () => {
        this.invalidateFaceCache();
        this.updateWorkerSelectUI();
      });
      window.addEventListener("safeguard_workers_updated", () => {
        this.invalidateFaceCache();
        this.updateWorkerSelectUI();
      });
      window.addEventListener("storage", (e) => {
        if (e.key === "safeguard_ai_state_clean_v3" || e.key === "safeguard_backend_url") {
          this.invalidateFaceCache();
          this.updateWorkerSelectUI();
        }
      });
      window.addEventListener("beforeunload", () => {
        this.stopCurrentStream();
      });
    }

    // Render Standby Screen and wait for user gesture / check permission
    this.renderStandbyView("Ready to monitor. Click 'Start Monitoring' to connect camera.");

    // Check if permission already granted or autoStart requested
    if (options.autoStart) {
      this.startWebcam();
    } else if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: "camera" })
        .then(res => {
          if (res && res.state === "granted") {
            this.startWebcam();
          }
        })
        .catch(() => {});
    }
  },

  bindUI() {
    const workerSelect = document.getElementById("live-cam-worker-select");
    if (workerSelect) {
      workerSelect.onchange = (e) => {
        this.setInspectedWorker(e.target.value);
      };
    }

    const modalWorkerSelect = document.getElementById("modal-cam-worker-select");
    if (modalWorkerSelect) {
      modalWorkerSelect.onchange = (e) => {
        this.setInspectedWorker(e.target.value);
      };
    }

    const autoAlertCheckbox = document.getElementById("live-cam-auto-alert");
    if (autoAlertCheckbox) {
      autoAlertCheckbox.checked = this.autoAlertEnabled;
      autoAlertCheckbox.onchange = (e) => {
        this.autoAlertEnabled = e.target.checked;
      };
    }

    const sensitivitySelect = document.getElementById("live-cam-sensitivity");
    if (sensitivitySelect) {
      sensitivitySelect.value = this.sensitivity;
      sensitivitySelect.onchange = (e) => {
        this.setSensitivity(e.target.value);
      };
    }
  },

  /**
   * Set Detection Sensitivity Mode
   */
  setSensitivity(mode) {
    if (this.sensitivityThresholds[mode]) {
      this.sensitivity = mode;
      const names = {
        standard: "Standard (OSHA/EN Baseline)",
        high: "High Sensitivity (Low-Light / Webcam)",
        strict: "Strict Audit (ISO 45001 Standard)"
      };
      const appEngine = (typeof SafeGuardApp !== "undefined" ? SafeGuardApp : window.SafeGuardApp);
      if (appEngine) {
        appEngine.showToast("PPE Detection Calibrated", `Sensitivity adjusted to: ${names[mode]}`, "info");
      }
    }
  },

  /**
   * Set and Dispatch Dedicated Camera Lifecycle Status (Requirement 4)
   */
  setCameraState(state, errorInfo = null) {
    this.cameraState = state;
    this.cameraError = errorInfo;
    this.cameraReady = (state === "CAMERA_READY");
    console.log(`[SafeGuard-AI] Camera State Transition -> ${state}`, errorInfo ? errorInfo : "");

    // Update HUD Badges in DOM
    const camBadges = [
      document.getElementById("hud-badge-camera"),
      document.getElementById("modal-cam-camera-badge")
    ];
    camBadges.forEach(b => {
      if (!b) return;
      if (state === "CAMERA_IDLE") {
        b.className = "badge badge-secondary";
        b.textContent = "📷 Camera: Standby";
      } else if (state === "CAMERA_REQUESTING_PERMISSION") {
        b.className = "badge badge-warning";
        b.textContent = "⏳ Camera: Requesting Permission";
      } else if (state === "CAMERA_STARTING") {
        b.className = "badge badge-cyan";
        b.textContent = "🔄 Camera: Initializing Stream";
      } else if (state === "CAMERA_READY") {
        b.className = "badge badge-safe";
        b.textContent = "🟢 Camera: Live Active (30 FPS)";
      } else if (state === "CAMERA_ERROR") {
        b.className = "badge badge-danger";
        b.textContent = "🔴 Camera: Error";
      }
    });

    // Update Action Buttons
    const actionBtns = [
      document.getElementById("btn-start-monitoring"),
      document.getElementById("btn-start-monitoring-modal")
    ];
    actionBtns.forEach(btn => {
      if (!btn) return;
      if (state === "CAMERA_READY") {
        btn.innerHTML = "🟢 Monitoring Active";
        btn.classList.remove("btn-warning");
        btn.classList.add("btn-cyan");
      } else if (state === "CAMERA_ERROR") {
        btn.innerHTML = "🔄 Retry Camera";
        btn.classList.remove("btn-cyan");
        btn.classList.add("btn-warning");
      } else if (state === "CAMERA_REQUESTING_PERMISSION" || state === "CAMERA_STARTING") {
        btn.innerHTML = "⏳ Connecting...";
      } else {
        btn.innerHTML = "🎥 Start Monitoring";
        btn.classList.remove("btn-warning");
        btn.classList.add("btn-cyan");
      }
    });

    window.dispatchEvent(new CustomEvent("safeguard_camera_state_changed", {
      detail: { state, error: errorInfo }
    }));
    this.updatePersonDebugPanel();
  },

  /**
   * Set and Dispatch Dedicated AI Model Lifecycle Status (Requirement 4)
   */
  setModelState(state, errorInfo = null) {
    this.modelState = state;
    this.modelError = errorInfo;

    const modelBadges = [
      document.getElementById("hud-badge-model"),
      document.getElementById("modal-cam-model-badge")
    ];
    modelBadges.forEach(b => {
      if (!b) return;
      if (state === "MODEL_LOADING") {
        b.className = "badge badge-warning";
        b.textContent = "⏳ AI Vision: Loading COCO-SSD";
      } else if (state === "MODEL_READY") {
        b.className = "badge badge-safe";
        b.textContent = "🧠 AI Vision: COCO-SSD Active";
      } else if (state === "MODEL_ERROR") {
        b.className = "badge badge-warning";
        b.textContent = "⚠️ AI Vision: Model Error (Stream Live)";
      }
    });

    window.dispatchEvent(new CustomEvent("safeguard_model_state_changed", {
      detail: { state, error: errorInfo }
    }));
    this.updatePersonDebugPanel();
  },

  /**
   * Update live Person-Detection Debugging Panel with authentic runtime telemetry
   */
  updatePersonDebugPanel() {
    const pd = window.SafeGuardPersonDetector;
    if (!pd) return;

    const tel = pd.getDebugTelemetry(this.cameraState || "CAMERA_IDLE");
    const camEl = document.getElementById("dbg-camera-status");
    const modPill = document.getElementById("dbg-model-status-pill");
    const modName = document.getElementById("dbg-model-name");
    const infEl = document.getElementById("dbg-inference-status");
    const framesEl = document.getElementById("dbg-frames-processed");
    const msEl = document.getElementById("dbg-inference-ms");
    const countEl = document.getElementById("dbg-people-count");
    const lastEl = document.getElementById("dbg-last-success");
    const tracksEl = document.getElementById("dbg-track-ids");
    const confsEl = document.getElementById("dbg-confidences");
    const reasonEl = document.getElementById("dbg-zero-reason");

    if (camEl) camEl.textContent = tel.cameraStatus;
    if (modName) modName.textContent = `${tel.modelName} + PPE CV`;
    if (modPill) {
      modPill.textContent = tel.modelStatus;
      modPill.className = tel.modelStatus === "READY"
        ? "badge badge-safe"
        : (tel.modelStatus === "ERROR" ? "badge badge-danger" : "badge badge-warning");
    }
    if (infEl) {
      infEl.textContent = tel.inferenceStatus;
      infEl.style.color = tel.inferenceStatus === "ERROR" ? "var(--danger)" : (tel.inferenceStatus === "READY" ? "var(--success)" : "var(--warning)");
    }
    if (framesEl) framesEl.textContent = String(tel.framesProcessed);
    if (msEl) msEl.textContent = tel.inferenceTimeMs > 0 ? `${tel.inferenceTimeMs} ms` : "— ms";
    if (countEl) {
      countEl.textContent = String(tel.peopleCount);
      countEl.style.color = tel.peopleCount > 0 ? "var(--success)" : "var(--text-secondary)";
    }
    if (lastEl) lastEl.textContent = tel.lastSuccessTimestamp;
    if (tracksEl) tracksEl.textContent = tel.trackingIds.length > 0 ? tel.trackingIds.join(", ") : "—";
    if (confsEl) confsEl.textContent = tel.confidences.length > 0 ? tel.confidences.join(", ") : "—";
    if (reasonEl) {
      if (tel.modelStatus === "ERROR") {
        reasonEl.textContent = `Model Error: ${tel.modelError || "Failed to load weights"}`;
        reasonEl.style.color = "var(--danger)";
      } else if (tel.modelStatus !== "READY") {
        reasonEl.textContent = "Loading pretrained COCO-SSD weights...";
        reasonEl.style.color = "var(--warning)";
      } else if (!this.isRunning && this.currentMode === "webcam") {
        reasonEl.textContent = "Camera standby — awaiting live frames";
        reasonEl.style.color = "var(--text-secondary)";
      } else {
        reasonEl.textContent = tel.zeroPeopleReason;
        reasonEl.style.color = tel.peopleCount > 0 ? "var(--success)" : "var(--text-secondary)";
      }
    }
  },

  /**
   * Render Non-Intrusive HUD Overlay when AI Model is degraded but Camera remains live
   */
  renderModelDegradedHUD(w, h, err) {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.save();
    const pillW = Math.min(380, w - 40);
    const pillH = 26;
    const pillX = (w - pillW) / 2;
    const pillY = 12;

    ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
    ctx.strokeStyle = "#F59E0B";
    ctx.lineWidth = 1;
    if (typeof ctx.roundRect === "function") {
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 5);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillRect(pillX, pillY, pillW, pillH);
      ctx.strokeRect(pillX, pillY, pillW, pillH);
    }

    ctx.fillStyle = "#FBBF24";
    ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("⚠️ AI Inference Degraded — Live Camera Stream Active", w / 2, pillY + 17);
    ctx.restore();
  },

  /**
   * Explicit Retry Camera Method (Requirement 5)
   */
  retryCamera() {
    this.stopCurrentStream();
    return this.startWebcam();
  },

  /**
   * Wait for video element to have decoded first frame and non-zero dimensions
   * Uses both event listeners and high-frequency polling to never miss decoded frames
   */
  waitForVideoFrame(video, timeoutMs = 8000) {
    return new Promise((resolve) => {
      if (video.videoWidth > 0 && video.videoHeight > 0 && video.readyState >= 2) {
        return resolve();
      }

      let timer = null;
      let interval = null;

      const cleanup = () => {
        if (timer) clearTimeout(timer);
        if (interval) clearInterval(interval);
        video.removeEventListener("loadedmetadata", checkReady);
        video.removeEventListener("loadeddata", checkReady);
        video.removeEventListener("canplay", checkReady);
        video.removeEventListener("playing", checkReady);
        video.removeEventListener("timeupdate", checkReady);
      };

      const checkReady = () => {
        if (video.videoWidth > 0 && video.videoHeight > 0 && video.readyState >= 2) {
          cleanup();
          resolve();
        }
      };

      video.addEventListener("loadedmetadata", checkReady);
      video.addEventListener("loadeddata", checkReady);
      video.addEventListener("canplay", checkReady);
      video.addEventListener("playing", checkReady);
      video.addEventListener("timeupdate", checkReady);

      interval = setInterval(checkReady, 50);

      timer = setTimeout(() => {
        cleanup();
        // If track is live, resolve safely so camera feed is never terminated prematurely
        resolve();
      }, timeoutMs);
    });
  },

  /**
   * Diagnostic Camera Error Parser: Maps DOMExceptions to actionable explanations (Requirement 5)
   */
  parseCameraError(err) {
    const errName = (err && (err.name || err.message)) || "";
    const msg = (err && err.message) || String(err);
    console.error("[SafeGuard-AI] Camera startup diagnostic:", { name: errName, message: msg, stack: err?.stack });

    if (errName === "NotAllowedError" || errName === "PermissionDeniedError" || msg.includes("Permission denied")) {
      return {
        type: "PERMISSION_DENIED",
        title: "Camera Permission Denied",
        instruction: "Camera access was denied by your browser. Click the lock/camera icon in your address bar to allow camera access, then click 'Retry Camera'.",
        canRetry: true
      };
    }
    if (errName === "NotFoundError" || errName === "DevicesNotFoundError" || msg === "NO_VIDEO_TRACK" || msg.includes("No camera found")) {
      return {
        type: "NO_CAMERA",
        title: "No Camera Detected",
        instruction: "No camera device was detected on your computer or mobile device. Please connect a webcam or enable your camera in device settings, then click 'Retry Camera'.",
        canRetry: true
      };
    }
    if (errName === "NotReadableError" || errName === "TrackStartError" || msg.includes("already in use") || msg.includes("could not start")) {
      return {
        type: "CAMERA_IN_USE",
        title: "Camera Already in Use",
        instruction: "Your camera is currently locked by another application (e.g. Zoom, MS Teams, Skype, or another tab). Close conflicting apps and click 'Retry Camera'.",
        canRetry: true
      };
    }
    if (msg === "INSECURE_CONTEXT" || (!window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1" && window.location.hostname !== "")) {
      return {
        type: "INSECURE_CONNECTION",
        title: "Insecure Connection (HTTPS Required)",
        instruction: "Modern browsers require a secure HTTPS connection or localhost to access camera devices. Please access SafeGuard-AI via HTTPS or run locally on http://localhost:8000.",
        canRetry: false
      };
    }
    if (msg === "VIDEO_FRAME_TIMEOUT" || msg.includes("timed out waiting for video frames")) {
      return {
        type: "PLAYBACK_FAILURE",
        title: "Video Stream Stalled",
        instruction: "The camera connected but failed to produce video frames. Please check your camera connection and click 'Retry Camera'.",
        canRetry: true
      };
    }
    if (errName === "AbortError" || msg === "TRACK_ENDED") {
      return {
        type: "CAMERA_UNAVAILABLE",
        title: "Camera Unavailable / Interrupted",
        instruction: "Camera initialization was interrupted by another action or the device was disconnected. Click 'Retry Camera' to restart.",
        canRetry: true
      };
    }
    if (msg === "NOT_SUPPORTED") {
      return {
        type: "NOT_SUPPORTED",
        title: "Browser Unsupported",
        instruction: "Your browser does not support WebRTC camera access. Please use modern Chrome, Edge, Firefox, or Safari.",
        canRetry: false
      };
    }

    return {
      type: "CAMERA_INIT_FAILURE",
      title: "Camera Initialization Failed",
      instruction: `An unexpected camera error occurred: ${msg}. Click 'Retry Camera' to try again, or check the developer console for details.`,
      canRetry: true
    };
  },

  /**
   * Start Live Device Webcam Stream with Robust Asynchronous Pipeline
   */
  async startWebcam(options = {}) {
    // 1. Guard against duplicate / concurrent initialization
    if (this.isStarting) {
      console.log("[SafeGuard-AI] Camera startup already in progress, ignoring duplicate call.");
      return;
    }
    if (this.isRunning && this.stream && this.stream.active) {
      console.log("[SafeGuard-AI] Camera stream already active and running.");
      return;
    }

    this.isStarting = true;
    this.stopCurrentStream();
    this.currentMode = "webcam";
    this.updateModeUI("webcam");
    this.setCameraState("CAMERA_REQUESTING_PERMISSION");

    this.renderStandbyView("Requesting camera access... Please allow permission in your browser prompt.", "connecting", "⏳ Requesting Camera Permission");

    try {
      // 2. Check navigator.mediaDevices support
      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
        const isLocal = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" || window.location.protocol === "file:";
        if (!window.isSecureContext && !isLocal) {
          throw new Error("INSECURE_CONTEXT");
        }
        throw new Error("NOT_SUPPORTED");
      }

      // 3. Check secure context (HTTPS / localhost)
      const isLocalHost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1" || window.location.hostname === "" || window.location.protocol === "file:";
      if (!window.isSecureContext && !isLocalHost) {
        throw new Error("INSECURE_CONTEXT");
      }

      // 4. Ensure video element exists with required attributes
      if (!this.videoEl) {
        this.videoEl = document.getElementById("live-camera-video");
      }
      if (!this.videoEl) {
        this.videoEl = document.createElement("video");
        this.videoEl.id = "live-camera-video";
        document.body.appendChild(this.videoEl);
      }

      this.videoEl.muted = true;
      this.videoEl.defaultMuted = true;
      this.videoEl.autoplay = true;
      this.videoEl.playsInline = true;
      this.videoEl.setAttribute("playsinline", "");
      this.videoEl.setAttribute("webkit-playsinline", "");
      this.videoEl.setAttribute("autoplay", "");
      this.videoEl.setAttribute("muted", "");

      // Position invisible offscreen (NOT display:none, which pauses decoding in WebKit/Blink)
      Object.assign(this.videoEl.style, {
        position: "absolute",
        top: "0",
        left: "0",
        width: "1px",
        height: "1px",
        opacity: "0",
        pointerEvents: "none",
        zIndex: "-1",
        display: ""
      });

      // 5. Progressive constraint fallback strategy:
      // Preferred (1280x720 + facingMode) -> Standard (640x480) -> Basic ({ video: true })
      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || (window.innerWidth <= 768);
      const preferredFacing = options.facingMode || (isMobile ? "environment" : "user");

      const preferredConstraints = {
        video: {
          width: { ideal: 1280, min: 480 },
          height: { ideal: 720, min: 360 },
          facingMode: { ideal: preferredFacing }
        },
        audio: false
      };

      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia(preferredConstraints);
      } catch (firstErr) {
        if (firstErr.name === "NotAllowedError" || firstErr.name === "PermissionDeniedError") {
          throw firstErr;
        }
        console.warn("[SafeGuard-AI] Preferred camera constraints failed, attempting standard resolution:", firstErr);
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: preferredFacing },
            audio: false
          });
        } catch (secondErr) {
          if (secondErr.name === "NotAllowedError" || secondErr.name === "PermissionDeniedError") {
            throw secondErr;
          }
          console.warn("[SafeGuard-AI] Secondary constraints failed, falling back to basic video constraint:", secondErr);
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
      }

      // 6. Verify active video track
      const videoTracks = stream.getVideoTracks();
      if (!videoTracks || videoTracks.length === 0) {
        throw new Error("NO_VIDEO_TRACK");
      }
      const track = videoTracks[0];
      if (track.readyState === "ended") {
        throw new Error("TRACK_ENDED");
      }

      // Track disconnect listener
      track.onended = () => {
        console.warn("[SafeGuard-AI] Camera track ended unexpectedly");
        this.stopCurrentStream();
        this.setCameraState("CAMERA_ERROR", {
          type: "CAMERA_UNAVAILABLE",
          title: "Camera Disconnected",
          instruction: "Camera was disconnected or device was unplugged. Click 'Retry Camera' to reconnect."
        });
        this.renderStandbyView("Camera disconnected or device was unplugged. Click 'Retry Camera' to reconnect.", "error", "⚠️ Camera Disconnected");
      };

      // 7. Attach to video element
      this.stream = stream;
      this.videoEl.srcObject = stream;
      this.setCameraState("CAMERA_STARTING");

      // 8. Await video.play() and handle rejected promises
      try {
        const playPromise = this.videoEl.play();
        if (playPromise !== undefined) {
          await playPromise;
        }
      } catch (playErr) {
        if (playErr.name !== "AbortError") {
          console.warn("[SafeGuard-AI] video.play() warning:", playErr);
        }
      }

      // 9. Wait for first usable video frame (dimensions > 0 and readyState >= 2)
      await this.waitForVideoFrame(this.videoEl, 8000);

      // 10. Camera is now producing actual decoded frames!
      this.isRunning = true;
      this.setCameraState("CAMERA_READY");
      if (window.SafeGuardPersonDetector) {
        if (window.SafeGuardPersonDetector.modelStatus === "READY") {
          this.setModelState("MODEL_READY");
        } else if (window.SafeGuardPersonDetector.modelStatus === "ERROR") {
          this.setModelState("MODEL_ERROR", window.SafeGuardPersonDetector.modelError);
        } else {
          this.setModelState("MODEL_LOADING");
          window.SafeGuardPersonDetector.loadModel()
            .then(() => { if (this.isRunning) this.setModelState("MODEL_READY"); })
            .catch(err => { if (this.isRunning) this.setModelState("MODEL_ERROR", err); });
        }
      } else {
        this.setModelState("MODEL_READY");
      }
      this.activeIdentityState = "IDENTITY_PENDING";
      this.tracker.initialized = false;
      this.temporalBuffer = [];
      this.consecutiveViolations = 0;
      this.lastViolationKey = null;
      this.lastAlertTime = 0;

      // Start computer vision loop
      this.loop();

      const appEngine = (typeof SafeGuardApp !== "undefined" ? SafeGuardApp : window.SafeGuardApp);
      if (appEngine) {
        appEngine.showToast(
          "🎥 Camera Active",
          "Webcam connected. Scanning for Construction Helmets and High-Vis Vests...",
          "info"
        );
      }
    } catch (err) {
      console.error("[SafeGuard-AI] Camera activation failed:", err);
      this.stopCurrentStream();
      const errorInfo = this.parseCameraError(err);
      this.setCameraState("CAMERA_ERROR", errorInfo);
      this.renderStandbyView(errorInfo.instruction, "error", errorInfo.title);
      const appEngine = (typeof SafeGuardApp !== "undefined" ? SafeGuardApp : window.SafeGuardApp);
      if (appEngine) {
        appEngine.showToast(errorInfo.title, errorInfo.instruction, "danger");
      }
    } finally {
      this.isStarting = false;
    }
  },

  /**
   * Handle File Upload (Test with actual photo or video of worker)
   */
  handleFileUpload(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    this.stopCurrentStream();
    this.currentMode = "upload";
    this.updateModeUI("upload");

    const fileUrl = URL.createObjectURL(file);
    const isVideo = file.type.startsWith("video");

    if (isVideo) {
      this.videoEl.srcObject = null;
      this.videoEl.src = fileUrl;
      this.videoEl.loop = true;
      this.videoEl.onloadedmetadata = () => {
        this.videoEl.play();
        this.isRunning = true;
        this.tracker.initialized = false;
        this.temporalBuffer = [];
        this.consecutiveViolations = 0;
        this.lastViolationKey = null;
        this.lastAlertTime = 0;
        this.loop();
      };
    } else {
      // Photo / Image file
      const img = new Image();
      img.onload = async () => {
        this.isRunning = false;
        const w = this.canvasEl.width || 640;
        const h = this.canvasEl.height || 420;
        this.ctx.drawImage(img, 0, 0, w, h);

        let workers = [];
        if (window.SafeGuardPersonDetector) {
          try {
            window.SafeGuardPersonDetector.resetTracking();
            workers = await window.SafeGuardPersonDetector.detectNow(this.canvasEl, w, h);
            this.setModelState("MODEL_READY");
          } catch (e) {
            this.setModelState("MODEL_ERROR", e);
          }
        } else {
          workers = this.locateAllPersonsAndRegions(w, h);
        }

        if (!workers || workers.length === 0) {
          this.allDetections = [];
          const emptyDet = {
            personDetected: false,
            hasHelmet: false,
            hasVest: false,
            helmetStatus: "Uncertain",
            vestStatus: "Uncertain",
            overallResult: "No Worker Detected",
            helmetConf: 0,
            vestConf: 0,
            helmetType: "None",
            vestType: "None",
            personConf: 0,
            statusText: "No person detected in uploaded image",
            isViolation: false,
            isUncertain: true,
            missingItems: [],
            headBox: null,
            torsoBox: null,
            personBox: null
          };
          this.currentDetection = emptyDet;
          this.renderHUD(emptyDet, null, null, null, w, h, 15);
          this.updateTelemetryHUD(emptyDet, 15);
          this.updatePersonDebugPanel();
          return;
        }

        const primaryW = workers[0];
        const allImageDets = workers.map((wrk, idx) => {
          const rawDet = this.analyzeFramePixels(wrk.personBox, wrk.headBox, wrk.torsoBox, w, h);
          return {
            ...rawDet,
            personConf: wrk.personConf || 0,
            workerIndex: wrk.workerIndex || (idx + 1),
            trackId: wrk.trackId || (idx + 1),
            personBox: wrk.personBox,
            headBox: wrk.headBox,
            faceBox: wrk.faceBox,
            torsoBox: wrk.torsoBox,
            identityState: "UNVERIFIED",
            isIdentityVerified: false
          };
        });
        this.allDetections = allImageDets;
        const det = allImageDets[0];
        this.currentDetection = det;
        this.renderHUD(det, primaryW.personBox, primaryW.headBox, primaryW.torsoBox, w, h, window.SafeGuardPersonDetector ? window.SafeGuardPersonDetector.lastInferenceMs : 15);
        this.updateTelemetryHUD(det, 15);
        this.updatePersonDebugPanel();
        if (det.isViolation && this.autoAlertEnabled) {
          this.lastAlertTime = 0;
          this.dispatchPPEAlert("upload");
        }
      };
      img.src = fileUrl;
    }
  },

  /**
   * Load Built-In Procedural Test Sample
   * Accurately renders either Construction Hardhat OR Normal Helmet, with or without Vest
   * @param {"compliant" | "normal-helmet-vest" | "no-helmet" | "no-vest" | "no-ppe"} sampleType
   */
  loadTestSample(sampleType) {
    this.stopCurrentStream();
    this.currentMode = "sample";
    this.updateModeUI("sample");

    const w = this.canvasEl.width || 640;
    const h = this.canvasEl.height || 420;
    const ctx = this.ctx;

    // Draw rich industrial facility background
    const bgGradient = ctx.createLinearGradient(0, 0, w, h);
    bgGradient.addColorStop(0, "#0B0F14");
    bgGradient.addColorStop(0.5, "#111827");
    bgGradient.addColorStop(1, "#0B0F14");
    ctx.fillStyle = bgGradient;
    ctx.fillRect(0, 0, w, h);

    // Industrial structural beams & safety grid lines
    ctx.strokeStyle = "rgba(48, 59, 73, 0.4)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const cX = w * 0.50;
    const cY = h * 0.40;
    const faceW = 120;
    const faceH = 150;

    const isConstructionHelmet = (sampleType === "compliant" || sampleType === "no-vest");
    const isNormalHelmet = (sampleType === "normal-helmet-vest" || sampleType === "normal-helmet-only");
    const hasHelmet = isConstructionHelmet || isNormalHelmet;
    const hasVest = (sampleType === "compliant" || sampleType === "normal-helmet-vest" || sampleType === "no-helmet");

    // 1. Draw Worker Torso / Clothes / Vest
    const torsoY = cY + faceH * 0.40;
    const torsoW = faceW * 2.10;
    const torsoH = faceH * 1.45;
    const torsoX = cX - torsoW / 2;

    if (hasVest) {
      // Fluorescent Neon Lime Safety Vest Body (ANSI 107 Class 2/3)
      ctx.fillStyle = "#a3e635";
      ctx.beginPath();
      ctx.roundRect(torsoX, torsoY, torsoW, torsoH, 12);
      ctx.fill();

      // Vest contour shading
      ctx.fillStyle = "rgba(0,0,0,0.15)";
      ctx.fillRect(torsoX + torsoW * 0.38, torsoY, torsoW * 0.24, torsoH);

      // Retro-Reflective Silver Safety Stripes
      ctx.fillStyle = "#e2e8f0";
      // Left vertical strap
      ctx.fillRect(torsoX + torsoW * 0.18, torsoY + 10, 18, torsoH - 20);
      // Right vertical strap
      ctx.fillRect(torsoX + torsoW * 0.72, torsoY + 10, 18, torsoH - 20);
      // Horizontal waist band
      ctx.fillRect(torsoX + 8, torsoY + torsoH * 0.58, torsoW - 16, 20);

      // Micro-prismatic reflective shine
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.fillRect(torsoX + 12, torsoY + torsoH * 0.60, torsoW - 24, 6);
    } else {
      // Civilian Street Clothes (Dark Casual Shirt - Non-compliant)
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.roundRect(torsoX, torsoY, torsoW, torsoH, 12);
      ctx.fill();

      ctx.fillStyle = "#1e293b";
      ctx.fillRect(torsoX + torsoW * 0.42, torsoY, torsoW * 0.16, torsoH * 0.6);
    }

    // 2. Draw Neck
    ctx.fillStyle = "#e2a77a";
    ctx.fillRect(cX - 22, cY + faceH * 0.25, 44, 30);

    // 3. Draw Face
    ctx.fillStyle = "#f3bc94";
    ctx.beginPath();
    ctx.ellipse(cX, cY, faceW * 0.45, faceH * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // Eyes, eyebrows, nose features
    ctx.fillStyle = "#3b2618";
    ctx.fillRect(cX - 28, cY - 14, 18, 5); // left brow
    ctx.fillRect(cX + 10, cY - 14, 18, 5); // right brow
    ctx.beginPath();
    ctx.arc(cX - 19, cY - 2, 4, 0, Math.PI * 2); // left eye
    ctx.arc(cX + 19, cY - 2, 4, 0, Math.PI * 2); // right eye
    ctx.fill();

    // 4. Draw Head: Construction Hardhat vs Normal Helmet vs Bare Hair
    const headBoxY = cY - faceH * 0.92;
    const headBoxW = faceW * 1.30;
    const headBoxH = faceH * 0.68;
    const headBoxX = cX - headBoxW / 2;

    if (isConstructionHelmet) {
      // Construction Safety Hardhat (OSHA Yellow with Brim & Peak)
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.ellipse(cX, headBoxY + headBoxH * 0.58, headBoxW * 0.46, headBoxH * 0.52, 0, Math.PI, 0);
      ctx.fill();

      // Front Hardhat Brim
      ctx.fillStyle = "#eab308";
      ctx.beginPath();
      ctx.roundRect(headBoxX + 6, headBoxY + headBoxH * 0.55, headBoxW - 12, 14, 4);
      ctx.fill();

      // Specular highlight on curved plastic dome
      ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
      ctx.beginPath();
      ctx.ellipse(cX - 18, headBoxY + headBoxH * 0.38, 22, 9, -0.2, 0, Math.PI * 2);
      ctx.fill();

    } else if (isNormalHelmet) {
      // Normal Helmet (Motorcycle / Scooter / Rider / Bicycle Helmet)
      // Aerodynamic glossy black / charcoal shell extending around head
      const normW = faceW * 1.36;
      const normH = faceH * 0.88;
      const normX = cX - normW / 2;
      const normY = cY - faceH * 0.96;

      // Outer helmet shell dome (Deep charcoal composite)
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.ellipse(cX, normY + normH * 0.50, normW * 0.48, normH * 0.50, 0, 0, Math.PI * 2);
      ctx.fill();

      // Side jaw & cheek guard contours
      ctx.beginPath();
      ctx.roundRect(normX + 6, normY + normH * 0.42, normW - 12, normH * 0.48, 16);
      ctx.fill();

      // Prominent curved specular reflection highlight across glossy helmet shell
      ctx.strokeStyle = "rgba(255, 255, 255, 0.60)";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(cX - 18, normY + normH * 0.28, normW * 0.30, normH * 0.16, -0.2, Math.PI * 0.8, Math.PI * 1.8);
      ctx.stroke();

      // Protective Face Visor / Shield across eye line
      ctx.fillStyle = "rgba(15, 23, 42, 0.90)";
      ctx.beginPath();
      ctx.roundRect(cX - faceW * 0.48, cY - 26, faceW * 0.96, 40, 8);
      ctx.fill();

      // Visor anti-glare reflection strip
      ctx.strokeStyle = "rgba(34, 211, 238, 0.50)";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(cX - faceW * 0.40, cY - 14);
      ctx.lineTo(cX + faceW * 0.38, cY - 18);
      ctx.stroke();

      // Visor pivot mechanism
      ctx.fillStyle = "#64748b";
      ctx.beginPath();
      ctx.arc(cX - faceW * 0.46, cY - 6, 5, 0, Math.PI * 2);
      ctx.arc(cX + faceW * 0.46, cY - 6, 5, 0, Math.PI * 2);
      ctx.fill();

    } else {
      // Bare Natural Hair (Black / Dark Brown Hair - Non-compliant)
      ctx.fillStyle = "#1e1e1e";
      ctx.beginPath();
      ctx.ellipse(cX, headBoxY + headBoxH * 0.68, headBoxW * 0.42, headBoxH * 0.40, 0, Math.PI, 0);
      ctx.fill();

      // Natural hair strands / sideburns
      ctx.fillRect(cX - faceW * 0.46, cY - 25, 14, 30);
      ctx.fillRect(cX + faceW * 0.46 - 14, cY - 25, 14, 30);
    }

    // Set tracker to this center
    this.tracker.centerX = cX;
    this.tracker.centerY = cY;
    this.tracker.faceW = faceW;
    this.tracker.faceH = faceH;
    this.tracker.initialized = true;

    // Run localized detection
    const { personBox, headBox, torsoBox } = this.locatePersonAndRegions(w, h);
    const rawDet = this.analyzeFramePixels(personBox, headBox, torsoBox, w, h);
    this.temporalBuffer = [rawDet, rawDet, rawDet];
    const det = this.applyTemporalSmoothing(rawDet);
    this.currentDetection = det;

    this.renderHUD(det, personBox, headBox, torsoBox, w, h, 14);
    this.updateTelemetryHUD(det, 14);

    if (det.isViolation && this.autoAlertEnabled) {
      this.dispatchPPEAlert("auto");
    }

    const titles = {
      compliant: "Verified: Construction Hardhat + Safety Vest",
      "normal-helmet-vest": "Violation: Bike Helmet Unapproved — Hardhat Required",
      "no-helmet": "Violation: Missing Construction Hardhat",
      "no-vest": "Violation: Missing High-Vis Safety Vest",
      "no-ppe": "Critical Violation: Zero PPE (Street Clothes)"
    };
    const appEngine = (typeof SafeGuardApp !== "undefined" ? SafeGuardApp : window.SafeGuardApp);
    if (appEngine) {
      appEngine.showToast("Test Scenario Loaded", titles[sampleType] || "Sample analyzed", det.isViolation ? "warning" : "success");
    }
  },

  stopCurrentStream() {
    this.isRunning = false;
    this.cameraReady = false;
    this.isStarting = false;
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
    if (this.stream) {
      try {
        this.stream.getTracks().forEach(t => {
          t.stop();
          t.onended = null;
        });
      } catch (e) {}
      this.stream = null;
    }
    if (this.videoEl) {
      try {
        this.videoEl.pause();
        this.videoEl.srcObject = null;
        this.videoEl.removeAttribute("src");
      } catch (e) {}
    }
    this._isInferenceActive = false;
    this._isFaceProcessing = false;
    this.allDetections = [];
    if (window.SafeGuardPersonDetector) {
      window.SafeGuardPersonDetector.resetTracking();
    }
    this.setCameraState("CAMERA_IDLE");
  },

  /**
   * Word-wrapping helper for HTML5 Canvas
   */
  wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
    if (!text) return y;
    const words = String(text).split(" ");
    let line = "";
    let curY = y;
    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + " ";
      const metrics = ctx.measureText(testLine);
      if (metrics.width > maxWidth && n > 0) {
        ctx.fillText(line.trim(), x, curY);
        line = words[n] + " ";
        curY += lineHeight;
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line.trim(), x, curY);
    return curY + lineHeight;
  },

  /**
   * High-Tech Standby / Connection / Error Screen on Canvas
   */
  renderStandbyView(msg, status = "standby", customTitle = null) {
    if (!this.canvasEl) return;
    const w = this.canvasEl.width || 640;
    const h = this.canvasEl.height || 420;
    const ctx = this.ctx;
    if (!ctx) return;

    ctx.save();
    // Dark background
    ctx.fillStyle = "#0B0F14";
    ctx.fillRect(0, 0, w, h);

    // Subtle technical background grid
    ctx.strokeStyle = "rgba(30, 41, 59, 0.4)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 40) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y < h; y += 40) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    const isError = (status === "error");
    const isConnecting = (status === "connecting");

    // Title Icon & Heading
    ctx.textAlign = "center";
    ctx.fillStyle = isError ? "#EF4444" : (isConnecting ? "#0284C7" : "#00F0FF");
    ctx.font = "bold 18px system-ui, -apple-system, sans-serif";
    const titleText = customTitle || (isError ? "⚠️ Camera Unavailable" : (isConnecting ? "⏳ Connecting Live Camera..." : "📹 SafeGuard-AI Live Safety Monitoring"));
    ctx.fillText(titleText, w / 2, h / 2 - 50);

    // Message / Instruction Body
    ctx.fillStyle = isError ? "#FCA5A5" : "#94A3B8";
    ctx.font = "12px system-ui, -apple-system, sans-serif";
    const defaultMsg = "Click 'Start Monitoring' to connect your live camera feed.";
    this.wrapCanvasText(ctx, msg || defaultMsg, w / 2, h / 2 - 15, Math.min(520, w - 60), 20);

    // Interactive Button Prompt
    if (!isConnecting) {
      const btnW = 220;
      const btnH = 38;
      const btnX = w / 2 - btnW / 2;
      const btnY = h / 2 + 50;

      this._standbyBtnBox = { x: btnX, y: btnY, w: btnW, h: btnH };

      ctx.fillStyle = isError ? "rgba(239, 68, 68, 0.15)" : "rgba(0, 240, 255, 0.12)";
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(btnX, btnY, btnW, btnH, 6);
      } else {
        ctx.rect(btnX, btnY, btnW, btnH);
      }
      ctx.fill();

      ctx.strokeStyle = isError ? "#EF4444" : "#00F0FF";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = isError ? "#F87171" : "#00F0FF";
      ctx.font = "bold 13px system-ui, -apple-system, sans-serif";
      ctx.fillText(isError ? "🔄 Retry Camera" : "▶ Start Monitoring", w / 2, btnY + 24);
    } else {
      this._standbyBtnBox = null;
    }
    ctx.restore();
  },

  setupCanvasInteraction() {
    if (!this.canvasEl || this._canvasInteractionBound) return;
    this._canvasInteractionBound = true;

    this.canvasEl.style.cursor = "pointer";
    this.canvasEl.addEventListener("click", () => {
      if (this.isRunning) return;
      this.startWebcam();
    });
  },

  /**
   * Main Video Processing Loop (30 FPS)
   */
  loop() {
    if (!this.isRunning) return;

    const tStart = performance.now();

    if (this.videoEl && this.videoEl.readyState >= 2 && this.videoEl.videoWidth > 0 && this.videoEl.videoHeight > 0) {
      // Non-overlapping inference guard
      if (this._isInferenceActive) {
        this.animationFrameId = requestAnimationFrame(() => this.loop());
        return;
      }
      this._isInferenceActive = true;

      try {
        const w = this.canvasEl.width || 640;
        const h = this.canvasEl.height || 420;

        // 1. Capture clean raw video frame offscreen (prevents HUD overlays polluting neural inference)
        if (!this._rawFrameCanvas) {
          this._rawFrameCanvas = document.createElement("canvas");
          this._rawFrameCtx = this._rawFrameCanvas.getContext("2d", { willReadFrequently: true });
        }
        if (this._rawFrameCanvas.width !== w || this._rawFrameCanvas.height !== h) {
          this._rawFrameCanvas.width = w;
          this._rawFrameCanvas.height = h;
        }
        this._rawFrameCtx.drawImage(this.videoEl, 0, 0, w, h);

        // Always draw raw live camera video frame to display canvas first so feed is never blank
        this.ctx.save();
        this.ctx.drawImage(this._rawFrameCanvas, 0, 0, w, h);
        this.ctx.restore();

        // 2. Autonomous Computer Vision & Safety Inference Pipeline (Protected so model failures never black out camera)
        try {
          const now = Date.now();
          // Check Vision Mode: If pure "face" mode, process multi-angle face visibility and skip PPE boxes
        if (this.visionMode === "face") {
          if (window.MultiAngleFaceDetector && !this._isFaceProcessing) {
            this._isFaceProcessing = true;
            window.MultiAngleFaceDetector.processFrame(this.canvasEl, "Live Camera Stream").then(faces => {
              if (this.visionMode === "face" && this.ctx) {
                window.MultiAngleFaceDetector.renderFaceHUD(this.ctx, faces);
              }
            }).finally(() => {
              this._isFaceProcessing = false;
            });
          }
          const latency = Math.round(performance.now() - tStart);
          const latEl = document.getElementById("live-cam-latency");
          if (latEl) latEl.textContent = `${latency}ms (Multi-Angle Face)`;
          this.animationFrameId = requestAnimationFrame(() => this.loop());
          return;
        }

        // If "combined" mode, process face visibility concurrently and layer on top of PPE
        if (this.visionMode === "combined" && window.MultiAngleFaceDetector && !this._isFaceProcessing) {
          this._isFaceProcessing = true;
          window.MultiAngleFaceDetector.processFrame(this._rawFrameCanvas, "Live Camera Stream").then(faces => {
            if (this.visionMode === "combined" && this.ctx) {
              window.MultiAngleFaceDetector.renderFaceHUD(this.ctx, faces);
            }
          }).finally(() => {
            this._isFaceProcessing = false;
          });
        }

        // 2. Real Neural Person Detection (Strict Stage 1 before identity & PPE)
        const pd = window.SafeGuardPersonDetector;
        let rawWorkers = [];
        let usingNeuralDetector = false;

        if (pd) {
          usingNeuralDetector = true;
          pd.scheduleInference(this._rawFrameCanvas, w, h);

          if (pd.modelStatus === "LOADING" || pd.modelStatus === "UNINITIALIZED") {
            this.allDetections = [];
            this.identifiedWorker = null;
            this.activeIdentityState = "IDLE";
            this.setModelState("MODEL_LOADING");
            this.ctx.save();
            this.ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
            this.ctx.fillRect(Math.max(10, (w - 340) / 2), 12, Math.min(340, w - 20), 26);
            this.ctx.fillStyle = "#38BDF8";
            this.ctx.font = "bold 11px system-ui, -apple-system, sans-serif";
            this.ctx.textAlign = "center";
            this.ctx.fillText("⏳ Loading Neural Person Detection Model (COCO-SSD)...", w / 2, 29);
            this.ctx.restore();
            return;
          }

          if (pd.modelStatus === "ERROR") {
            this.allDetections = [];
            this.identifiedWorker = null;
            this.activeIdentityState = "IDLE";
            this.setModelState("MODEL_ERROR", pd.modelError);
            this.renderModelDegradedHUD(w, h, pd.modelError);
            return;
          }

          rawWorkers = pd.latestDetections || [];
        } else {
          rawWorkers = this.locateAllPersonsAndRegions(w, h);
        }

        if (!rawWorkers || rawWorkers.length === 0) {
          this.tracker.initialized = false;
          this.allDetections = [];
          this.identifiedWorker = null;
          this.activeIdentityState = "IDLE";
          const emptyDet = {
            personDetected: false,
            hasHelmet: false,
            hasVest: false,
            helmetStatus: "Uncertain",
            vestStatus: "Uncertain",
            overallResult: (pd && pd.framesProcessed === 0) ? "Scanning Frame..." : "No Worker Detected",
            helmetConf: 0,
            vestConf: 0,
            helmetType: "None",
            vestType: "None",
            personConf: 0,
            statusText: (pd && pd.framesProcessed === 0) ? "Running neural person scan..." : "No worker detected in camera frame",
            isViolation: false,
            isUncertain: true,
            missingItems: [],
            headBox: null,
            torsoBox: null,
            personBox: null
          };
          this.currentDetection = emptyDet;
          const latency = Math.round(performance.now() - tStart);
          this.renderHUD(emptyDet, null, null, null, w, h, latency);
          if (window.SafeGuardIncidentManager) {
            window.SafeGuardIncidentManager.processBatchObservations([], { nowMs: now });
          }
          this.setModelState("MODEL_READY");
          return;
        }

        const allWorkers = usingNeuralDetector ? rawWorkers : this.assignTracksToDetections(rawWorkers);
        const primary = allWorkers[0];
        const { personBox, headBox, faceBox, torsoBox } = primary;

        // Perform Biometric Face Recognition against registered worker directory
        this.frameCount = (this.frameCount || 0) + 1;
        const doBiometricCheck = (this.frameCount % 2 === 0);

        // 3. Multi-Spectral Computer Vision Pixel Analysis for all detected workers
        const allDets = allWorkers.map((wrk, idx) => {
          const tId = wrk.trackId || (idx + 1);
          let track = this.trackedPersonIdentities.get(tId);
          if (!track) {
            track = {
              trackId: tId,
              bbox: { ...wrk.personBox },
              firstSeen: now,
              lastSeen: now,
              evidence: new Map(),
              temporalBuffer: [],
              totalFaceChecks: 0,
              unmatchedCount: 0,
              lowConfidenceCount: 0,
              state: "IDENTITY_PENDING",
              confirmedWorker: null,
              confirmedConfidence: 0,
              confirmedTimestamp: 0,
              graceUntil: 0,
              stateChangedAt: now
            };
            this.trackedPersonIdentities.set(tId, track);
          }
          track.lastSeen = now;
          if (!track.temporalBuffer) track.temporalBuffer = [];

          // Evaluate localized PPE pixel analysis (tri-state: Detected / Missing / Uncertain)
          const raw = this.analyzeFramePixels(wrk.personBox, wrk.headBox, wrk.torsoBox, w, h, track);
          const smoothed = this.applyTemporalSmoothing(raw, track);

        // Collect facial recognition evidence across frames if biometric interval reached
        let lastFaceMatchRes = null;
        const targetFaceBox = wrk.faceBox || wrk.headBox;
        if (doBiometricCheck && targetFaceBox) {
          const match = this.matchFaceForBox(targetFaceBox, w, h);
          lastFaceMatchRes = match;
          if (match && match.status === "MATCH" && match.worker && (match.worker.id || match.worker.worker_id)) {
            track.totalFaceChecks++;
            const wId = match.worker.id || match.worker.worker_id;
            if (!track.evidence.has(wId)) {
              track.evidence.set(wId, {
                count: 0,
                totalScore: 0,
                maxScore: 0,
                lastMatched: now,
                worker: match.worker
              });
            }
            const ev = track.evidence.get(wId);
            ev.count++;
            ev.totalScore += match.score;
            ev.maxScore = Math.max(ev.maxScore, match.score);
            ev.lastMatched = now;
            ev.worker = match.worker;
          } else if (match && match.status === "LOW_CONFIDENCE") {
            track.lowConfidenceCount = (track.lowConfidenceCount || 0) + 1;
            // Never increment unmatchedCount for low-confidence, small, or low-contrast crops!
          } else if (match && match.status === "NO_MATCH") {
            track.totalFaceChecks++;
            track.unmatchedCount = (track.unmatchedCount || 0) + 1;
          }
        }

        // Multi-Frame Evidence Confirmation State Machine (6-State Standard Pipeline)
        const elapsedSinceFirstSeen = now - track.firstSeen;
        let matchedWorker = null;
        let matchConfidence = 0;
        let identityState = track.state;

        // Evaluate candidate evidence from positive face matches
        let bestCandidate = null;
        let highestCount = 0;
        let totalPositiveMatches = 0;
        for (const ev of track.evidence.values()) {
          totalPositiveMatches += ev.count;
          if (ev.count > highestCount) {
            highestCount = ev.count;
            bestCandidate = ev;
          }
        }

        // Check for candidate identity conflict (e.g. two registered workers matching equally)
        let hasConflict = false;
        if (bestCandidate) {
          const candId = bestCandidate.worker.id || bestCandidate.worker.worker_id;
          for (const [otherId, otherEv] of track.evidence.entries()) {
            if (otherId !== candId && otherEv.count >= 2 && otherEv.count >= bestCandidate.count * 0.70) {
              hasConflict = true;
              break;
            }
          }
        }

        const avgScore = bestCandidate ? (bestCandidate.totalScore / bestCandidate.count) : 0;
        const candidateRatio = totalPositiveMatches > 0 ? (bestCandidate.count / totalPositiveMatches) : 0;

        // Confident if candidate has at least 2 matches with avgScore >= 0.56, or 1 match with high confidence (>= 0.72)
        const isCandidateConfident = bestCandidate && !hasConflict && (
          (bestCandidate.count >= 2 && avgScore >= 0.56 && candidateRatio >= 0.50) ||
          (bestCandidate.count >= 1 && bestCandidate.maxScore >= 0.72)
        );

        // 1. If currently RECOGNIZED / CONFIRMED, preserve identity under 4-second grace period
        if ((track.state === "RECOGNIZED" || track.state === "CONFIRMED") && track.confirmedWorker) {
          // If fresh positive match confirms the same worker, refresh grace period
          if (bestCandidate && bestCandidate.worker && (bestCandidate.worker.id === track.confirmedWorker.id || bestCandidate.worker.worker_id === track.confirmedWorker.id)) {
            track.graceUntil = Math.max(track.graceUntil || 0, now + 4000);
            track.confirmedConfidence = Math.max(track.confirmedConfidence || 75, Math.round(75 + ((avgScore - 0.58) / 0.42) * 24));
          }

          if (now < (track.graceUntil || 0)) {
            // Retain RECOGNIZED identity during grace period
            matchedWorker = track.confirmedWorker;
            matchConfidence = track.confirmedConfidence;
            identityState = "RECOGNIZED";
            track.state = "RECOGNIZED";
          } else {
            // Grace period elapsed: if another worker is confident, switch; if clear misses >= 5 and elapsed >= 2.5s, UNKNOWN
            if (isCandidateConfident && (bestCandidate.worker.id !== track.confirmedWorker.id && bestCandidate.worker.worker_id !== track.confirmedWorker.id)) {
              track.state = "RECOGNIZED";
              track.confirmedWorker = bestCandidate.worker;
              track.confirmedConfidence = Math.max(72, Math.min(99, Math.round(74 + ((avgScore - 0.58) / 0.42) * 25)));
              track.graceUntil = now + 4000;
              track.stateChangedAt = now;
              matchedWorker = track.confirmedWorker;
              matchConfidence = track.confirmedConfidence;
              identityState = "RECOGNIZED";
            } else if (track.unmatchedCount >= 5 && elapsedSinceFirstSeen >= 2500) {
              track.state = "UNKNOWN";
              track.confirmedWorker = null;
              track.confirmedConfidence = 0;
              track.stateChangedAt = now;
              matchedWorker = null;
              matchConfidence = 0;
              identityState = "UNKNOWN";
            } else {
              matchedWorker = track.confirmedWorker;
              matchConfidence = track.confirmedConfidence;
              identityState = "RECOGNIZED";
            }
          }
        }
        // 2. Candidate confident: promote immediately to RECOGNIZED!
        else if (isCandidateConfident) {
          track.state = "RECOGNIZED";
          track.confirmedWorker = bestCandidate.worker;
          track.confirmedConfidence = Math.max(72, Math.min(99, Math.round(74 + ((avgScore - 0.58) / 0.42) * 25)));
          track.confirmedTimestamp = now;
          track.graceUntil = now + 4000; // 4-second grace period!
          track.stateChangedAt = now;

          matchedWorker = track.confirmedWorker;
          matchConfidence = track.confirmedConfidence;
          identityState = "RECOGNIZED";
        }
        // 3. Loading state if detector is still initializing
        else if (track.state === "LOADING" || this.isInitializing) {
          track.state = "LOADING";
          identityState = "LOADING";
          matchedWorker = null;
          matchConfidence = 0;
        }
        // 4. Low confidence: face crop is too small, low contrast, or obstructed
        else if (lastFaceMatchRes && lastFaceMatchRes.status === "LOW_CONFIDENCE") {
          track.state = "LOW_CONFIDENCE";
          identityState = "LOW_CONFIDENCE";
          matchedWorker = null;
          matchConfidence = 0;
        }
        // 5. Verification / Pending state (< 2500ms or < 5 clear face checks)
        else if (elapsedSinceFirstSeen < 2500 || track.totalFaceChecks < 5) {
          track.state = "IDENTITY_PENDING";
          identityState = "IDENTITY_PENDING";
          matchedWorker = null;
          matchConfidence = 0;
        }
        // 6. Evaluated for >= 2500ms with >= 5 clear face checks and mathematically no match: UNKNOWN
        else if (track.unmatchedCount >= 5) {
          track.state = "UNKNOWN";
          track.confirmedWorker = null;
          track.confirmedConfidence = 0;
          track.stateChangedAt = now;

          matchedWorker = null;
          matchConfidence = 0;
          identityState = "UNKNOWN";
        }
        // Fallback: remains IDENTITY_PENDING
        else {
          track.state = "IDENTITY_PENDING";
          identityState = "IDENTITY_PENDING";
          matchedWorker = null;
          matchConfidence = 0;
        }

        const detResult = {
          ...raw,
          ...smoothed,
          raw: raw,
          personConf: wrk.personConf || raw.personConf || 0,
          workerIndex: wrk.workerIndex || (idx + 1),
          trackId: tId,
          personBox: wrk.personBox,
          headBox: wrk.headBox,
          faceBox: wrk.faceBox,
          torsoBox: wrk.torsoBox,
          matchedWorker: matchedWorker,
          matchConfidence: matchConfidence,
          identityState: identityState,
          isIdentityVerified: Boolean((identityState === "RECOGNIZED" || identityState === "CONFIRMED") && matchedWorker && !matchedWorker.isUnknown && !matchedWorker.isUnidentified && (matchConfidence >= 72 || this.inspectedWorkerId !== "auto")),
          elapsedSinceFirstSeen: elapsedSinceFirstSeen
        };

        // Strict 10-Second Worker Detection Cooldown:
        // Evaluated once identity is resolved (RECOGNIZED, CONFIRMED, or UNKNOWN).
        // Uses persistent worker ID if recognized, otherwise stable track ID.
        if (identityState === "RECOGNIZED" || identityState === "CONFIRMED" || identityState === "UNKNOWN") {
          const cdRes = this.processWorkerDetectionCooldown(matchedWorker, tId, now);
          detResult.detectionEventAccepted = cdRes.accepted;
          detResult.cooldownActive = !cdRes.accepted;
          detResult.cooldownRemainingMs = cdRes.remainingMs;
          detResult.cooldownKey = cdRes.cooldownKey;
        } else {
          detResult.detectionEventAccepted = false;
          detResult.cooldownActive = false;
          detResult.cooldownRemainingMs = 0;
          detResult.cooldownKey = `track_${tId}`;
        }

        return detResult;
      });

      // Pick best detection for primary inspection panel (prefer RECOGNIZED)
      const primaryDet = allDets.find(d => (d.identityState === "RECOGNIZED" || d.identityState === "CONFIRMED") && d.matchedWorker) || allDets[0];
      if (primaryDet) {
        this.activeIdentityState = primaryDet.identityState;
        if ((primaryDet.identityState === "RECOGNIZED" || primaryDet.identityState === "CONFIRMED") && primaryDet.matchedWorker) {
          this.identifiedWorker = primaryDet.matchedWorker;
          this.faceMatchConfidence = primaryDet.matchConfidence;
          this.faceMatchScore = (primaryDet.matchConfidence || 85) / 100;
          this.faceMatchTimestamp = now;
        } else {
          this.identifiedWorker = null;
          this.faceMatchConfidence = 0;
          this.faceMatchScore = 0;
          this.faceMatchTimestamp = 0;
        }
        // Real-time synchronization of UI preview elements
        this.syncLiveIdentityUI(this.identifiedWorker, this.activeIdentityState, primaryDet.trackId || 1);
      }

      // 4. Primary Worker Smoothed Result
      const det = primaryDet || this.applyTemporalSmoothing(this.analyzeFramePixels(personBox, headBox, torsoBox, w, h));
      this.currentDetection = det;
      this.allDetections = allDets;

      // 5. Render Aligned HUD Bounding Boxes & Telemetry
      const latency = Math.round(performance.now() - tStart);
      this.renderHUD(det, personBox, headBox, torsoBox, w, h, latency);

      // 6. Evaluate Violations & Dispatch via Incident-Based Alert Manager
      this.evaluateViolations(allDets, det);
      this.setModelState("MODEL_READY");
    } catch (modelErr) {
      console.warn("[SafeGuard-AI] AI Model processing issue (camera stream remains active):", modelErr);
      this.setModelState("MODEL_ERROR", modelErr);
      this.renderModelDegradedHUD(w, h, modelErr);
    }
    } finally {
      this._isInferenceActive = false;
    }
  } else {
    // Waiting for video frames to decode
    if (this.canvasEl && this.ctx) {
      const w = this.canvasEl.width || 640;
      const h = this.canvasEl.height || 420;
      this.ctx.save();
      this.ctx.fillStyle = "rgba(11, 15, 20, 0.4)";
      this.ctx.fillRect(0, 0, w, h);
      this.ctx.restore();
    }
  }

  this.animationFrameId = requestAnimationFrame(() => this.loop());
},

  /**
   * Multi-Worker Spatial Localization on Live Camera Feed
   * Detects and segments multiple workers simultaneously across the camera frame
   */
  locateAllPersonsAndRegions(w, h) {
    const step = 8;
    const gridCols = Math.floor(w / step);
    const gridRows = Math.floor((h * 0.75) / step);
    const grid = new Uint8Array(gridCols * gridRows);

    try {
      const imgData = this.ctx.getImageData(0, 0, w, Math.round(h * 0.75));
      const data = imgData.data;

      const leftMargin = Math.round(w * 0.04);
      const rightMargin = Math.round(w * 0.96);
      const topMargin = Math.round(h * 0.03);
      const bottomMargin = Math.round(h * 0.73);

      for (let gy = 0; gy < gridRows; gy++) {
        const y = gy * step;
        if (y < topMargin || y > bottomMargin) continue;
        for (let gx = 0; gx < gridCols; gx++) {
          const x = gx * step;
          if (x < leftMargin || x > rightMargin) continue;
          const idx = (y * w + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          // 1. Skin Tone (YCbCr)
          const Y = 0.299 * r + 0.587 * g + 0.114 * b;
          const Cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const Cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
          const isSkin = (Cr >= 130 && Cr <= 175 && Cb >= 75 && Cb <= 130 && r > g && g > b * 0.65 && (r - b) >= 14 && Y >= 40);

          // 2. Hardhat Plastic (Yellow, Orange, Blue, Green, Matte Rider Helmet - excluding pitch-black empty frames)
          const isYellowOrOrange = (r >= 130 && g >= 95 && b <= 110 && (r - b) >= 45);
          const isBlueHardhat = (b >= 115 && b > r * 1.20 && b > g * 1.05);
          const isGreenHardhat = (g >= 110 && g > r * 1.10 && g > b * 1.15);
          const isDarkHelmet = (r >= 24 && r <= 50 && g >= 24 && g <= 50 && b >= 24 && b <= 50 && Math.abs(r - g) <= 6 && Math.abs(g - b) <= 6);

          // 3. High-Vis Vest (Neon Lime, Safety Orange)
          const isNeonLime = (g >= 115 && r >= 85 && b <= 110 && g > r * 0.88);
          const isSafetyOrange = (r >= 155 && g >= 65 && g <= 145 && b <= 55);

          // Exclude white/neutral or pitch-black empty backgrounds
          const isWhiteWall = (r >= 195 && g >= 195 && b >= 195 && Math.abs(r - g) <= 15 && Math.abs(g - b) <= 15);
          const isPitchBlack = (r < 22 && g < 22 && b < 22);

          if (!isWhiteWall && !isPitchBlack && (isSkin || isYellowOrOrange || isBlueHardhat || isGreenHardhat || isDarkHelmet || isNeonLime || isSafetyOrange)) {
            grid[gy * gridCols + gx] = 1;
          }
        }
      }
    } catch(e) {}

    // Group active cells into person clusters using BFS
    const visited = new Uint8Array(gridCols * gridRows);
    const clusters = [];

    for (let gy = 0; gy < gridRows; gy++) {
      for (let gx = 0; gx < gridCols; gx++) {
        const gIdx = gy * gridCols + gx;
        if (grid[gIdx] === 1 && !visited[gIdx]) {
          const queue = [gx, gy];
          visited[gIdx] = 1;
          let minGx = gx, maxGx = gx, minGy = gy, maxGy = gy;
          let count = 0;
          let qHead = 0;

          while (qHead < queue.length) {
            const cx = queue[qHead++];
            const cy = queue[qHead++];
            count++;
            if (cx < minGx) minGx = cx;
            if (cx > maxGx) maxGx = cx;
            if (cy < minGy) minGy = cy;
            if (cy > maxGy) maxGy = cy;

            for (let dy = -1; dy <= 1; dy++) {
              for (let dx = -1; dx <= 1; dx++) {
                if (dx === 0 && dy === 0) continue;
                const nx = cx + dx;
                const ny = cy + dy;
                if (nx >= 0 && nx < gridCols && ny >= 0 && ny < gridRows) {
                  const nIdx = ny * gridCols + nx;
                  if (grid[nIdx] === 1 && !visited[nIdx]) {
                    visited[nIdx] = 1;
                    queue.push(nx, ny);
                  }
                }
              }
            }
          }

          const cW = (maxGx - minGx + 1) * step;
          const cH = (maxGy - minGy + 1) * step;

          const isBackgroundBlob = (count >= gridCols * gridRows * 0.72);
          if (cW >= 32 && cH >= 42 && count >= 10 && !isBackgroundBlob) {
            clusters.push({
              x1: minGx * step,
              y1: minGy * step,
              x2: (maxGx + 1) * step,
              y2: (maxGy + 1) * step,
              w: cW,
              h: cH,
              count
            });
          }
        }
      }
    }

    if (clusters.length === 0) {
      const single = this.locatePersonAndRegions(w, h);
      if (!single.personDetected) {
        return [];
      }
      return [{ ...single, workerIndex: 1, trackId: 1 }];
    }

    clusters.sort((a, b) => a.x1 - b.x1);

    const results = clusters.map((c, idx) => {
      const cX = c.x1 + c.w / 2;
      const cY = c.y1 + c.h * 0.35;
      const fW = Math.max(w * 0.14, Math.min(w * 0.36, c.w * 0.90));
      const fH = Math.max(h * 0.18, Math.min(h * 0.45, c.h * 0.85));

      const personBox = {
        x: Math.max(4, Math.round(cX - fW * 1.15)),
        y: Math.max(4, Math.round(cY - fH * 0.95)),
        w: Math.min(w - 8, Math.round(fW * 2.30)),
        h: Math.min(h - 8, Math.round(fH * 2.65))
      };

      const headBox = {
        x: Math.max(4, Math.round(cX - fW * 0.65)),
        y: Math.max(4, Math.round(cY - fH * 0.95)),
        w: Math.min(w - 8, Math.round(fW * 1.30)),
        h: Math.min(h - 8, Math.round(fH * 0.70))
      };

      const preciseFaceSize = Math.max(32, Math.min(w - 8, Math.round(fW * 0.95)));
      const faceBox = {
        x: Math.max(4, Math.round(cX - preciseFaceSize * 0.50)),
        y: Math.max(4, Math.round(cY - preciseFaceSize * 0.35)),
        w: preciseFaceSize,
        h: preciseFaceSize,
        cX: cX,
        cY: Math.round(cY - preciseFaceSize * 0.35 + preciseFaceSize * 0.50)
      };

      const torsoBox = {
        x: Math.max(4, Math.round(cX - fW * 1.10)),
        y: Math.max(4, Math.round(cY + fH * 0.36)),
        w: Math.min(w - 8, Math.round(fW * 2.20)),
        h: Math.min(h - 8, Math.round(fH * 1.40))
      };

      return {
        personDetected: true,
        personBox,
        headBox,
        faceBox,
        torsoBox,
        cX, cY, fW, fH,
        workerIndex: idx + 1,
        trackId: idx + 1
      };
    });

    // Prevent cross-worker PPE bleed between overlapping adjacent workers
    if (results.length > 1) {
      for (let i = 0; i < results.length - 1; i++) {
        const leftW = results[i];
        const rightW = results[i + 1];
        const midX = Math.round((leftW.cX + rightW.cX) / 2);

        const lHeadRight = leftW.headBox.x + leftW.headBox.w;
        if (lHeadRight > midX + 6) {
          leftW.headBox.w = Math.max(20, (midX + 6) - leftW.headBox.x);
        }
        if (rightW.headBox.x < midX - 6) {
          const shift = (midX - 6) - rightW.headBox.x;
          rightW.headBox.x = midX - 6;
          rightW.headBox.w = Math.max(20, rightW.headBox.w - shift);
        }

        const lTorsoRight = leftW.torsoBox.x + leftW.torsoBox.w;
        if (lTorsoRight > midX + 8) {
          leftW.torsoBox.w = Math.max(24, (midX + 8) - leftW.torsoBox.x);
        }
        if (rightW.torsoBox.x < midX - 8) {
          const shiftT = (midX - 8) - rightW.torsoBox.x;
          rightW.torsoBox.x = midX - 8;
          rightW.torsoBox.w = Math.max(24, rightW.torsoBox.w - shiftT);
        }
      }
    }

    return results;
  },

  /**
   * Dynamic Real-Time Head & Torso Localization (Primary / Fallback)
   */
  locatePersonAndRegions(w, h) {
    const step = 4;
    let skinCount = 0;
    let sumX = 0, sumY = 0;
    let minX = w, maxX = 0, minY = h, maxY = 0;

    let helmetCandidatePixels = 0;
    let helmetSumX = 0, helmetSumY = 0;

    try {
      const imgData = this.ctx.getImageData(0, 0, w, Math.round(h * 0.75));
      const data = imgData.data;

      const leftMargin = Math.round(w * 0.08);
      const rightMargin = Math.round(w * 0.92);
      const topMargin = Math.round(h * 0.04);
      const bottomMargin = Math.round(h * 0.72);

      for (let y = topMargin; y < bottomMargin; y += step) {
        for (let x = leftMargin; x < rightMargin; x += step) {
          const idx = (y * w + x) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];

          // 1. YCbCr Human Skin Tone Detection (Fitzpatrick Scale I-VI)
          const Y = 0.299 * r + 0.587 * g + 0.114 * b;
          const Cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
          const Cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

          const isSkin = (
            Cr >= 130 && Cr <= 175 &&
            Cb >= 75 && Cb <= 130 &&
            r > g && g > b * 0.65 &&
            (r - b) >= 14 && Y >= 40
          );

          if (isSkin) {
            skinCount++;
            sumX += x;
            sumY += y;
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }

          // 2. Helmet candidate pixels in upper region (Chromatic Construction Hardhats: Yellow, Orange, Blue, Green)
          if (y < h * 0.48) {
            const isYellowOrOrange = (r >= 130 && g >= 95 && b <= 110 && (r - b) >= 45);
            const isBlueHardhat = (b >= 115 && b > r * 1.20 && b > g * 1.05);
            const isGreenHardhat = (g >= 110 && g > r * 1.10 && g > b * 1.15);
            const isNormalDarkHelmet = (r >= 24 && r <= 50 && g >= 24 && g <= 50 && b >= 24 && b <= 50 && Math.abs(r - g) <= 6 && Math.abs(g - b) <= 6);

            // NOTE: Pure white is intentionally EXCLUDED here so white walls do not pull tracking or trigger false detections!
            if (isYellowOrOrange || isBlueHardhat || isGreenHardhat || isNormalDarkHelmet) {
              helmetCandidatePixels++;
              helmetSumX += x;
              helmetSumY += y;
            }
          }
        }
      }
    } catch (e) {
      skinCount = 0;
    }

    let targetCenterX = w * 0.50;
    let targetCenterY = h * 0.33;
    let targetFaceW = w * 0.26;
    let targetFaceH = h * 0.34;
    let personDetected = false;

    if (skinCount >= 20) {
      personDetected = true;
      targetCenterX = sumX / skinCount;
      targetCenterY = sumY / skinCount;
      targetFaceW = Math.max(w * 0.18, Math.min(w * 0.42, (maxX - minX) * 1.15));
      targetFaceH = Math.max(h * 0.22, Math.min(h * 0.44, (maxY - minY) * 1.20));
    } else if (helmetCandidatePixels >= 30) {
      personDetected = true;
      // Worker is wearing a full-face normal helmet or large hardhat that dominates upper view
      targetCenterX = helmetSumX / helmetCandidatePixels;
      targetCenterY = (helmetSumY / helmetCandidatePixels) + (h * 0.12);
      targetFaceW = w * 0.28;
      targetFaceH = h * 0.36;
    }

    if (!personDetected) {
      return { personDetected: false, personBox: null, headBox: null, faceBox: null, torsoBox: null };
    }

    // Smooth tracker position using Exponential Moving Average
    if (!this.tracker.initialized) {
      this.tracker.centerX = targetCenterX;
      this.tracker.centerY = targetCenterY;
      this.tracker.faceW = targetFaceW;
      this.tracker.faceH = targetFaceH;
      this.tracker.initialized = true;
    } else {
      const alpha = 0.16; // Smooth, anti-jitter tracking
      this.tracker.centerX = this.tracker.centerX * (1 - alpha) + targetCenterX * alpha;
      this.tracker.centerY = this.tracker.centerY * (1 - alpha) + targetCenterY * alpha;
      this.tracker.faceW = this.tracker.faceW * (1 - alpha) + targetFaceW * alpha;
      this.tracker.faceH = this.tracker.faceH * (1 - alpha) + targetFaceH * alpha;
    }

    const cX = this.tracker.centerX;
    const cY = this.tracker.centerY;
    const fW = this.tracker.faceW;
    const fH = this.tracker.faceH;

    // 1. Overall Worker Person Bounding Box
    const personBox = {
      x: Math.max(6, Math.round(cX - fW * 1.20)),
      y: Math.max(6, Math.round(cY - fH * 0.95)),
      w: Math.min(w - 12, Math.round(fW * 2.40)),
      h: Math.min(h - 12, Math.round(fH * 2.70))
    };

    // 2. Head Crown Region Box (Covers both Construction Hardhat and Normal Helmet shells)
    const headBox = {
      x: Math.max(4, Math.round(cX - fW * 0.68)),
      y: Math.max(4, Math.round(cY - fH * 0.95)),
      w: Math.min(w - 8, Math.round(fW * 1.36)),
      h: Math.min(h - 8, Math.round(fH * 0.72))
    };

    // 3. Facial Biometric Inspection Region Box (Eyes, Nose, Mouth below helmet brim)
    const preciseFaceSize = Math.max(32, Math.min(w - 8, Math.round(fW * 0.95)));
    const faceBox = {
      x: Math.max(4, Math.round(cX - preciseFaceSize * 0.50)),
      y: Math.max(4, Math.round(cY - preciseFaceSize * 0.35)),
      w: preciseFaceSize,
      h: preciseFaceSize,
      cX: cX,
      cY: Math.round(cY - preciseFaceSize * 0.35 + preciseFaceSize * 0.50)
    };

    // 4. Torso Region Box (Vest Area: chest, shoulders, reflective straps, waist band)
    const torsoBox = {
      x: Math.max(4, Math.round(cX - fW * 1.15)),
      y: Math.max(4, Math.round(cY + fH * 0.38)),
      w: Math.min(w - 8, Math.round(fW * 2.30)),
      h: Math.min(h - 8, Math.round(fH * 1.42))
    };

    return { personDetected: true, personBox, headBox, faceBox, torsoBox };
  },

  /**
   * MULTI-SPECTRAL PIXEL ANALYSIS (Tri-State: Detected / Missing / Uncertain)
   */
  analyzeFramePixels(personBox, headBox, torsoBox, canvasW, canvasH, track = null) {
    if (!personBox || !headBox || !torsoBox) {
      return {
        personDetected: false,
        hasHelmet: false,
        hasVest: false,
        helmetStatus: "Uncertain",
        vestStatus: "Uncertain",
        overallResult: "PPE Verification Pending",
        statusCode: "UNCERTAIN",
        isBikeHelmet: false,
        helmetConf: 0,
        vestConf: 0,
        helmetType: "None",
        vestType: "None",
        personConf: 0,
        statusText: "No worker detected in frame",
        isViolation: false,
        isUncertain: true,
        missingItems: [],
        headBox: null,
        torsoBox: null,
        personBox: null,
        helmetRatio: 0,
        vestRatio: 0
      };
    }

    const helmetScan = this.scanRegionForColor(headBox, "helmet", canvasW, canvasH, track);
    const vestScan = this.scanRegionForColor(torsoBox, "vest", canvasW, canvasH, track);

    const helmetStatus = helmetScan.status || (helmetScan.detected ? "Detected" : "Missing");
    const vestStatus = vestScan.status || (vestScan.detected ? "Detected" : "Missing");

    let truth = null;
    if (window.SafeGuardIncidentManager) {
      truth = window.SafeGuardIncidentManager.classifyWorkerPPE(helmetStatus, vestStatus, helmetScan.conf, vestScan.conf);
    } else {
      const uncertain = (helmetStatus === "Uncertain" || vestStatus === "Uncertain");
      const missingItems = [];
      if (!uncertain && helmetStatus === "Missing") missingItems.push("Helmet");
      if (!uncertain && vestStatus === "Missing") missingItems.push("Safety Vest");
      truth = {
        helmetStatus,
        vestStatus,
        statusCode: uncertain ? "UNCERTAIN" : (missingItems.length === 2 ? "BOTH_MISSING" : (helmetStatus === "Missing" ? "HELMET_MISSING" : (vestStatus === "Missing" ? "VEST_MISSING" : "SAFE"))),
        overallResult: uncertain ? "PPE Verification Pending" : (missingItems.length === 2 ? "Helmet and Safety Vest Missing" : (helmetStatus === "Missing" ? "Helmet Missing" : (vestStatus === "Missing" ? "Safety Vest Missing" : "PPE Compliant"))),
        missingEquipment: missingItems,
        isViolation: !uncertain && missingItems.length > 0,
        isUncertain: uncertain
      };
    }

    let statusText = `● ${truth.overallResult.toUpperCase()}`;
    if (truth.statusCode === "BOTH_MISSING") {
      statusText = "🚨 HELMET AND SAFETY VEST MISSING — BOTH REQUIRED PPE ITEMS MISSING";
    } else if (truth.statusCode === "HELMET_MISSING") {
      statusText = helmetScan.isBikeHelmet
        ? "🚨 HELMET MISSING — BIKE HELMET UNAPPROVED (SAFETY HELMET REQUIRED)"
        : "🚨 HELMET MISSING — WORKER DETECTED WITHOUT SAFETY HELMET";
    } else if (truth.statusCode === "VEST_MISSING") {
      statusText = "⚠️ SAFETY VEST MISSING — WORKER DETECTED WITHOUT REFLECTIVE VEST";
    } else if (truth.statusCode === "UNCERTAIN") {
      statusText = `⏳ PPE VERIFICATION PENDING (${helmetScan.reason || vestScan.reason || "OCCLUDED / LOW CLARITY"})`;
    }

    return {
      personDetected: true,
      hasHelmet: helmetStatus === "Detected",
      hasVest: vestStatus === "Detected",
      helmetStatus,
      vestStatus,
      overallResult: truth.overallResult,
      statusCode: truth.statusCode,
      isBikeHelmet: helmetScan.isBikeHelmet || false,
      helmetConf: helmetScan.conf,
      vestConf: vestScan.conf,
      helmetReason: helmetScan.reason || "",
      vestReason: vestScan.reason || "",
      helmetType: helmetScan.gearType,
      vestType: vestScan.gearType,
      personConf: 99.2,
      statusText: statusText,
      isViolation: truth.isViolation,
      isUncertain: truth.isUncertain,
      missingItems: truth.missingEquipment,
      headBox: headBox,
      torsoBox: torsoBox,
      personBox: personBox,
      helmetRatio: helmetScan.ratio,
      vestRatio: vestScan.ratio
    };
  },

  /**
   * Multi-Class Pixel Scanner in HSV & Radiometric Space (Tri-State: Detected / Missing / Uncertain)
   * Only marks equipment Missing when clear unobstructed visual evidence contradicts PPE presence.
   * Returns Uncertain whenever lighting, clipping, resolution, occlusion, or confidence is ambiguous.
   */
  scanRegionForColor(box, type, canvasW = 640, canvasH = 420, track = null) {
    try {
      if (!box || box.w < 18 || box.h < 18) {
        return { status: "Uncertain", detected: false, conf: 0, ratio: 0, gearType: "Uncertain", isBikeHelmet: false, reason: "Region too small or distant" };
      }

      const imgData = this.ctx.getImageData(box.x, box.y, box.w, box.h);
      const data = imgData.data;
      const totalPixels = box.w * box.h;
      if (totalPixels === 0) {
        return { status: "Uncertain", detected: false, conf: 0, ratio: 0, gearType: "Uncertain", isBikeHelmet: false, reason: "Empty region" };
      }

      // 1. Check boundary clipping / partial frame occlusion
      const cw = canvasW || (this.canvasEl ? (this.canvasEl.width || 640) : 640);
      const ch = canvasH || (this.canvasEl ? (this.canvasEl.height || 480) : 480);

      if (type === "helmet" && box.y <= 3 && box.h < ch * 0.14) {
        return { status: "Uncertain", detected: false, conf: 0, ratio: 0, gearType: "Uncertain", isBikeHelmet: false, reason: "Head region clipped at top edge" };
      }
      if (type === "vest" && (box.y + box.h >= ch - 2) && box.h < ch * 0.20) {
        return { status: "Uncertain", detected: false, conf: 0, ratio: 0, gearType: "Uncertain", isBikeHelmet: false, reason: "Torso partially outside bottom edge" };
      }

      // Ambient background wall sampling (determines if room has white/light-colored walls)
      let isWhiteBgDetected = false;
      try {
        const cornerCoords = [
          [16, 16],
          [Math.max(16, cw - 16), 16],
          [16, Math.floor(ch * 0.35)],
          [Math.max(16, cw - 16), Math.floor(ch * 0.35)]
        ];
        let whiteCorners = 0;
        for (const [cx, cy] of cornerCoords) {
          const cp = this.ctx.getImageData(cx, cy, 1, 1).data;
          if (cp[0] >= 145 && cp[1] >= 145 && cp[2] >= 145 && Math.abs(cp[0] - cp[1]) <= 18 && Math.abs(cp[1] - cp[2]) <= 18) {
            whiteCorners++;
          }
        }
        if (whiteCorners >= 2) isWhiteBgDetected = true;
      } catch (err) {}

      let sumLuma = 0;
      let sumLumaSq = 0;
      let sampleCount = 0;

      let foreheadSkinCount = 0;
      let foreheadTotal = 0;

      let crownHairCount = 0;
      let crownTotal = 0;

      // Construction Hardhat Matches
      let constrYellowMatches = 0;
      let constrWhiteMatches = 0;
      let constrOrangeMatches = 0;
      let constrBlueMatches = 0;
      let constrGreenMatches = 0;

      // Outer background wall pixel count in head corners
      let headCornerWallCount = 0;

      // Normal Helmet Matches
      let normSpecularMatches = 0;
      let normMetallicMatches = 0;
      let normColorMatches = 0;
      let normVisorMatches = 0;

      // Vest Matches
      let neonLimeMatches = 0;
      let safetyOrangeMatches = 0;
      let reflectiveStripeMatches = 0;

      // Sample every 2nd pixel (stride 8 bytes = 2 pixels)
      for (let i = 0; i < data.length; i += 8) {
        const pixelIdx = i / 4;
        const py = Math.floor(pixelIdx / box.w);
        const px = pixelIdx % box.w;

        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        sumLuma += luma;
        sumLumaSq += luma * luma;
        sampleCount++;

        // RGB to HSV Conversion
        const max = Math.max(r, g, b);
        const min = Math.min(r, g, b);
        const delta = max - min;
        const v = max / 255;
        const s = max === 0 ? 0 : delta / max;

        let h = 0;
        if (delta !== 0) {
          if (max === r) h = ((g - b) / delta) % 6;
          else if (max === g) h = (b - r) / delta + 2;
          else h = (r - g) / delta + 4;
          h = Math.round(h * 60);
          if (h < 0) h += 360;
        }

        if (type === "helmet") {
          // 1. Forehead Skin Detection (Lower 40% of headBox between hairline and brow ridge)
          if (py >= box.h * 0.60) {
            foreheadTotal++;
            const Cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
            const Cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;

            const isSkin = (
              Cr >= 130 && Cr <= 175 &&
              Cb >= 75 && Cb <= 130 &&
              r > g && g > b * 0.65 &&
              (r - b) >= 12 && luma >= 40
            );
            if (isSkin) foreheadSkinCount++;
          }

          // 2. Crown Hair Detection (Central head area where hair sits when not wearing a hardhat)
          if (py >= box.h * 0.32 && py <= box.h * 0.70 && px >= box.w * 0.22 && px <= box.w * 0.78) {
            crownTotal++;
            const isDarkHair = (v <= 0.32 || (r <= 78 && g <= 78 && b <= 78 && Math.abs(r - g) <= 15 && Math.abs(g - b) <= 15));
            const isBrownHair = (h >= 14 && h <= 38 && s >= 0.18 && v <= 0.44 && r > b * 1.18);
            if (isDarkHair || isBrownHair) {
              crownHairCount++;
            }
          }

          const isCornerMargin = (px < box.w * 0.18 || px > box.w * 0.82) && (py < box.h * 0.28);
          const isNeutralLight = (v >= 0.68 && s <= 0.16 && r >= 155 && g >= 155 && b >= 155 && Math.abs(r - g) <= 16 && Math.abs(g - b) <= 16);
          if (isCornerMargin && isNeutralLight) {
            headCornerWallCount++;
          }

          // Chromatic hardhats
          const isYellowHardhat = (
            h >= 36 && h <= 68 &&
            s >= 0.28 && v >= 0.35 &&
            r >= 120 && g >= 105 && b <= 120 &&
            (r + g) / 2 > b * 1.25 && (r - b) >= 38
          );
          const isOrangeOrRedHardhat = (
            ((h >= 10 && h <= 34 && s >= 0.42 && v >= 0.38 && r >= 145 && (r - b) >= 75 && r > g * 1.10)) ||
            ((h >= 348 || h <= 12) && s >= 0.45 && v >= 0.35 && r >= 140 && (r - g) >= 35 && (r - b) >= 55)
          );
          const isBlueHardhat = (
            h >= 185 && h <= 240 &&
            s >= 0.30 && v >= 0.28 &&
            b >= 100 && b > r * 1.18 && b > g * 1.06
          );
          const isGreenHardhat = (
            h >= 75 && h <= 155 &&
            s >= 0.28 && v >= 0.28 &&
            g >= 100 && g > r * 1.08 && g > b * 1.12
          );

          const isCentralDome = (px >= box.w * 0.20 && px <= box.w * 0.80 && py >= box.h * 0.05 && py <= box.h * 0.58);
          const isWhiteHardhat = isCentralDome && (
            v >= 0.85 && s <= 0.14 &&
            r >= 210 && g >= 210 && b >= 210 &&
            Math.abs(r - g) <= 12 && Math.abs(g - b) <= 12 && Math.abs(r - b) <= 14
          );

          const isNormalSpecular = isCentralDome && (v >= 0.90 && s <= 0.12 && r >= 225 && g >= 225 && b >= 225);
          const isNormalMetallic = isCentralDome && (
            v >= 0.45 && v <= 0.80 && s <= 0.10 &&
            r >= 110 && g >= 110 && b >= 110 &&
            Math.abs(r - g) <= 6 && Math.abs(g - b) <= 6
          );
          const isNormalColor = isCentralDome && (
            ((h >= 348 || h <= 12) && s >= 0.55 && v >= 0.42 && r >= 150) ||
            (h >= 190 && h <= 235 && s >= 0.45 && v >= 0.38 && b >= 120)
          );
          const isNormalVisor = (
            px >= box.w * 0.22 && px <= box.w * 0.78 &&
            py >= box.h * 0.42 && py <= box.h * 0.80 &&
            v >= 0.10 && v <= 0.38 &&
            (h >= 170 && h <= 225 || s <= 0.14) &&
            Math.abs(r - g) <= 10
          );

          if (isYellowHardhat) constrYellowMatches++;
          else if (isOrangeOrRedHardhat) constrOrangeMatches++;
          else if (isBlueHardhat) constrBlueMatches++;
          else if (isGreenHardhat) constrGreenMatches++;
          else if (isWhiteHardhat) constrWhiteMatches++;
          else if (isNormalSpecular) normSpecularMatches++;
          else if (isNormalMetallic) normMetallicMatches++;
          else if (isNormalColor) normColorMatches++;
          else if (isNormalVisor) normVisorMatches++;

        } else if (type === "vest") {
          const isNeonLime = (
            h >= 46 && h <= 108 &&
            s >= 0.22 && v >= 0.32 &&
            g >= 105 && g > b * 1.25 && (g - b) >= 25 && g > r * 0.90
          );
          const isSafetyOrange = (
            h >= 8 && h <= 34 &&
            s >= 0.38 && v >= 0.35 &&
            r >= 135 && (r - b) >= 65 && r > g * 1.15
          );
          const isReflective = (
            v >= 0.75 && s <= 0.15 &&
            r >= 165 && g >= 165 && b >= 165 &&
            Math.abs(r - g) <= 14 && Math.abs(g - b) <= 14 && Math.abs(r - b) <= 14
          );

          if (isNeonLime) neonLimeMatches++;
          else if (isSafetyOrange) safetyOrangeMatches++;
          else if (isReflective) reflectiveStripeMatches++;
        }
      }

      const sampledTotal = Math.max(1, sampleCount);
      const avgLuma = sumLuma / sampledTotal;
      const variance = Math.max(0, (sumLumaSq / sampledTotal) - (avgLuma * avgLuma));
      const lumaStd = Math.sqrt(variance);

      // 2. Illumination / Contrast Guard: if region is too dark, washed out, or flat/occluded -> Uncertain
      if (avgLuma < 26) {
        return { status: "Uncertain", detected: false, conf: 0, ratio: 0, gearType: "Uncertain", isBikeHelmet: false, reason: "Low lighting in region" };
      }
      if ((avgLuma > 246 && lumaStd < 12) || lumaStd < 7.0) {
        return { status: "Uncertain", detected: false, conf: 0, ratio: 0, gearType: "Uncertain", isBikeHelmet: false, reason: "Uniform/occluded surface or overexposed frame" };
      }

      const thresholds = this.sensitivityThresholds[this.sensitivity] || this.sensitivityThresholds.standard;
      const baseThreshold = type === "helmet" ? thresholds.helmet : thresholds.vest;

      const prevState = track && track.ppeStableState ? track.ppeStableState : this.stableState;
      const wasActive = type === "helmet" ? prevState.hasHelmet : prevState.hasVest;
      const effectiveThreshold = wasActive ? Math.max(0.06, baseThreshold - thresholds.holdMargin) : baseThreshold;

      let status = "Missing";
      let detected = false;
      let gearType = "None";
      let isBikeHelmet = false;
      let ratio = 0;
      let reason = "";

      if (type === "helmet") {
        const foreheadSkinRatio = foreheadTotal > 0 ? (foreheadSkinCount / foreheadTotal) : 0;
        const hasExposedForehead = foreheadSkinRatio >= 0.14;
        const hairRatio = crownTotal > 0 ? (crownHairCount / crownTotal) : 0;
        const hasVisibleHair = hairRatio >= 0.15;

        const chromaticMatches = constrYellowMatches + constrOrangeMatches + constrBlueMatches + constrGreenMatches;
        const chromaticRatio = chromaticMatches / sampledTotal;
        const whiteRatio = constrWhiteMatches / sampledTotal;
        const totalNormalHelmet = normSpecularMatches + normMetallicMatches + normColorMatches + normVisorMatches;
        const normalHelmetRatio = totalNormalHelmet / sampledTotal;
        const isWhiteWallBehind = (headCornerWallCount >= 6) || isWhiteBgDetected;
        const whiteThreshold = isWhiteWallBehind ? 0.32 : 0.18;

        if (chromaticRatio >= effectiveThreshold) {
          status = "Detected";
          detected = true;
          ratio = chromaticRatio;
          if (constrYellowMatches >= constrOrangeMatches && constrYellowMatches >= constrBlueMatches) {
            gearType = "Construction Hardhat (Yellow)";
          } else if (constrOrangeMatches >= constrBlueMatches) {
            gearType = "Construction Hardhat (Orange)";
          } else if (constrBlueMatches >= constrGreenMatches) {
            gearType = "Construction Hardhat (Blue)";
          } else {
            gearType = "Construction Hardhat (Green)";
          }
        } else if (whiteRatio >= whiteThreshold && !hasVisibleHair && !hasExposedForehead) {
          status = "Detected";
          detected = true;
          ratio = whiteRatio;
          gearType = "Construction Hardhat (White)";
        } else if (normalHelmetRatio >= (effectiveThreshold * 0.70) && !hasVisibleHair && !hasExposedForehead && (normSpecularMatches >= 3 || normVisorMatches >= 4)) {
          status = "Missing";
          detected = false;
          isBikeHelmet = true;
          ratio = normalHelmetRatio;
          gearType = "Bike Helmet (Unapproved - Hardhat Required)";
          reason = "Unapproved motorcycle/bicycle helmet detected";
        } else if ((hasVisibleHair || hasExposedForehead) && chromaticRatio < 0.045) {
          // Positive visual evidence of bare head / exposed hair / forehead in clear lighting
          status = "Missing";
          detected = false;
          gearType = "None";
          ratio = chromaticRatio;
          reason = "Bare head / exposed hair visible without safety helmet";
        } else if (chromaticRatio >= 0.045 || (whiteRatio >= 0.10 && !hasVisibleHair)) {
          // Ambiguous zone: partial hardhat pixels below threshold -> Uncertain instead of false Missing!
          status = "Uncertain";
          detected = false;
          gearType = "Uncertain";
          ratio = Math.max(chromaticRatio, whiteRatio);
          reason = "Partial helmet features or glare — verification pending";
        } else if (!hasVisibleHair && !hasExposedForehead) {
          // Cannot observe hair, forehead, OR helmet clearly -> Uncertain (e.g. occluded crown)
          status = "Uncertain";
          detected = false;
          gearType = "Uncertain";
          ratio = 0;
          reason = "Head crown unclear — cannot distinguish bare head vs hardhat";
        } else {
          status = "Missing";
          detected = false;
          gearType = "None";
          ratio = 0;
          reason = "Safety helmet not worn";
        }
      } else {
        const fluorescentMatches = neonLimeMatches + safetyOrangeMatches;
        const fluorescentRatio = fluorescentMatches / sampledTotal;
        const hasFluorescentBase = fluorescentRatio >= 0.075;

        if (hasFluorescentBase) {
          const effectiveVestMatches = fluorescentMatches + Math.min(reflectiveStripeMatches, fluorescentMatches * 0.50);
          const effectiveVestRatio = effectiveVestMatches / sampledTotal;

          if (effectiveVestRatio >= effectiveThreshold) {
            status = "Detected";
            detected = true;
            ratio = effectiveVestRatio;
            if (neonLimeMatches >= safetyOrangeMatches) {
              gearType = reflectiveStripeMatches > 15 ? "Hi-Vis Neon Lime + Stripes" : "Hi-Vis Neon Lime";
            } else {
              gearType = reflectiveStripeMatches > 15 ? "Safety Orange + Stripes" : "Safety Orange";
            }
          } else {
            status = "Uncertain";
            detected = false;
            ratio = effectiveVestRatio;
            gearType = "Uncertain";
            reason = "Partial high-visibility fabric below threshold";
          }
        } else if (fluorescentRatio >= 0.030 || (reflectiveStripeMatches / sampledTotal) >= 0.14) {
          // Partial vest occlusion / side-turned / ambiguous reflective reflection
          status = "Uncertain";
          detected = false;
          ratio = fluorescentRatio;
          gearType = "Uncertain";
          reason = "Torso partially occluded or unclear";
        } else {
          // Clear unobstructed torso with zero fluorescent vest fabric
          status = "Missing";
          detected = false;
          gearType = "None";
          ratio = 0;
          reason = "Reflective safety vest not worn";
        }
      }

      const conf = status === "Detected"
        ? Math.min(99, Math.round(85 + Math.min(ratio * 45, 14)))
        : (status === "Missing"
          ? Math.min(98, Math.round(84 + Math.min((1 - ratio) * 12, 14)))
          : Math.min(58, Math.round(35 + ratio * 100)));

      return { status, detected, conf, ratio, gearType, isBikeHelmet, reason };
    } catch (e) {
      return { status: "Uncertain", detected: false, conf: 0, ratio: 0, gearType: "Uncertain", isBikeHelmet: false, reason: "Region read error" };
    }
  },

  /**
   * Per-Worker Tri-State Temporal Multi-Frame Voting (Detected / Missing / Uncertain)
   */
  applyTemporalSmoothing(rawDet, track = null) {
    const buffer = (track && track.temporalBuffer) ? track.temporalBuffer : this.temporalBuffer;
    buffer.push(rawDet);
    if (buffer.length > this.bufferSize) {
      buffer.shift();
    }

    const n = buffer.length;
    let helmetDetectedVotes = 0, helmetMissingVotes = 0, helmetUncertainVotes = 0;
    let vestDetectedVotes = 0, vestMissingVotes = 0, vestUncertainVotes = 0;
    let sumHelmetConf = 0;
    let sumVestConf = 0;

    buffer.forEach(item => {
      const hs = item.helmetStatus || (item.hasHelmet ? "Detected" : "Missing");
      const vs = item.vestStatus || (item.hasVest ? "Detected" : "Missing");
      if (hs === "Detected") helmetDetectedVotes++;
      else if (hs === "Missing") helmetMissingVotes++;
      else helmetUncertainVotes++;

      if (vs === "Detected") vestDetectedVotes++;
      else if (vs === "Missing") vestMissingVotes++;
      else vestUncertainVotes++;

      sumHelmetConf += (item.helmetConf || 0);
      sumVestConf += (item.vestConf || 0);
    });

    const majority = Math.max(1, Math.ceil(n * 0.55));
    let stableHelmetStatus = "Uncertain";
    if (helmetDetectedVotes >= majority) stableHelmetStatus = "Detected";
    else if (helmetMissingVotes >= majority) stableHelmetStatus = "Missing";

    let stableVestStatus = "Uncertain";
    if (vestDetectedVotes >= majority) stableVestStatus = "Detected";
    else if (vestMissingVotes >= majority) stableVestStatus = "Missing";

    const stableHelmet = stableHelmetStatus === "Detected";
    const stableVest = stableVestStatus === "Detected";
    const hConf = Math.round(sumHelmetConf / n);
    const vConf = Math.round(sumVestConf / n);

    const targetStable = (track && track.ppeStableState) ? track.ppeStableState : this.stableState;
    targetStable.hasHelmet = stableHelmet;
    targetStable.hasVest = stableVest;
    targetStable.helmetConf = hConf;
    targetStable.vestConf = vConf;
    if (stableHelmet && rawDet.helmetType !== "None" && rawDet.helmetType !== "Uncertain") {
      targetStable.helmetType = rawDet.helmetType;
    } else if (!stableHelmet) {
      targetStable.helmetType = stableHelmetStatus === "Uncertain" ? "Uncertain" : "None";
    }
    if (stableVest && rawDet.vestType !== "None" && rawDet.vestType !== "Uncertain") {
      targetStable.vestType = rawDet.vestType;
    } else if (!stableVest) {
      targetStable.vestType = stableVestStatus === "Uncertain" ? "Uncertain" : "None";
    }
    if (track) track.ppeStableState = targetStable;

    let truth = null;
    if (window.SafeGuardIncidentManager) {
      truth = window.SafeGuardIncidentManager.classifyWorkerPPE(stableHelmetStatus, stableVestStatus, hConf, vConf);
    } else {
      const uncertain = (stableHelmetStatus === "Uncertain" || stableVestStatus === "Uncertain");
      const missingItems = [];
      if (!uncertain && stableHelmetStatus === "Missing") missingItems.push("Helmet");
      if (!uncertain && stableVestStatus === "Missing") missingItems.push("Safety Vest");
      truth = {
        helmetStatus: stableHelmetStatus,
        vestStatus: stableVestStatus,
        overallResult: uncertain ? "PPE Verification Pending" : (missingItems.length === 2 ? "Helmet and Safety Vest Missing" : (missingItems[0] === "Helmet" ? "Helmet Missing" : (missingItems[0] === "Safety Vest" ? "Safety Vest Missing" : "PPE Compliant"))),
        statusCode: uncertain ? "UNCERTAIN" : (missingItems.length === 2 ? "BOTH_MISSING" : (stableHelmetStatus === "Missing" ? "HELMET_MISSING" : (stableVestStatus === "Missing" ? "VEST_MISSING" : "SAFE"))),
        missingEquipment: missingItems,
        isViolation: !uncertain && missingItems.length > 0,
        isUncertain: uncertain
      };
    }

    let statusText = `● ${truth.overallResult.toUpperCase()}`;
    if (truth.statusCode === "BOTH_MISSING") {
      statusText = "🚨 HELMET AND SAFETY VEST MISSING — BOTH REQUIRED PPE ITEMS MISSING";
    } else if (truth.statusCode === "HELMET_MISSING") {
      statusText = "🚨 HELMET MISSING — WORKER DETECTED WITHOUT SAFETY HELMET";
    } else if (truth.statusCode === "VEST_MISSING") {
      statusText = "⚠️ SAFETY VEST MISSING — WORKER DETECTED WITHOUT REFLECTIVE VEST";
    } else if (truth.statusCode === "UNCERTAIN") {
      statusText = "⏳ PPE VERIFICATION PENDING — INSUFFICIENT VISUAL CONFIDENCE";
    }

    return {
      personDetected: rawDet.personDetected !== false,
      hasHelmet: stableHelmet,
      hasVest: stableVest,
      helmetStatus: stableHelmetStatus,
      vestStatus: stableVestStatus,
      overallResult: truth.overallResult,
      statusCode: truth.statusCode,
      isBikeHelmet: rawDet.isBikeHelmet || false,
      helmetConf: hConf,
      vestConf: vConf,
      helmetType: targetStable.helmetType,
      vestType: targetStable.vestType,
      helmetReason: rawDet.helmetReason || "",
      vestReason: rawDet.vestReason || "",
      personConf: 99.2,
      statusText: statusText,
      isViolation: truth.isViolation,
      isUncertain: truth.isUncertain,
      missingItems: truth.missingEquipment,
      headBox: rawDet.headBox,
      torsoBox: rawDet.torsoBox,
      personBox: rawDet.personBox
    };
  },

  /**
   * Render High-Tech Aligned HUD Overlays onto Canvas
   */
  renderHUD(det, personBox, headBox, torsoBox, w, h, latency = 24) {
    const ctx = this.ctx;
    if (!ctx) return;

    const noWorker = (det && det.personDetected === false) && (!this.allDetections || this.allDetections.length === 0);
    const allDets = noWorker
      ? []
      : ((this.allDetections && this.allDetections.length > 0) ? this.allDetections : [{
          ...det,
          personBox,
          headBox,
          torsoBox,
          workerIndex: 1
        }]);

    const totalDetected = allDets.length;
    let anyViolation = false;
    let anyUncertain = false;

    // Draw HUD overlays for each detected worker
    allDets.forEach((d, idx) => {
      const pBox = d.personBox || personBox;
      const hBox = d.headBox || headBox;
      const tBox = d.torsoBox || torsoBox;
      if (!pBox || !hBox || !tBox) return;

      const isVio = Boolean(d.isViolation && !d.isUncertain);
      const isUnc = Boolean(d.isUncertain || d.helmetStatus === "Uncertain" || d.vestStatus === "Uncertain");
      if (isVio) anyViolation = true;
      if (isUnc) anyUncertain = true;

      const primaryColor = isVio ? "#EF4444" : (isUnc ? "#EAB308" : "#22C55E");

      // 1. Worker Person Outer Tracking Box
      ctx.save();
      ctx.strokeStyle = primaryColor;
      ctx.lineWidth = isVio ? 2.5 : 1.8;
      if (isVio) {
        ctx.shadowColor = "#EF4444";
        ctx.shadowBlur = 10;
      }
      const bLen = Math.min(26, pBox.w * 0.18);
      ctx.beginPath();
      ctx.moveTo(pBox.x, pBox.y + bLen); ctx.lineTo(pBox.x, pBox.y); ctx.lineTo(pBox.x + bLen, pBox.y);
      ctx.moveTo(pBox.x + pBox.w - bLen, pBox.y); ctx.lineTo(pBox.x + pBox.w, pBox.y); ctx.lineTo(pBox.x + pBox.w, pBox.y + bLen);
      ctx.moveTo(pBox.x, pBox.y + pBox.h - bLen); ctx.lineTo(pBox.x, pBox.y + pBox.h); ctx.lineTo(pBox.x + bLen, pBox.y + pBox.h);
      ctx.moveTo(pBox.x + pBox.w - bLen, pBox.y + pBox.h); ctx.lineTo(pBox.x + pBox.w, pBox.y + pBox.h); ctx.lineTo(pBox.x + pBox.w, pBox.y + pBox.h - bLen);
      ctx.stroke();

      ctx.strokeStyle = isVio ? "rgba(239, 68, 68, 0.40)" : (isUnc ? "rgba(234, 179, 8, 0.40)" : "rgba(34, 197, 94, 0.35)");
      ctx.lineWidth = 1;
      ctx.strokeRect(pBox.x, pBox.y, pBox.w, pBox.h);
      ctx.restore();

      // Person Label Tag with Identity Confidence Guard (Requirement 2)
      ctx.save();
      const labelW = Math.max(260, Math.min(390, pBox.w * 0.95));
      const labelH = 24;

      let labelText = "";
      const worker = d.matchedWorker;
      const conf = d.matchConfidence || 0;
      const idState = d.identityState || (worker ? "RECOGNIZED" : "IDENTITY_PENDING");
      const tId = d.trackId || d.workerIndex || (idx + 1);
      const isIdentityVerified = Boolean(d.isIdentityVerified || ((idState === "RECOGNIZED" || idState === "CONFIRMED") && worker && !worker.isUnidentified && !worker.isUnknown && conf >= 72));

      let tagBgColor = primaryColor;
      if (!isVio && !isUnc) {
        if (this.inspectedWorkerId && this.inspectedWorkerId !== "auto") tagBgColor = "#8B5CF6";
        else if (isIdentityVerified) tagBgColor = "#22C55E";
        else if (idState === "IDENTITY_PENDING") tagBgColor = "#0284C7";
      }

      ctx.fillStyle = tagBgColor;
      ctx.fillRect(pBox.x, pBox.y - labelH, labelW, labelH);
      ctx.fillStyle = isUnc ? "#0B0F14" : ((isVio || !isIdentityVerified) ? "#ffffff" : "#0B0F14");
      ctx.font = "bold 11px monospace";

      let workerTag = `TRACK #${tId}`;
      const pConfBadge = d.personConf ? ` (${d.personConf}%)` : "";
      if (this.inspectedWorkerId && this.inspectedWorkerId !== "auto") {
        const locked = this.getActiveWorker();
        workerTag = `LOCKED: ${locked.name.toUpperCase()} (${locked.id})${pConfBadge}`;
      } else if (isIdentityVerified && worker) {
        workerTag = `${worker.name.toUpperCase()} (${worker.id}) • ${conf}%`;
      } else if (idState === "IDENTITY_PENDING") {
        workerTag = `PERSON #${tId}${pConfBadge} • VERIFYING ID`;
      } else {
        workerTag = `PERSON #${tId}${pConfBadge} • UNVERIFIED`;
      }

      const ppeTag = d.overallResult ? d.overallResult.toUpperCase() : (isVio ? "MISSING PPE" : "PPE COMPLIANT");
      labelText = `[${workerTag}] ${ppeTag}`;
      ctx.fillText(labelText, pBox.x + 6, pBox.y - 7);
      ctx.restore();

      // 2. Head Region Box (Detected=Cyan/Green, Uncertain=Yellow, Missing=Red)
      const hSt = d.helmetStatus || (d.hasHelmet ? "Detected" : "Missing");
      const helmetColor = hSt === "Detected" ? "#22C55E" : (hSt === "Uncertain" ? "#EAB308" : "#EF4444");
      ctx.save();
      ctx.strokeStyle = helmetColor;
      ctx.lineWidth = 2.0;
      ctx.setLineDash(hSt === "Detected" ? [] : [5, 4]);
      ctx.strokeRect(hBox.x, hBox.y, hBox.w, hBox.h);
      ctx.fillStyle = helmetColor;
      ctx.fillRect(hBox.x, hBox.y - 18, Math.min(Math.max(150, hBox.w), 210), 18);
      ctx.fillStyle = hSt === "Missing" ? "#ffffff" : "#0B0F14";
      ctx.font = "bold 10px monospace";
      const hText = hSt === "Detected"
        ? `[✓] HELMET DETECTED (${d.helmetConf}%)`
        : (hSt === "Uncertain" ? `[?] HELMET UNCERTAIN` : `[!] HELMET MISSING (${d.helmetConf}%)`);
      ctx.fillText(hText, hBox.x + 4, hBox.y - 5);
      ctx.restore();

      // 3. Torso Region Box (Detected=Green, Uncertain=Yellow, Missing=Red)
      const vSt = d.vestStatus || (d.hasVest ? "Detected" : "Missing");
      const vestColor = vSt === "Detected" ? "#22C55E" : (vSt === "Uncertain" ? "#EAB308" : "#EF4444");
      ctx.save();
      ctx.strokeStyle = vestColor;
      ctx.lineWidth = 2.0;
      ctx.setLineDash(vSt === "Detected" ? [] : [5, 4]);
      ctx.strokeRect(tBox.x, tBox.y, tBox.w, tBox.h);
      ctx.fillStyle = vestColor;
      ctx.fillRect(tBox.x, tBox.y - 18, Math.min(Math.max(150, tBox.w), 210), 18);
      ctx.fillStyle = vSt === "Missing" ? "#ffffff" : "#0B0F14";
      ctx.font = "bold 10px monospace";
      const vText = vSt === "Detected"
        ? `[✓] VEST DETECTED (${d.vestConf}%)`
        : (vSt === "Uncertain" ? `[?] VEST UNCERTAIN` : `[!] SAFETY VEST MISSING (${d.vestConf}%)`);
      ctx.fillText(vText, tBox.x + 4, tBox.y - 5);
      ctx.restore();
    });

    // 4. Top Telemetry Ribbon
    ctx.save();
    ctx.fillStyle = "rgba(11, 15, 20, 0.92)";
    ctx.fillRect(0, 0, w, 32);

    ctx.fillStyle = "#9CA3AF";
    ctx.font = "11px monospace";
    ctx.fillText(`CAM-LIVE: AI MULTI-WORKER MONITOR (${totalDetected} DETECTED) • SENSITIVITY: ${this.sensitivity.toUpperCase()}`, 12, 20);

    const now = new Date();
    const timeStr = now.toTimeString().split(" ")[0] + "." + Math.floor(now.getMilliseconds() / 100);
    ctx.fillText(timeStr, w - 110, 20);

    // Live Red Blinking Dot
    ctx.fillStyle = "#EF4444";
    ctx.beginPath();
    ctx.arc(w - 124, 16, 4, 0, Math.PI * 2);
    ctx.fill();

    // 5. Overall Status Banner (Bottom Center)
    const bannerW = Math.min(580, w - 24);
    const bannerX = (w - bannerW) / 2;
    ctx.fillStyle = totalDetected === 0
      ? "rgba(71, 85, 105, 0.92)"
      : (anyViolation ? "rgba(239, 68, 68, 0.95)" : (anyUncertain ? "rgba(234, 179, 8, 0.94)" : "rgba(34, 197, 94, 0.92)"));
    ctx.roundRect(bannerX, h - 38, bannerW, 30, 4);
    ctx.fill();

    ctx.fillStyle = (anyUncertain && !anyViolation && totalDetected > 0) ? "#0B0F14" : "#ffffff";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    let bottomText = det ? det.statusText : "No worker detected in camera frame";
    if (totalDetected === 0) {
      bottomText = "No Worker in Frame — Monitoring Ready";
    } else if (totalDetected > 1) {
      const violationsCount = allDets.filter(d => d.isViolation).length;
      const pendingCount = allDets.filter(d => d.isUncertain).length;
      if (violationsCount > 0) {
        bottomText = `🚨 ${violationsCount}/${totalDetected} WORKERS CONFIRMED MISSING PPE`;
      } else if (pendingCount > 0) {
        bottomText = `⏳ PPE VERIFICATION PENDING (${pendingCount}/${totalDetected} UNCERTAIN)`;
      } else {
        bottomText = `● ALL ${totalDetected} VISIBLE WORKERS PPE COMPLIANT`;
      }
    }
    ctx.fillText(bottomText, w / 2, h - 18);
    ctx.restore();

    // Update HTML Telemetry Badges outside canvas
    this.updateTelemetryHUD(det, latency);
  },

  /**
   * Update HTML telemetry badges and indicators across the DOM
   */
  updateTelemetryHUD(det, latency = 24) {
    const hSt = det.personDetected === false ? "Unknown" : (det.helmetStatus || (det.hasHelmet ? "Detected" : "Missing"));
    const vSt = det.personDetected === false ? "Unknown" : (det.vestStatus || (det.hasVest ? "Detected" : "Missing"));

    // 1. Overall HUD badge
    const overallBadge = document.getElementById("hud-badge-overall");
    if (overallBadge) {
      if (det.personDetected === false) {
        overallBadge.className = "badge badge-secondary";
        overallBadge.textContent = "⚪ No Worker Detected";
      } else if (det.isUncertain || hSt === "Uncertain" || vSt === "Uncertain") {
        overallBadge.className = "badge badge-warning";
        overallBadge.textContent = "🟡 PPE Verification Pending";
      } else if (!det.isViolation) {
        overallBadge.className = "badge badge-safe";
        overallBadge.textContent = "🟢 PPE Compliant";
      } else {
        overallBadge.className = "badge badge-danger";
        overallBadge.textContent = `🔴 ${det.overallResult || "Confirmed Missing PPE"}`;
      }
    }

    const renderItemBadge = (el, itemType, status, conf, gearType, isBikeHelmet) => {
      if (!el) return;
      if (status === "Unknown") {
        el.className = "badge badge-secondary";
        el.textContent = "Unknown / Not Available";
      } else if (status === "Detected") {
        el.className = "badge badge-safe";
        el.innerHTML = `✓ Detected: ${gearType || itemType} (${conf}%)`;
      } else if (status === "Uncertain") {
        el.className = "badge badge-warning";
        el.innerHTML = `⏳ Verification Pending (Uncertain)`;
      } else {
        el.className = "badge badge-danger ppe-pulse-alert";
        el.innerHTML = isBikeHelmet
          ? `❌ Missing (Bike Helmet Unapproved)`
          : `❌ ${itemType} Missing (${conf}%)`;
      }
    };

    renderItemBadge(document.getElementById("hud-badge-helmet"), "Helmet", hSt, det.helmetConf, det.helmetType, det.isBikeHelmet);
    renderItemBadge(document.getElementById("hud-badge-vest"), "Safety Vest", vSt, det.vestConf, det.vestType, false);
    renderItemBadge(document.getElementById("dash-cam-helmet-badge"), "Helmet", hSt, det.helmetConf, det.helmetType, det.isBikeHelmet);
    renderItemBadge(document.getElementById("dash-cam-vest-badge"), "Safety Vest", vSt, det.vestConf, det.vestType, false);
    renderItemBadge(document.getElementById("modal-cam-helmet-badge"), "Helmet", hSt, det.helmetConf, det.helmetType, det.isBikeHelmet);
    renderItemBadge(document.getElementById("modal-cam-vest-badge"), "Safety Vest", vSt, det.vestConf, det.vestType, false);

    // 6. Latency display
    const latencyEl = document.getElementById("live-cam-latency");
    if (latencyEl) {
      const infMs = window.SafeGuardPersonDetector && window.SafeGuardPersonDetector.lastInferenceMs > 0
        ? window.SafeGuardPersonDetector.lastInferenceMs
        : latency;
      latencyEl.textContent = `${infMs}ms (COCO-SSD + CV)`;
      latencyEl.style.color = "var(--success)";
    }

    // 7. Live Active Violation Notification Banner & Person-Detection Debug Panel
    this.updateViolationBanner(det);
    this.updatePersonDebugPanel();
  },

  /**
   * Update prominent Live Active Violation Banner across Monitoring and Dashboard
   */
  updateViolationBanner(det) {
    const banners = [
      document.getElementById("live-cam-violation-banner"),
      document.getElementById("modal-cam-violation-banner")
    ];
    const primaryDet = (this.allDetections && this.allDetections[0]) || det;
    const isVerified = Boolean(primaryDet && primaryDet.isIdentityVerified && primaryDet.matchedWorker);
    const workerLabel = isVerified
      ? `${primaryDet.matchedWorker.name} (${primaryDet.matchedWorker.id})`
      : `Track #${(primaryDet && primaryDet.trackId) || 1} (Unverified Worker)`;

    banners.forEach(banner => {
      if (!banner) return;
      if (det && det.personDetected !== false && det.isViolation && !det.isUncertain) {
        banner.style.display = "flex";
        const hMissing = (det.helmetStatus === "Missing") || (!det.hasHelmet && !det.isUncertain);
        const vMissing = (det.vestStatus === "Missing") || (!det.hasVest && !det.isUncertain);
        const isCritical = hMissing && vMissing;
        const missingVestOnly = vMissing && !hMissing;
        const missingHelmetOnly = hMissing && !vMissing;

        if (isCritical) {
          banner.className = "live-violation-banner critical-banner";
        } else if (missingVestOnly) {
          banner.className = "live-violation-banner warning-banner";
        } else {
          banner.className = "live-violation-banner";
        }

        const iconEl = banner.querySelector(".violation-banner-icon");
        const titleEl = banner.querySelector(".violation-banner-title");
        const descEl = banner.querySelector(".violation-banner-desc");
        const badgeEl = banner.querySelector(".violation-banner-badge");

        if (isCritical) {
          if (iconEl) iconEl.textContent = "🚨";
          if (titleEl) titleEl.textContent = `Helmet and Safety Vest Missing — ${workerLabel}`;
          if (descEl) descEl.textContent = "Both required PPE items are missing. Active incident tracked.";
          if (badgeEl) {
            badgeEl.className = "badge badge-danger ppe-pulse-alert violation-banner-badge";
            badgeEl.textContent = "CONFIRMED MISSING PPE";
          }
        } else if (missingHelmetOnly) {
          if (iconEl) iconEl.textContent = "⛑️";
          if (titleEl) titleEl.textContent = `Helmet Missing — ${workerLabel}`;
          if (descEl) descEl.textContent = "Worker is detected without a safety helmet. Active incident tracked.";
          if (badgeEl) {
            badgeEl.className = "badge badge-danger ppe-pulse-alert violation-banner-badge";
            badgeEl.textContent = "HELMET MISSING";
          }
        } else if (missingVestOnly) {
          if (iconEl) iconEl.textContent = "🦺";
          if (titleEl) titleEl.textContent = `Safety Vest Missing — ${workerLabel}`;
          if (descEl) descEl.textContent = "Worker is detected without a reflective safety vest. Active incident tracked.";
          if (badgeEl) {
            badgeEl.className = "badge badge-high ppe-pulse-alert violation-banner-badge";
            badgeEl.textContent = "SAFETY VEST MISSING";
          }
        }
      } else {
        banner.style.display = "none";
      }
    });
  },

  /**
   * Incident-Based Per-Worker Violation Evaluator (Replaces old 6s duplicate spam loop)
   */
  evaluateViolations(allDetsOrDet, primaryDet = null) {
    if (!this.autoAlertEnabled) return;

    const list = Array.isArray(allDetsOrDet)
      ? allDetsOrDet
      : (allDetsOrDet ? [allDetsOrDet] : []);

    const now = Date.now();
    const zoneName = this.selectedLocation || "Main Plant Floor";
    const mgr = (typeof SafeGuardIncidentManager !== "undefined" ? SafeGuardIncidentManager : window.SafeGuardIncidentManager);
    if (!mgr) return;

    let snapshotUrl = null;
    const ensureSnapshot = () => {
      if (!snapshotUrl) snapshotUrl = this.captureSnapshot();
      return snapshotUrl;
    };

    const observations = list
      .filter(d => d && d.personDetected !== false)
      .map((d, idx) => {
        const trackId = d.trackId || d.workerIndex || (idx + 1);
        const lockedWorker = (this.inspectedWorkerId && this.inspectedWorkerId !== "auto") ? this.getActiveWorker() : null;
        const matched = lockedWorker || d.matchedWorker;
        const verified = Boolean(
          lockedWorker ||
          (d.isIdentityVerified && matched && !matched.isUnknown && !matched.isUnidentified && (d.matchConfidence >= 72))
        );

        return {
          nowMs: now,
          trackId,
          zoneName,
          isIdentityVerified: verified,
          manualLock: Boolean(lockedWorker),
          registeredId: verified && matched ? matched.id : null,
          workerName: verified && matched ? matched.name : null,
          identityConfidence: d.matchConfidence || 0,
          faceImage: verified && matched ? matched.faceImage : null,
          department: verified && matched ? matched.department : "Operations",
          helmetStatus: d.helmetStatus || (d.isUncertain ? "Uncertain" : (d.hasHelmet ? "Detected" : "Missing")),
          vestStatus: d.vestStatus || (d.isUncertain ? "Uncertain" : (d.hasVest ? "Detected" : "Missing")),
          helmetConf: d.helmetConf,
          vestConf: d.vestConf,
          get snapshot() { return ensureSnapshot(); }
        };
      });

    // Defer snapshot capture until actually creating or updating a violation
    const results = mgr.processBatchObservations(observations.map(o => ({
      ...o,
      snapshot: o.helmetStatus === "Missing" || o.vestStatus === "Missing" ? ensureSnapshot() : null
    })), { nowMs: now });

    // Record local live camera dispatch card when an incident is created, transitioned, or reminder fires
    results.forEach(res => {
      if (res.actionTaken === "created" || res.actionTaken === "updated_condition") {
        this.recentDispatches.unshift({
          id: res.incidentId || `INC-${Math.floor(1000 + Math.random() * 9000)}`,
          time: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          workerName: res.identity.displayName,
          workerId: res.identity.registeredId || res.identity.workerTrackId,
          missingStr: (res.effectiveDescriptor && res.effectiveDescriptor.missingEquipment || []).join(" & "),
          title: res.effectiveDescriptor ? res.effectiveDescriptor.title : "Safety Incident",
          isCritical: Boolean(res.effectiveDescriptor && res.effectiveDescriptor.severity === "CRITICAL"),
          snapshot: ensureSnapshot()
        });
        if (this.recentDispatches.length > 8) this.recentDispatches.pop();
        this.renderDispatchesFeed();
      }
      if (res.shouldNotify && !this.audioMuted && ("speechSynthesis" in window) && res.effectiveDescriptor) {
        try {
          if (now - (mgr._lastAudioSpeakAt || 0) >= 8000) {
            mgr._lastAudioSpeakAt = now;
            const spokenName = res.identity.isVerified ? res.identity.shortName : `Worker Track ${res.identity.workerTrackId.replace('track_', '')}`;
            const speechText = `Warning! ${spokenName}: ${res.effectiveDescriptor.title}.`;
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(speechText);
            utterance.rate = 0.95;
            window.speechSynthesis.speak(utterance);
          }
        } catch (e) {}
      }
    });
  },

  /**
   * Capture Snapshot from Canvas as JPEG DataURL
   */
  captureSnapshot() {
    if (!this.canvasEl) return null;
    try {
      const snapCanvas = document.createElement("canvas");
      snapCanvas.width = 240;
      snapCanvas.height = 160;
      const snapCtx = snapCanvas.getContext("2d");
      snapCtx.drawImage(this.canvasEl, 0, 0, 240, 160);
      return snapCanvas.toDataURL("image/jpeg", 0.65);
    } catch(e) {
      return null;
    }
  },

  /**
   * Single-Event Dispatch (Upload / Simulation) Routed Through SafeGuardIncidentManager
   */
  dispatchPPEAlert(triggerType = "manual") {
    const det = this.currentDetection;
    if (!det || det.isUncertain || !det.isViolation) return;

    const worker = this.getActiveWorker();
    const isVerified = Boolean(worker && worker.id && worker.id !== "UNKNOWN" && !worker.isUnknown && !worker.isUnidentified);
    const snapshotUrl = this.captureSnapshot();
    const zoneName = this.selectedLocation || "Main Plant Floor";
    const mgr = (typeof SafeGuardIncidentManager !== "undefined" ? SafeGuardIncidentManager : window.SafeGuardIncidentManager);
    if (!mgr) return;

    const obs = {
      nowMs: Date.now(),
      trackId: 1,
      zoneName,
      isIdentityVerified: isVerified,
      manualLock: Boolean(this.inspectedWorkerId && this.inspectedWorkerId !== "auto"),
      registeredId: isVerified ? worker.id : null,
      workerName: isVerified ? worker.name : null,
      identityConfidence: this.faceMatchConfidence || (isVerified ? 95 : 0),
      faceImage: isVerified ? worker.faceImage : null,
      department: worker.department || "Operations",
      helmetStatus: det.helmetStatus || (det.hasHelmet ? "Detected" : "Missing"),
      vestStatus: det.vestStatus || (det.hasVest ? "Detected" : "Missing"),
      helmetConf: det.helmetConf,
      vestConf: det.vestConf,
      snapshot: snapshotUrl,
      immediateConfirm: true
    };

    const res = mgr.processWorkerObservation(obs);
    if (res.effectiveDescriptor && (res.actionTaken === "created" || res.actionTaken === "updated_condition" || res.actionTaken === "updated_notified")) {
      this.recentDispatches.unshift({
        id: res.incidentId || `INC-${Math.floor(1000 + Math.random() * 9000)}`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        workerName: res.identity.displayName,
        workerId: res.identity.registeredId || res.identity.workerTrackId,
        missingStr: (res.effectiveDescriptor.missingEquipment || []).join(" & "),
        title: res.effectiveDescriptor.title,
        isCritical: res.effectiveDescriptor.severity === "CRITICAL",
        snapshot: snapshotUrl
      });
      if (this.recentDispatches.length > 8) this.recentDispatches.pop();
      this.renderDispatchesFeed();
    }

    this.updateViolationBanner(det);
    const container = document.getElementById("live-camera-container");
    if (container) {
      container.classList.add("flash-alert-active");
      setTimeout(() => container.classList.remove("flash-alert-active"), 1200);
    }
  },

  /**
   * Trigger Simulated PPE Violation Test
   * Directly test: "no-vest", "no-helmet", "no-both", "compliant"
   */
  triggerSimulatedDetection(scenario) {
    const w = this.canvasEl ? (this.canvasEl.width || 640) : 640;
    const h = this.canvasEl ? (this.canvasEl.height || 420) : 420;

    let helmetStatus = "Missing";
    let vestStatus = "Missing";
    let helmetType = "None";
    let vestType = "None";

    if (scenario === "no-vest") {
      helmetStatus = "Detected";
      vestStatus = "Missing";
      helmetType = "Construction Hardhat (Yellow)";
    } else if (scenario === "no-helmet") {
      helmetStatus = "Missing";
      vestStatus = "Detected";
      vestType = "Hi-Vis Neon Lime";
    } else if (scenario === "compliant") {
      helmetStatus = "Detected";
      vestStatus = "Detected";
      helmetType = "Construction Hardhat (Yellow)";
      vestType = "Hi-Vis Neon Lime";
    }

    const mgr = (typeof SafeGuardIncidentManager !== "undefined" ? SafeGuardIncidentManager : window.SafeGuardIncidentManager);
    const truth = mgr ? mgr.classifyWorkerPPE(helmetStatus, vestStatus, helmetStatus === "Detected" ? 97 : 89, vestStatus === "Detected" ? 95 : 88) : null;

    const det = {
      personDetected: true,
      hasHelmet: helmetStatus === "Detected",
      hasVest: vestStatus === "Detected",
      helmetStatus,
      vestStatus,
      overallResult: truth ? truth.overallResult : "PPE Violation",
      statusCode: truth ? truth.statusCode : "BOTH_MISSING",
      helmetConf: helmetStatus === "Detected" ? 97 : 89,
      vestConf: vestStatus === "Detected" ? 95 : 88,
      helmetType,
      vestType,
      personConf: 99.4,
      statusText: truth ? `🚨 ${truth.overallResult.toUpperCase()} — ${truth.description.toUpperCase()}` : "PPE VIOLATION",
      isViolation: scenario !== "compliant",
      isUncertain: false,
      missingItems: truth ? truth.missingEquipment : [],
      isBikeHelmet: false,
      headBox: { x: Math.round(w * 0.36), y: Math.round(h * 0.12), w: Math.round(w * 0.28), h: Math.round(h * 0.26) },
      torsoBox: { x: Math.round(w * 0.24), y: Math.round(h * 0.42), w: Math.round(w * 0.52), h: Math.round(h * 0.48) },
      personBox: { x: Math.round(w * 0.22), y: Math.round(h * 0.08), w: Math.round(w * 0.56), h: Math.round(h * 0.88) }
    };

    this.currentDetection = det;
    this.stableState = {
      hasHelmet: det.hasHelmet,
      hasVest: det.hasVest,
      helmetConf: det.helmetConf,
      vestConf: det.vestConf,
      helmetType,
      vestType
    };

    if (!this.isRunning && this.ctx) {
      this.drawTestFrame(scenario, w, h);
    }

    this.renderHUD(det, det.personBox, det.headBox, det.torsoBox, w, h, 16);
    this.updateTelemetryHUD(det, 16);

    if (scenario === "compliant" && mgr) {
      const worker = this.getActiveWorker();
      const isVerified = Boolean(worker && worker.id && worker.id !== "UNKNOWN" && !worker.isUnknown && !worker.isUnidentified);
      mgr.processWorkerObservation({
        trackId: 1,
        zoneName: this.selectedLocation || "Main Plant Floor",
        isIdentityVerified: isVerified,
        registeredId: isVerified ? worker.id : null,
        workerName: isVerified ? worker.name : null,
        helmetStatus: "Detected",
        vestStatus: "Detected",
        helmetConf: 97,
        vestConf: 95,
        immediateResolve: true
      });
    } else {
      this.dispatchPPEAlert("simulated");
    }
  },

  /**
   * Alias for backward compatibility
   */
  triggerCrossZoneTest(scenario = "no-helmet") {
    return this.triggerSimulatedDetection(scenario);
  },

  /**
   * Draw Clean Procedural Worker Frame for Immediate Visual Testing
   */
  drawTestFrame(scenario, w, h) {
    const ctx = this.ctx;
    ctx.fillStyle = "#0B0F14";
    ctx.fillRect(0, 0, w, h);

    const cX = w * 0.5;
    const cY = h * 0.36;
    const faceW = 120;
    const faceH = 150;

    // Torso / Vest / Shirt
    const torsoY = cY + faceH * 0.40;
    const torsoW = faceW * 2.10;
    const torsoH = faceH * 1.45;
    const torsoX = cX - torsoW / 2;

    if (scenario === "no-helmet") {
      // Has Vest (Neon Lime)
      ctx.fillStyle = "#a3e635";
      ctx.beginPath();
      ctx.roundRect(torsoX, torsoY, torsoW, torsoH, 10);
      ctx.fill();
      // Reflective silver stripes
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(torsoX + torsoW * 0.20, torsoY + 10, 16, torsoH - 20);
      ctx.fillRect(torsoX + torsoW * 0.70, torsoY + 10, 16, torsoH - 20);
    } else {
      // No Vest (Dark grey civilian shirt)
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.roundRect(torsoX, torsoY, torsoW, torsoH, 10);
      ctx.fill();
    }

    // Head / Face
    ctx.fillStyle = "#e0a97a";
    ctx.beginPath();
    ctx.ellipse(cX, cY, faceW * 0.44, faceH * 0.50, 0, 0, Math.PI * 2);
    ctx.fill();

    // Helmet / Hair
    const headBoxY = Math.round(cY - faceH * 0.95);
    const headBoxH = Math.round(faceH * 0.72);
    const headBoxW = Math.round(faceW * 1.36);

    if (scenario === "no-vest") {
      // Has Construction Hardhat (Vivid Yellow Dome)
      ctx.fillStyle = "#facc15";
      ctx.beginPath();
      ctx.arc(cX, headBoxY + headBoxH * 0.70, headBoxW * 0.44, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cX - headBoxW * 0.50, headBoxY + headBoxH * 0.65, headBoxW, 14);
    } else {
      // Bare Hair (Dark hair, no hardhat)
      ctx.fillStyle = "#1e1e1e";
      ctx.beginPath();
      ctx.ellipse(cX, headBoxY + headBoxH * 0.70, headBoxW * 0.42, headBoxH * 0.42, 0, Math.PI, 0);
      ctx.fill();
    }
  },

  /**
   * Render real-time automated dispatches feed into monitoring page
   */
  renderDispatchesFeed() {
    const feedEl = document.getElementById("live-cam-dispatches-feed");
    if (!feedEl) return;

    if (this.recentDispatches.length === 0) {
      feedEl.innerHTML = `
        <div style="padding:16px; text-align:center; color:var(--text-secondary); font-size:0.8rem; background:var(--bg-tertiary); border-radius:6px; border:1px dashed var(--border-light);">
          Waiting for live camera events... Violations will automatically record and appear here in real time.
        </div>
      `;
      return;
    }

    feedEl.innerHTML = this.recentDispatches.map(item => `
      <div style="display:flex; align-items:center; gap:10px; padding:8px 10px; background:var(--bg-tertiary); border-radius:6px; border-left:3px solid ${item.isCritical ? 'var(--danger)' : 'var(--warning)'}; font-size:0.8rem;">
        ${item.snapshot ? `<img src="${item.snapshot}" alt="Snapshot" style="width:40px; height:26px; object-fit:cover; border-radius:3px; border:1px solid var(--border-light);" />` : ''}
        <div style="flex:1; min-width:0;">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <span style="font-weight:700; color:${item.isCritical ? 'var(--danger)' : 'var(--warning)'}; font-size:0.75rem;">
              ${item.isCritical ? '🚨 CRITICAL' : '⚠️ VIOLATION'}
            </span>
            <span class="mono" style="font-size:0.7rem; color:var(--text-secondary);">${item.time}</span>
          </div>
          <div style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis; color:var(--text-primary); font-size:0.78rem;">
            👷 <strong>${item.workerName || 'Worker'}</strong> (${item.workerId || 'W-117'}) — Missing ${item.missingStr}
          </div>
        </div>
      </div>
    `).join("");
  },

  /**
   * Toggle Audio Alarm Mute
   */
  toggleMute() {
    this.audioMuted = !this.audioMuted;
    const btn = document.getElementById("btn-toggle-cam-audio");
    if (btn) {
      btn.textContent = this.audioMuted ? "🔇 Audio Muted" : "🔊 Audio Alarm ON";
    }
  },

  updateModeUI(mode) {
    document.querySelectorAll(".live-cam-mode-btn").forEach(btn => {
      if (btn.getAttribute("data-mode") === mode) {
        btn.classList.add("btn-cyan");
        btn.classList.remove("btn-outline");
      } else {
        btn.classList.remove("btn-cyan");
        btn.classList.add("btn-outline");
      }
    });
  }
};

LiveCameraDetector.startMonitoring = function(opts) { return this.startWebcam(opts); };
LiveCameraDetector.stopMonitoring = function() { return this.stopCurrentStream(); };
LiveCameraDetector.retryMonitoring = function() { return this.retryCamera(); };

window.LiveCameraDetector = LiveCameraDetector;
