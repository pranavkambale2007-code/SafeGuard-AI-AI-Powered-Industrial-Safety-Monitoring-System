/**
 * SafeGuard AI — Real-Time Neural Person Detection & Multi-Object Tracking Engine
 * Uses TensorFlow.js + Pretrained COCO-SSD (MobileNetV2 Lite) for genuine person detection.
 * Strict Pipeline:
 * 1. Receive raw video/canvas frame
 * 2. Run neural network object detection (`person` class, COCO ID 1)
 * 3. Filter low-confidence boxes & apply IoU Non-Maximum Suppression (NMS)
 * 4. Maintain stable temporary Track IDs across frames
 * 5. Export verified person bounding boxes + adaptive head/torso/face regions for downstream identity & PPE stages
 */

const SafeGuardPersonDetector = {
  // Model state
  model: null,
  modelStatus: "UNINITIALIZED", // "UNINITIALIZED" | "LOADING" | "READY" | "ERROR"
  modelError: null,
  modelName: "COCO-SSD (ssdlite_mobilenet_v2)",
  modelSource: "assets/models/coco-ssd/model.json",
  supportedClasses: ["person"],
  personClassIndex: 1, // COCO class ID 1 (array index 0 in COCO-SSD CLASSES map)

  // Inference & runtime telemetry
  inferenceStatus: "IDLE", // "IDLE" | "RUNNING" | "READY" | "ERROR" | "AWAITING_CAMERA"
  _loadPromise: null,
  _inferenceInFlight: false,
  _lastInferenceStartedAt: 0,
  _inferenceIntervalMs: 65, // ~15 FPS neural inference decoupled from 30 FPS video draw
  framesProcessed: 0,
  lastInferenceMs: 0,
  lastSuccessTimestamp: null,
  lastZeroPeopleReason: "Awaiting camera frames",

  // Thresholds
  minConfidence: 0.40,
  nmsIoUThreshold: 0.50,
  maxDetections: 25,

  // Multi-object tracker across consecutive frames
  nextTrackId: 1,
  activeTracks: new Map(), // trackId -> { trackId, bbox, confidence, lastSeen, missedFrames, hits }
  maxMissedFrames: 8,
  trackTimeoutMs: 1800,
  latestDetections: [],

  /**
   * Load TensorFlow.js backend & Pretrained COCO-SSD Person Detection Model
   */
  async loadModel() {
    if (this.modelStatus === "READY" && this.model) {
      return this.model;
    }
    if (this._loadPromise) {
      return this._loadPromise;
    }

    this.modelStatus = "LOADING";
    this.modelError = null;
    this.lastZeroPeopleReason = "Loading pretrained COCO-SSD person detection weights...";
    this._emitDebugEvent();

    this._loadPromise = (async () => {
      try {
        if (typeof cocoSsd === "undefined" || typeof tf === "undefined") {
          throw new Error("TensorFlow.js or COCO-SSD library not loaded in page.");
        }

        if (typeof tf.ready === "function") {
          await tf.ready();
        }

        // Load bundled local weights first (offline / localhost / GitHub Pages safe), fallback to default URL if blocked (e.g. file://)
        const localModelUrl = "assets/models/coco-ssd/model.json";
        let loaded = null;
        try {
          loaded = await cocoSsd.load({
            base: "lite_mobilenet_v2",
            modelUrl: localModelUrl
          });
          this.modelSource = `Local (${localModelUrl})`;
        } catch (localErr) {
          console.warn("[SafeGuard PersonDetector] Local model load failed, falling back to TFHub URL:", localErr.message);
          loaded = await cocoSsd.load({ base: "lite_mobilenet_v2" });
          this.modelSource = "Remote TFHub CDN (ssdlite_mobilenet_v2)";
        }

        this.model = loaded;
        this.modelStatus = "READY";
        this.inferenceStatus = "IDLE";
        this.lastZeroPeopleReason = "Model ready — waiting for live camera frames.";
        console.log(`[SafeGuard PersonDetector] ${this.modelName} loaded via ${this.modelSource} (backend: ${typeof tf !== 'undefined' && tf.getBackend ? tf.getBackend() : 'cpu'})`);
        this._emitDebugEvent();
        return this.model;
      } catch (err) {
        this.model = null;
        this.modelStatus = "ERROR";
        this.inferenceStatus = "ERROR";
        this.modelError = err && err.message ? err.message : String(err);
        this.lastZeroPeopleReason = `Model failed to load: ${this.modelError}`;
        console.error("[SafeGuard PersonDetector] Model load failure:", err);
        this._emitDebugEvent();
        throw err;
      } finally {
        this._loadPromise = null;
      }
    })();

    return this._loadPromise;
  },

  /**
   * Compute IoU between two {x, y, w, h} bounding boxes
   */
  computeIoU(boxA, boxB) {
    if (!boxA || !boxB) return 0;
    const ax1 = boxA.x, ay1 = boxA.y, ax2 = boxA.x + boxA.w, ay2 = boxA.y + boxA.h;
    const bx1 = boxB.x, by1 = boxB.y, bx2 = boxB.x + boxB.w, by2 = boxB.y + boxB.h;

    const ix1 = Math.max(ax1, bx1);
    const iy1 = Math.max(ay1, by1);
    const ix2 = Math.min(ax2, bx2);
    const iy2 = Math.min(ay2, by2);

    const iw = Math.max(0, ix2 - ix1);
    const ih = Math.max(0, iy2 - iy1);
    const inter = iw * ih;
    const union = Math.max(1, boxA.w * boxA.h) + Math.max(1, boxB.w * boxB.h) - inter;
    return union > 0 ? inter / union : 0;
  },

  /**
   * Non-Maximum Suppression to remove duplicate boxes on the same person
   */
  applyNMS(detections, iouThresh = this.nmsIoUThreshold) {
    const sorted = detections.slice().sort((a, b) => b.confidence - a.confidence);
    const kept = [];
    for (const det of sorted) {
      let suppress = false;
      for (const k of kept) {
        if (this.computeIoU(det.bbox, k.bbox) > iouThresh) {
          suppress = true;
          break;
        }
      }
      if (!suppress) kept.push(det);
    }
    return kept;
  },

  /**
   * Decode raw COCO-SSD predictions strictly filtering `person` class and clamping to frame bounds
   */
  decodePersonPredictions(rawPredictions, frameW, frameH) {
    if (!Array.isArray(rawPredictions) || rawPredictions.length === 0) return [];

    const personBoxes = [];
    for (const pred of rawPredictions) {
      if (!pred || !pred.bbox || pred.bbox.length < 4) continue;
      const clsName = String(pred.class || "").trim().toLowerCase();
      if (clsName !== "person") continue;

      const score = Number(pred.score || 0);
      if (score < this.minConfidence) continue;

      const [rx, ry, rw, rh] = pred.bbox;
      const x = Math.max(2, Math.round(rx));
      const y = Math.max(2, Math.round(ry));
      const w = Math.min(frameW - x - 2, Math.round(rw));
      const h = Math.min(frameH - y - 2, Math.round(rh));

      // Filter impossible micro-artifacts
      if (w < 18 || h < 26) continue;

      personBoxes.push({
        bbox: { x, y, w, h },
        confidence: score,
        confidencePct: Math.round(score * 100),
        class: "person"
      });
    }

    return this.applyNMS(personBoxes, this.nmsIoUThreshold);
  },

  /**
   * Maintain stable Track IDs across consecutive frames using IoU + centroid proximity matching
   */
  trackDetections(cleanDetections, frameW, frameH, now = Date.now()) {
    const matchedDetIndices = new Set();
    const matchedTrackIds = new Set();
    const candidates = [];

    cleanDetections.forEach((det, dIdx) => {
      const dCx = det.bbox.x + det.bbox.w * 0.5;
      const dCy = det.bbox.y + det.bbox.h * 0.5;

      for (const [trackId, tr] of this.activeTracks.entries()) {
        const iou = this.computeIoU(det.bbox, tr.bbox);
        const tCx = tr.bbox.x + tr.bbox.w * 0.5;
        const tCy = tr.bbox.y + tr.bbox.h * 0.5;
        const dist = Math.hypot(dCx - tCx, dCy - tCy);
        const maxDist = Math.max(70, Math.max(det.bbox.w, tr.bbox.w) * 0.85);

        if (iou >= 0.15 || dist <= maxDist) {
          const score = iou * 2.0 + Math.max(0, 1 - dist / maxDist) * 0.5;
          candidates.push({ dIdx, trackId, score });
        }
      }
    });

    candidates.sort((a, b) => b.score - a.score);

    const trackedResults = new Array(cleanDetections.length);
    for (const cand of candidates) {
      if (matchedDetIndices.has(cand.dIdx) || matchedTrackIds.has(cand.trackId)) continue;
      matchedDetIndices.add(cand.dIdx);
      matchedTrackIds.add(cand.trackId);

      const det = cleanDetections[cand.dIdx];
      const tr = this.activeTracks.get(cand.trackId);

      // Exponential smoothing avoids bounding box jitter while staying responsive when walking
      const alpha = 0.55;
      const smoothedBox = {
        x: Math.round(tr.bbox.x * (1 - alpha) + det.bbox.x * alpha),
        y: Math.round(tr.bbox.y * (1 - alpha) + det.bbox.y * alpha),
        w: Math.round(tr.bbox.w * (1 - alpha) + det.bbox.w * alpha),
        h: Math.round(tr.bbox.h * (1 - alpha) + det.bbox.h * alpha)
      };

      tr.bbox = smoothedBox;
      tr.confidence = det.confidence;
      tr.confidencePct = det.confidencePct;
      tr.lastSeen = now;
      tr.missedFrames = 0;
      tr.hits += 1;

      trackedResults[cand.dIdx] = {
        trackId: cand.trackId,
        bbox: smoothedBox,
        confidence: det.confidence,
        confidencePct: det.confidencePct,
        class: "person",
        hits: tr.hits
      };
    }

    // Create new tracks for new people entering frame
    cleanDetections.forEach((det, dIdx) => {
      if (matchedDetIndices.has(dIdx)) return;
      const newId = this.nextTrackId++;
      matchedTrackIds.add(newId);
      this.activeTracks.set(newId, {
        trackId: newId,
        bbox: { ...det.bbox },
        confidence: det.confidence,
        confidencePct: det.confidencePct,
        lastSeen: now,
        missedFrames: 0,
        hits: 1
      });
      trackedResults[dIdx] = {
        trackId: newId,
        bbox: { ...det.bbox },
        confidence: det.confidence,
        confidencePct: det.confidencePct,
        class: "person",
        hits: 1
      };
    });

    // Age & prune tracks that left frame
    for (const [trackId, tr] of this.activeTracks.entries()) {
      if (!matchedTrackIds.has(trackId)) {
        tr.missedFrames += 1;
        if (tr.missedFrames > this.maxMissedFrames || (now - tr.lastSeen) > this.trackTimeoutMs) {
          this.activeTracks.delete(trackId);
        }
      }
    }

    // Sort left-to-right for readable consistent HUD & UI presentation
    const finalList = trackedResults.filter(Boolean).sort((a, b) => a.bbox.x - b.bbox.x);
    return this.attachAnatomicalRegions(finalList, frameW, frameH);
  },

  /**
   * Derive head, face, and torso regions from validated person bounding box
   * Adapts proportions for full-body standing vs close webcam chest-up framing
   * and clamps horizontal overlap between neighboring persons.
   */
  attachAnatomicalRegions(detections, frameW, frameH) {
    const regionsList = detections.map((det, idx) => {
      const b = det.bbox;
      const aspect = b.h / Math.max(1, b.w);
      const isCloseUp = aspect < 1.25;

      const headBox = {
        x: Math.max(2, Math.round(b.x + b.w * (isCloseUp ? 0.22 : 0.16))),
        y: Math.max(2, Math.round(b.y - b.h * 0.03)),
        w: Math.min(frameW - 4, Math.round(b.w * (isCloseUp ? 0.56 : 0.68))),
        h: Math.min(frameH - 4, Math.round(b.h * (isCloseUp ? 0.42 : 0.28)))
      };

      const faceSize = Math.max(28, Math.min(frameW - 8, Math.round(Math.min(b.w * (isCloseUp ? 0.44 : 0.56), b.h * (isCloseUp ? 0.38 : 0.24)))));
      const faceCenterX = b.x + b.w * 0.5;
      const faceCenterY = b.y + b.h * (isCloseUp ? 0.26 : 0.15);
      const faceBox = {
        x: Math.max(2, Math.round(faceCenterX - faceSize * 0.5)),
        y: Math.max(2, Math.round(faceCenterY - faceSize * 0.5)),
        w: faceSize,
        h: faceSize,
        cX: faceCenterX,
        cY: faceCenterY
      };

      const torsoBox = {
        x: Math.max(2, Math.round(b.x + b.w * (isCloseUp ? 0.08 : 0.10))),
        y: Math.max(2, Math.round(b.y + b.h * (isCloseUp ? 0.42 : 0.22))),
        w: Math.min(frameW - 4, Math.round(b.w * (isCloseUp ? 0.84 : 0.80))),
        h: Math.min(frameH - 4, Math.round(b.h * (isCloseUp ? 0.56 : 0.46)))
      };

      return {
        personDetected: true,
        trackId: det.trackId,
        workerIndex: idx + 1,
        personConf: det.confidencePct,
        personScore: det.confidence,
        personBox: { ...b },
        headBox,
        faceBox,
        torsoBox,
        cX: b.x + b.w * 0.5,
        cY: faceCenterY
      };
    });

    // Horizontal isolation clamp between overlapping adjacent persons to prevent cross-worker PPE bleed
    if (regionsList.length > 1) {
      for (let i = 0; i < regionsList.length - 1; i++) {
        const leftW = regionsList[i];
        const rightW = regionsList[i + 1];
        const midX = Math.round((leftW.cX + rightW.cX) / 2);

        if (leftW.headBox.x + leftW.headBox.w > midX + 6) {
          leftW.headBox.w = Math.max(20, (midX + 6) - leftW.headBox.x);
        }
        if (rightW.headBox.x < midX - 6) {
          const shift = (midX - 6) - rightW.headBox.x;
          rightW.headBox.x = midX - 6;
          rightW.headBox.w = Math.max(20, rightW.headBox.w - shift);
        }
        if (leftW.torsoBox.x + leftW.torsoBox.w > midX + 8) {
          leftW.torsoBox.w = Math.max(24, (midX + 8) - leftW.torsoBox.x);
        }
        if (rightW.torsoBox.x < midX - 8) {
          const shiftT = (midX - 8) - rightW.torsoBox.x;
          rightW.torsoBox.x = midX - 8;
          rightW.torsoBox.w = Math.max(24, rightW.torsoBox.w - shiftT);
        }
      }
    }

    return regionsList;
  },

  /**
   * Non-blocking trigger of neural inference on live camera/canvas frame
   */
  scheduleInference(sourceCanvas, frameW, frameH) {
    if (this.modelStatus === "UNINITIALIZED") {
      this.loadModel().catch(() => {});
      return;
    }
    if (this.modelStatus !== "READY" || !this.model) {
      return;
    }

    const now = performance.now();
    if (this._inferenceInFlight || (now - this._lastInferenceStartedAt) < this._inferenceIntervalMs) {
      return;
    }

    this._inferenceInFlight = true;
    this._lastInferenceStartedAt = now;
    this.inferenceStatus = "RUNNING";

    const t0 = performance.now();
    this.model.detect(sourceCanvas, this.maxDetections, this.minConfidence)
      .then(rawPredictions => {
        const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
        const decoded = this.decodePersonPredictions(rawPredictions, frameW, frameH);
        const tracked = this.trackDetections(decoded, frameW, frameH, Date.now());

        this.framesProcessed += 1;
        this.lastInferenceMs = elapsedMs;
        this.lastSuccessTimestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        this.latestDetections = tracked;
        this.inferenceStatus = "READY";

        if (tracked.length === 0) {
          this.lastZeroPeopleReason = `No person above ${Math.round(this.minConfidence * 100)}% confidence in current frame (raw detections: ${rawPredictions.length})`;
        } else {
          this.lastZeroPeopleReason = "";
        }

        this._emitDebugEvent();
      })
      .catch(err => {
        this.inferenceStatus = "ERROR";
        this.lastZeroPeopleReason = `Inference error: ${err && err.message ? err.message : err}`;
        console.error("[SafeGuard PersonDetector] Inference error:", err);
        this._emitDebugEvent();
      })
      .finally(() => {
        this._inferenceInFlight = false;
      });
  },

  /**
   * Synchronous helper for single-image / immediate inspection paths
   */
  async detectNow(sourceCanvas, frameW, frameH) {
    if (this.modelStatus !== "READY") {
      await this.loadModel();
    }
    const t0 = performance.now();
    const rawPredictions = await this.model.detect(sourceCanvas, this.maxDetections, this.minConfidence);
    const elapsedMs = Math.max(1, Math.round(performance.now() - t0));
    const decoded = this.decodePersonPredictions(rawPredictions, frameW, frameH);
    const tracked = this.trackDetections(decoded, frameW, frameH, Date.now());

    this.framesProcessed += 1;
    this.lastInferenceMs = elapsedMs;
    this.lastSuccessTimestamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    this.latestDetections = tracked;
    this.inferenceStatus = "READY";
    this.lastZeroPeopleReason = tracked.length === 0
      ? `No person above ${Math.round(this.minConfidence * 100)}% confidence in image`
      : "";
    this._emitDebugEvent();
    return tracked;
  },

  resetTracking() {
    this.activeTracks.clear();
    this.latestDetections = [];
    this.nextTrackId = 1;
  },

  getDebugTelemetry(cameraState = "CAMERA_IDLE") {
    const dets = this.latestDetections || [];
    return {
      cameraStatus: cameraState,
      modelName: this.modelName,
      modelSource: this.modelSource,
      modelStatus: this.modelStatus,
      modelError: this.modelError,
      inferenceStatus: this.inferenceStatus,
      framesProcessed: this.framesProcessed,
      inferenceTimeMs: this.lastInferenceMs,
      peopleCount: dets.length,
      confidences: dets.map(d => `${d.personConf}%`),
      trackingIds: dets.map(d => `#${d.trackId}`),
      lastSuccessTimestamp: this.lastSuccessTimestamp || "—",
      zeroPeopleReason: dets.length === 0 ? this.lastZeroPeopleReason : "Active detections present"
    };
  },

  _emitDebugEvent() {
    if (typeof window !== "undefined" && typeof CustomEvent !== "undefined") {
      try {
        window.dispatchEvent(new CustomEvent("safeguard_person_debug_updated", {
          detail: this.getDebugTelemetry()
        }));
      } catch (e) {}
    }
  }
};

window.SafeGuardPersonDetector = SafeGuardPersonDetector;
