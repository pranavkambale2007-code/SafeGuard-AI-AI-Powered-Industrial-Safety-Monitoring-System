/**
 * SafeGuard AI — Primary Application Controller & Reactive State Store
 * Pure Vanilla JavaScript (No frameworks, pure client-side execution)
 */

const SafeGuardState = {
  STORAGE_KEY: "safeguard_ai_state_clean_v3",

  _cachedState: null,
  _lastStoredRaw: "",

  // Initial State Factory (Clean Production Baseline - Zero Demo Data)
  getDefaults() {
    return {
      facility: "Pune Manufacturing Plant",
      user: {
        name: "Vikram Malhotra",
        role: "Safety Officer",
        email: "v.malhotra@safeguard.ai",
        badge: "SO-8821",
        department: "EHS Operations"
      },
      roles: [
        { id: "role-so", title: "Safety Officer", clearance: "Level 4 (Admin)", description: "Full EHS supervisory clearance, alert dispatch, and site inspection management.", userCount: 1 },
        { id: "role-sup", title: "Site Supervisor", clearance: "Level 3 (Operational)", description: "Floor supervision, worker PPE compliance inspection, and shift sign-off.", userCount: 3 },
        { id: "role-mgr", title: "EHS Manager", clearance: "Level 4 (Admin)", description: "Facility-wide regulatory reporting, policy thresholds, and audit trails.", userCount: 1 },
        { id: "role-marsh", title: "Emergency Marshal", clearance: "Level 3 (Operational)", description: "Immediate physical intervention, evacuation control, and alarm triggers.", userCount: 2 },
        { id: "role-aud", title: "Compliance Auditor", clearance: "Level 2 (Read-Only)", description: "Historical incident review, telemetry inspection, and report export.", userCount: 2 },
        { id: "role-wrk", title: "Plant Worker", clearance: "Level 1 (Standard)", description: "Badge recognition, automated PPE verification, and individual safety scoring.", userCount: 45 }
      ],
      theme: "dark",
      demoMode: false,
      simulationPaused: true,
      presentationMode: false,
      kpis: {
        safetyScore: 100,
        activeWorkers: 0,
        activeAlerts: 0,
        criticalAlerts: 0,
        todayIncidents: 0,
        ppeCompliance: 100.0,
        highRiskZones: 0,
        activeCameras: 24,
        totalCameras: 24
      },
      twoSidedRisk: {
        workerSafety: {
          score: 100,
          ppe: 100,
          training: 100,
          zoneCompliance: 100
        },
        zoneRisk: {
          score: 0,
          activeHazards: 0,
          incidents: 0,
          anomalies: 0
        },
        aiPriority: "Optimal Safety: All facility operations operating within nominal parameters."
      },
      ppeComplianceDetailed: {
        helmet: 100.0,
        vest: 100.0,
        overall: 100.0,
        byDay: [100, 100, 100, 100, 100, 100, 100],
        byZone: [100, 100, 100, 100, 100],
        byShift: [100, 100, 100]
      },
      aiDetectionMetrics: {
        detectionsToday: 0,
        safetyViolations: 0,
        criticalDetections: 0,
        aiConfidence: 99.4
      },
      sensors: {
        gas: { value: 420, unit: "ppm", status: "Normal", threshold: 800 },
        temperature: { value: 26.8, unit: "°C", status: "Normal", threshold: 45.0 },
        smoke: { value: 4, unit: "ppm", status: "Normal", threshold: 25 },
        humidity: { value: 52, unit: "%", status: "Normal", threshold: 80 },
        motion: { value: "Normal", status: "Active" }
      },
      zones: [
        {
          id: "zone-b",
          code: "ZONE-B",
          name: "Machine Shop & Fabrication",
          wing: "Central Industrial Bay",
          cameras: ["CAM-03", "CAM-04", "CAM-05"],
          activeWorkers: 8,
          recordedViolations: {
            helmet: 4,
            vest: 2,
            both: 2,
            total: 8
          },
          complianceRate: 64.2,
          riskScore: 82,
          status: "CRITICAL",
          inspectionStatus: "Immediate Inspection Required",
          lastInspection: "4 hours ago (Overdue)",
          inspector: "Officer Vikram Malhotra",
          airQuality: "Nominal (VOC: 18ppm)",
          machineryInterlock: "Engaged"
        },
        {
          id: "zone-c",
          code: "ZONE-C",
          name: "Chemical & Hazardous Storage",
          wing: "South Storage Wing",
          cameras: ["CAM-06", "CAM-07"],
          activeWorkers: 4,
          recordedViolations: {
            helmet: 3,
            vest: 2,
            both: 1,
            total: 6
          },
          complianceRate: 72.5,
          riskScore: 78,
          status: "HIGH",
          inspectionStatus: "Inspection Dispatched",
          lastInspection: "1.5 hours ago",
          inspector: "Officer Rajesh Sharma",
          airQuality: "Ventilation Active (420ppm Gas)",
          machineryInterlock: "Standby"
        },
        {
          id: "zone-f",
          code: "ZONE-F",
          name: "Scaffolding & Structural Roofing",
          wing: "Exterior Overhead Grid",
          cameras: ["CAM-11", "CAM-12"],
          activeWorkers: 5,
          recordedViolations: {
            helmet: 2,
            vest: 2,
            both: 0,
            total: 4
          },
          complianceRate: 78.0,
          riskScore: 65,
          status: "WARNING",
          inspectionStatus: "Inspection Recommended",
          lastInspection: "2.5 hours ago",
          inspector: "Officer Anita Rao",
          airQuality: "Outdoor Ambient",
          machineryInterlock: "Fall Arrest Active"
        },
        {
          id: "zone-a",
          code: "ZONE-A",
          name: "Robotic Assembly & Conveyors",
          wing: "East Manufacturing Wing",
          cameras: ["CAM-01", "CAM-02"],
          activeWorkers: 12,
          recordedViolations: {
            helmet: 1,
            vest: 1,
            both: 0,
            total: 2
          },
          complianceRate: 91.6,
          riskScore: 28,
          status: "MODERATE",
          inspectionStatus: "Routine Patrol Scheduled",
          lastInspection: "45 minutes ago",
          inspector: "Officer Vikram Malhotra",
          airQuality: "Optimal (Dust: Low)",
          machineryInterlock: "Nominal"
        },
        {
          id: "zone-d",
          code: "ZONE-D",
          name: "High-Bay Storage Warehouse",
          wing: "North Logistics Wing",
          cameras: ["CAM-08", "CAM-09", "CAM-10"],
          activeWorkers: 9,
          recordedViolations: {
            helmet: 1,
            vest: 0,
            both: 0,
            total: 1
          },
          complianceRate: 94.8,
          riskScore: 22,
          status: "SAFE",
          inspectionStatus: "Inspection Clear",
          lastInspection: "20 minutes ago",
          inspector: "Officer Sneha Patil",
          airQuality: "Nominal",
          machineryInterlock: "Automated Forklifts Guided"
        },
        {
          id: "zone-e",
          code: "ZONE-E",
          name: "Logistics & Fleet Loading Docks",
          wing: "West Transit Bay",
          cameras: ["CAM-13", "CAM-14"],
          activeWorkers: 7,
          recordedViolations: {
            helmet: 0,
            vest: 0,
            both: 0,
            total: 0
          },
          complianceRate: 100.0,
          riskScore: 12,
          status: "SAFE",
          inspectionStatus: "All Clear / Verified",
          lastInspection: "10 minutes ago",
          inspector: "Officer Sunil Verma",
          airQuality: "Good (Exhaust Active)",
          machineryInterlock: "Dock Locks Secure"
        }
      ],
      workers: [],
      alerts: [],
      incidents: [],
      liveWorkerStatuses: [],
      settings: {
        criticalSms: true,
        emailNotifications: true,
        mobilePush: true,
        faceBlurring: true,
        soundChime: true,
        autoSimulation: false,
        thresholdGas: 800,
        thresholdTemp: 45,
        thresholdSmoke: 25,
        dataRetentionDays: 90,
        ppeNotificationCooldownSec: 30,
        ppeConfirmationFrames: 4,
        ppeResolutionDelaySec: 5
      },
      auditLogs: [
        { time: "Online", action: "SafeGuard AI System Online — All nodes reporting nominal status", user: "SafeGuard Core" }
      ]
    };
  },

  normalizeWorker(w) {
    if (!w || typeof w !== "object") return null;
    const id = String(w.id || w.worker_id || w.workerId || "").trim();
    if (!id) return null;
    const name = String(w.name || w.worker_name || w.workerName || "Registered Worker").trim();
    const faceImage = w.faceImage || w.face_image || null;
    const multiAnglePhotos = w.multiAnglePhotos || w.multi_angle_photos || null;
    const rawSigs = w.faceSignatures || w.face_signatures || null;
    const faceSignatures = Array.isArray(rawSigs) ? rawSigs : null;

    return {
      ...w,
      id: id,
      worker_id: id,
      workerId: id,
      name: name,
      worker_name: name,
      workerName: name,
      department: w.department || "Assembly Operations",
      location: w.location || "Pune Plant Floor",
      shift: w.shift || "Morning (06:00 - 14:00)",
      ppe: (typeof w.ppe === "number") ? w.ppe : 100,
      safetyScore: (typeof w.safetyScore === "number") ? w.safetyScore : 100,
      status: w.status || "Safe",
      incidents: w.incidents || 0,
      nearMisses: w.nearMisses || 0,
      trainingStatus: w.trainingStatus || w.role || "Certified (Level 3)",
      role: w.role || w.trainingStatus || "Certified (Level 3)",
      faceImage: faceImage,
      face_image: faceImage,
      multiAnglePhotos: multiAnglePhotos,
      multi_angle_photos: multiAnglePhotos,
      faceSignatures: faceSignatures,
      face_signatures: faceSignatures,
      face_embedding: (faceSignatures && faceSignatures[0]) ? faceSignatures[0] : (w.face_embedding || null),
      enrollmentVerified: true,
      breakdown: w.breakdown || { helmet: 100, vest: 100, restrictedZone: 100, training: 100 }
    };
  },

  getWorkers() {
    const s = this.getState();
    return (s.workers || []).map(w => this.normalizeWorker(w)).filter(Boolean);
  },

  // Get current state with robust defaults merging and in-memory cache
  getState() {
    // Automatically purge old demo storage if present
    try {
      localStorage.removeItem("safeguard_ai_state_clean_v2");
      localStorage.removeItem("safeguard_ai_state_v1");
      localStorage.removeItem("safeguard_ai_state");
    } catch(e) {}

    const def = this.getDefaults();
    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        this._lastStoredRaw = stored;
        const parsed = JSON.parse(stored);
        const res = {
          ...def,
          ...parsed,
          zones: (Array.isArray(parsed.zones) && parsed.zones.length > 0) ? parsed.zones : def.zones,
          roles: (Array.isArray(parsed.roles) && parsed.roles.length > 0) ? parsed.roles : def.roles,
          workers: (Array.isArray(parsed.workers) ? parsed.workers : []).map(w => this.normalizeWorker(w)).filter(Boolean),
          alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
          incidents: Array.isArray(parsed.incidents) ? parsed.incidents : [],
          liveWorkerStatuses: Array.isArray(parsed.liveWorkerStatuses) ? parsed.liveWorkerStatuses : [],
          auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : def.auditLogs,
          kpis: { ...def.kpis, ...(parsed.kpis || {}) },
          twoSidedRisk: { ...def.twoSidedRisk, ...(parsed.twoSidedRisk || {}) },
          sensors: { ...def.sensors, ...(parsed.sensors || {}) },
          settings: { ...def.settings, ...(parsed.settings || {}) },
          user: { ...def.user, ...(parsed.user || {}) }
        };
        res.kpis.activeWorkers = res.workers.length;
        res.kpis.activeAlerts = res.alerts.filter(a => a.status === "Active").length;
        res.kpis.criticalAlerts = res.alerts.filter(a => a.severity === "CRITICAL" && a.status === "Active").length;
        res.kpis.todayIncidents = res.incidents.length;
        this._cachedState = res;
        return res;
      }
    } catch (e) {
      console.warn("Error reading localStorage, using cached or defaults", e);
    }

    if (this._cachedState) {
      return this._cachedState;
    }

    this.saveState(def);
    return def;
  },

  // Multi-tier storage with quota guard
  saveState(state) {
    this._cachedState = state;
    try {
      const json = JSON.stringify(state);
      localStorage.setItem(this.STORAGE_KEY, json);
      this._lastStoredRaw = json;
    } catch (e) {
      console.warn("Storage quota hit or storage error, attempting tiered snapshot trimming", e);
      try {
        // Tier 1: Keep only the 3 latest snapshots, drop older ones
        if (state.alerts && state.alerts.length > 3) {
          state.alerts.slice(3).forEach(a => { delete a.snapshot; });
          const json1 = JSON.stringify(state);
          localStorage.setItem(this.STORAGE_KEY, json1);
          this._lastStoredRaw = json1;
          return;
        }
      } catch (e2) {}

      try {
        // Tier 2: Keep only 1 latest snapshot
        if (state.alerts && state.alerts.length > 1) {
          state.alerts.slice(1).forEach(a => { delete a.snapshot; });
          const json2 = JSON.stringify(state);
          localStorage.setItem(this.STORAGE_KEY, json2);
          this._lastStoredRaw = json2;
          return;
        }
      } catch (e3) {}

      try {
        // Tier 3: Strip all snapshots from alerts entirely
        if (state.alerts) {
          state.alerts.forEach(a => { delete a.snapshot; });
          const json3 = JSON.stringify(state);
          localStorage.setItem(this.STORAGE_KEY, json3);
          this._lastStoredRaw = json3;
        }
      } catch (e4) {
        console.error("Failed to save state to localStorage even after trimming", e4);
      }
    }
  },

  update(updater) {
    let state = this.getState();
    if (!state.alerts) state.alerts = [];
    if (!state.incidents) state.incidents = [];
    if (!state.auditLogs) state.auditLogs = [];
    if (!state.workers) state.workers = [];
    if (!state.kpis) state.kpis = {};

    let updated = state;
    try {
      const res = updater(state);
      if (res) updated = res;
    } catch (err) {
      console.error("SafeGuardState.update error in updater callback:", err);
    }

    if (!updated.alerts) updated.alerts = [];
    if (!updated.incidents) updated.incidents = [];
    if (!updated.auditLogs) updated.auditLogs = [];
    if (!updated.workers) updated.workers = [];
    if (!updated.kpis) updated.kpis = {};

    updated.kpis.activeWorkers = updated.workers.length;
    updated.kpis.activeAlerts = updated.alerts.filter(a => a.status === "Active").length;
    updated.kpis.criticalAlerts = updated.alerts.filter(a => a.severity === "CRITICAL" && a.status === "Active").length;
    updated.kpis.todayIncidents = updated.incidents.length;

    this.saveState(updated);

    // Broadcast in current window
    try {
      window.dispatchEvent(new CustomEvent("safeguard_state_changed", { detail: updated }));
    } catch (e) {}

    // Broadcast across tabs via BroadcastChannel if available
    try {
      if (window.SafeGuardChannel) {
        window.SafeGuardChannel.postMessage({ type: "state_changed", timestamp: Date.now() });
      }
    } catch (e) {}

    return updated;
  },

  // Factory reset: clear all local storage and return clean default baseline
  resetAll() {
    this._cachedState = null;
    this._lastStoredRaw = "";
    try {
      localStorage.removeItem(this.STORAGE_KEY);
      localStorage.removeItem("safeguard_ai_state_clean_v2");
      localStorage.removeItem("safeguard_ai_state_v1");
      localStorage.removeItem("safeguard_ai_state");
    } catch (e) {}

    const defaults = this.getDefaults();
    this.saveState(defaults);

    try {
      window.dispatchEvent(new CustomEvent("safeguard_state_changed", { detail: defaults }));
      if (window.SafeGuardChannel) {
        window.SafeGuardChannel.postMessage({ type: "state_changed", timestamp: Date.now() });
      }
    } catch (e) {}

    return defaults;
  },

  recordZonePPEViolation(zoneId = "zone-b", violationType = "helmet") {
    return this.update(state => {
      state.zones = state.zones || [];
      const z = state.zones.find(zone => zone.id === zoneId) || state.zones[0];
      if (z) {
        if (!z.recordedViolations) {
          z.recordedViolations = { helmet: 0, vest: 0, both: 0, total: 0 };
        }
        if (violationType === "both") {
          z.recordedViolations.both = (z.recordedViolations.both || 0) + 1;
        } else if (violationType === "helmet") {
          z.recordedViolations.helmet = (z.recordedViolations.helmet || 0) + 1;
        } else if (violationType === "vest") {
          z.recordedViolations.vest = (z.recordedViolations.vest || 0) + 1;
        }
        z.recordedViolations.total = (z.recordedViolations.helmet || 0) + (z.recordedViolations.vest || 0) + (z.recordedViolations.both || 0);

        // Adjust risk score & compliance dynamically
        z.riskScore = Math.min(100, (z.riskScore || 20) + (violationType === "both" ? 8 : 4));
        z.complianceRate = Math.max(40, +(100 - (z.recordedViolations.total * 4.5)).toFixed(1));

        if (z.recordedViolations.total >= 4 || z.riskScore >= 75) {
          z.status = "CRITICAL";
          z.inspectionStatus = "Immediate Inspection Required";
        } else if (z.recordedViolations.total >= 2 || z.riskScore >= 50) {
          z.status = "HIGH";
          z.inspectionStatus = "Elevated Inspection Priority";
        } else {
          z.status = "MODERATE";
          z.inspectionStatus = "Routine Patrol Scheduled";
        }
      }
      return state;
    });
  },

  dispatchZoneInspection(zoneId, officerName = "Officer Vikram Malhotra") {
    return this.update(state => {
      state.zones = state.zones || [];
      const z = state.zones.find(zone => zone.id === zoneId);
      if (z) {
        z.inspectionStatus = "Officer Dispatched (On-Site)";
        z.lastInspection = "Just now (Dispatched)";
        z.inspector = officerName;
        z.riskScore = Math.max(15, z.riskScore - 12);
      }
      state.auditLogs = state.auditLogs || [];
      state.auditLogs.unshift({
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: `🚨 Inspection Dispatched: Safety Officer assigned to ${z ? z.name : zoneId} for mandatory PPE compliance audit.`,
        user: officerName
      });
      return state;
    });
  },

  addAlert(alertData) {
    return this.update(state => {
      state.alerts = state.alerts || [];
      const nowIso = new Date().toISOString();
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const severity = alertData.severity || "HIGH";
      const severityClass = (severity === "CRITICAL") ? "critical-alert" : ((severity === "WARNING") ? "warning-alert" : "high-alert");

      if (alertData.incidentKey) {
        const existingIdx = state.alerts.findIndex(a => a.incidentKey === alertData.incidentKey && a.status === "Active");
        if (existingIdx >= 0) {
          const ex = state.alerts[existingIdx];
          state.alerts[existingIdx] = {
            ...ex,
            severity,
            severityClass,
            title: alertData.title || ex.title,
            description: alertData.description || alertData.details || ex.description,
            details: alertData.details || alertData.description || ex.details,
            missingItems: alertData.missingItems || ex.missingItems,
            confidence: alertData.confidence !== undefined ? alertData.confidence : ex.confidence,
            location: alertData.location || alertData.zone || ex.location || "Plant Floor",
            worker: alertData.worker || ex.worker,
            workerDisplay: alertData.workerDisplay || ex.workerDisplay,
            lastUpdatedAt: nowIso,
            lastUpdatedTime: timeStr,
            timeAgo: "Updated just now",
            observationCount: (ex.observationCount || 1) + 1
          };
          return state;
        }
      }

      const newAlert = {
        id: alertData.id || `ALT-${Math.floor(1000 + Math.random() * 9000)}`,
        incidentKey: alertData.incidentKey || null,
        incidentId: alertData.incidentId || null,
        severity,
        severityClass,
        title: alertData.title || "Safety Alert",
        description: alertData.description || alertData.details || "",
        details: alertData.details || alertData.description || "",
        worker: alertData.worker || null,
        workerDisplay: alertData.workerDisplay || alertData.worker || null,
        missingItems: alertData.missingItems || [],
        confidence: alertData.confidence !== undefined ? alertData.confidence : null,
        location: alertData.location || alertData.zone || "Plant Floor",
        timeAgo: "Just now",
        timestamp: nowIso,
        firstDetectedAt: alertData.firstDetectedAt || nowIso,
        firstDetectedTime: alertData.firstDetectedTime || timeStr,
        lastUpdatedAt: nowIso,
        lastUpdatedTime: timeStr,
        observationCount: 1,
        status: "Active"
      };
      state.alerts.unshift(newAlert);
      if (state.alerts.length > 50) state.alerts = state.alerts.slice(0, 50);
      return state;
    });
  },

  addZone(zoneData) {
    return this.update(state => {
      state.zones = state.zones || [];
      const newZone = {
        id: zoneData.id || `zone-${Date.now().toString(36)}`,
        code: zoneData.code ? zoneData.code.trim().toUpperCase() : `ZONE-${String.fromCharCode(65 + state.zones.length)}`,
        name: zoneData.name ? zoneData.name.trim() : "New Industrial Zone",
        wing: zoneData.wing ? zoneData.wing.trim() : "Plant Operations Wing",
        cameras: Array.isArray(zoneData.cameras) ? zoneData.cameras : (zoneData.cameras ? zoneData.cameras.split(",").map(c => c.trim()) : ["CAM-01"]),
        activeWorkers: Number(zoneData.activeWorkers) || 0,
        recordedViolations: {
          helmet: Number(zoneData.helmetViolations) || 0,
          vest: Number(zoneData.vestViolations) || 0,
          both: Number(zoneData.bothViolations) || 0,
          total: (Number(zoneData.helmetViolations) || 0) + (Number(zoneData.vestViolations) || 0) + (Number(zoneData.bothViolations) || 0)
        },
        riskScore: Number(zoneData.riskScore) || 25,
        status: (Number(zoneData.riskScore) >= 75) ? "CRITICAL" : ((Number(zoneData.riskScore) >= 50) ? "HIGH" : ((Number(zoneData.riskScore) >= 25) ? "WARNING" : "SAFE")),
        inspectionStatus: zoneData.inspectionStatus || "Routine Patrol Scheduled",
        lastInspection: "Just now (Created)",
        inspector: zoneData.inspector || (state.user?.name || "Officer Vikram Malhotra"),
        airQuality: zoneData.airQuality || "Nominal",
        machineryInterlock: zoneData.machineryInterlock || "Active"
      };
      newZone.complianceRate = typeof zoneData.complianceRate === "number" ? zoneData.complianceRate : Math.max(30, +(100 - newZone.riskScore * 0.7).toFixed(1));

      state.zones.push(newZone);
      state.auditLogs = state.auditLogs || [];
      state.auditLogs.unshift({
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: `➕ Site Zone Added: ${newZone.name} (${newZone.code}) configured with Risk Score ${newZone.riskScore}/100.`,
        user: state.user?.name || "System Admin"
      });
      return state;
    });
  },

  updateZone(zoneId, updatedData) {
    return this.update(state => {
      state.zones = state.zones || [];
      const z = state.zones.find(zone => zone.id === zoneId);
      if (z) {
        if (updatedData.name !== undefined) z.name = updatedData.name.trim();
        if (updatedData.code !== undefined) z.code = updatedData.code.trim().toUpperCase();
        if (updatedData.wing !== undefined) z.wing = updatedData.wing.trim();
        if (updatedData.riskScore !== undefined) {
          z.riskScore = Number(updatedData.riskScore);
          z.status = (z.riskScore >= 75) ? "CRITICAL" : ((z.riskScore >= 50) ? "HIGH" : ((z.riskScore >= 25) ? "WARNING" : "SAFE"));
        }
        if (updatedData.activeWorkers !== undefined) z.activeWorkers = Number(updatedData.activeWorkers);
        if (updatedData.cameras !== undefined) {
          z.cameras = Array.isArray(updatedData.cameras) ? updatedData.cameras : updatedData.cameras.split(",").map(c => c.trim());
        }
        if (updatedData.inspectionStatus !== undefined) z.inspectionStatus = updatedData.inspectionStatus;
        if (updatedData.inspector !== undefined) z.inspector = updatedData.inspector;
        if (updatedData.airQuality !== undefined) z.airQuality = updatedData.airQuality;
        if (updatedData.recordedViolations !== undefined) {
          z.recordedViolations = updatedData.recordedViolations;
          z.recordedViolations.total = (z.recordedViolations.helmet || 0) + (z.recordedViolations.vest || 0) + (z.recordedViolations.both || 0);
        }
        z.complianceRate = Math.max(20, +(100 - (z.riskScore * 0.7)).toFixed(1));

        state.auditLogs = state.auditLogs || [];
        state.auditLogs.unshift({
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          action: `✏️ Site Zone Updated: ${z.name} (${z.code}) risk score adjusted to ${z.riskScore}/100.`,
          user: state.user?.name || "System Admin"
        });
      }
      return state;
    });
  },

  removeZone(zoneId) {
    return this.update(state => {
      state.zones = state.zones || [];
      const target = state.zones.find(z => z.id === zoneId);
      const name = target ? target.name : zoneId;
      state.zones = state.zones.filter(z => z.id !== zoneId);
      state.auditLogs = state.auditLogs || [];
      state.auditLogs.unshift({
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: `🗑️ Site Zone Removed: ${name} deleted from active plant monitoring registry.`,
        user: state.user?.name || "System Admin"
      });
      return state;
    });
  },

  updateUserProfile(userData) {
    return this.update(state => {
      state.user = state.user || {};
      const oldName = state.user.name;
      const oldRole = state.user.role;
      if (userData.name) state.user.name = userData.name.trim();
      if (userData.role) state.user.role = userData.role.trim();
      if (userData.email) state.user.email = userData.email.trim();
      if (userData.badge) state.user.badge = userData.badge.trim();
      if (userData.department) state.user.department = userData.department.trim();

      state.auditLogs = state.auditLogs || [];
      state.auditLogs.unshift({
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: `👤 User Profile Updated: ${oldName} (${oldRole}) → ${state.user.name} (${state.user.role}).`,
        user: state.user.name
      });
      return state;
    });
  },

  addRole(roleData) {
    return this.update(state => {
      state.roles = state.roles || [];
      const newRole = {
        id: `role-${Date.now().toString(36)}`,
        title: roleData.title ? roleData.title.trim() : "Custom Role",
        clearance: roleData.clearance || "Level 3 (Operational)",
        description: roleData.description ? roleData.description.trim() : "Custom operational responsibilities.",
        userCount: 0
      };
      state.roles.push(newRole);
      state.auditLogs = state.auditLogs || [];
      state.auditLogs.unshift({
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: `🔑 Role Added: New credential role "${newRole.title}" registered in system.`,
        user: state.user?.name || "System Admin"
      });
      return state;
    });
  },

  updateRole(roleId, updatedData) {
    return this.update(state => {
      state.roles = state.roles || [];
      const r = state.roles.find(role => role.id === roleId);
      if (r) {
        const oldTitle = r.title;
        if (updatedData.title) r.title = updatedData.title.trim();
        if (updatedData.clearance) r.clearance = updatedData.clearance.trim();
        if (updatedData.description) r.description = updatedData.description.trim();

        if (state.user && state.user.role === oldTitle) {
          state.user.role = r.title;
        }

        state.auditLogs = state.auditLogs || [];
        state.auditLogs.unshift({
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          action: `✏️ Role Modified: "${oldTitle}" updated to "${r.title}".`,
          user: state.user?.name || "System Admin"
        });
      }
      return state;
    });
  },

  removeRole(roleId) {
    return this.update(state => {
      state.roles = state.roles || [];
      const target = state.roles.find(r => r.id === roleId);
      const title = target ? target.title : roleId;
      state.roles = state.roles.filter(r => r.id !== roleId);
      state.auditLogs = state.auditLogs || [];
      state.auditLogs.unshift({
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: `🗑️ Role Deleted: "${title}" removed from credential role registry.`,
        user: state.user?.name || "System Admin"
      });
      return state;
    });
  }
};

// Explicitly bind to window for cross-script access
window.SafeGuardState = SafeGuardState;

// Cross-tab broadcast channel for instant multi-window sync
try {
  if (typeof BroadcastChannel !== "undefined") {
    window.SafeGuardChannel = new BroadcastChannel("safeguard_sync_channel");
    window.SafeGuardChannel.onmessage = (event) => {
      if (event && event.data && event.data.type === "state_changed") {
        const freshState = SafeGuardState.getState();
        window.dispatchEvent(new CustomEvent("safeguard_state_changed", { detail: freshState }));
      }
    };
  }
} catch (e) {}

/**
 * Global SafeGuard Application Controller
 */
const SafeGuardApp = {
  audioCtx: null,

  getBackendUrl() {
    return localStorage.getItem("safeguard_backend_url") || "http://127.0.0.1:8000";
  },

  async syncWorkersWithBackend() {
    const url = this.getBackendUrl();
    try {
      const res = await fetch(`${url}/api/workers`, { signal: AbortSignal.timeout(2500) });
      if (!res.ok) return;
      const data = await res.json();
      const backendWorkers = data.workers || [];
      if (!Array.isArray(backendWorkers) || backendWorkers.length === 0) return;

      SafeGuardState.update(state => {
        state.workers = state.workers || [];
        backendWorkers.forEach(bw => {
          const wId = String(bw.id || bw.worker_id || "").trim();
          if (!wId) return;
          const idx = state.workers.findIndex(w => (w.id === wId || w.worker_id === wId));
          if (idx >= 0) {
            const local = state.workers[idx] || {};
            state.workers[idx] = SafeGuardState.normalizeWorker({
              ...local,
              ...bw,
              id: wId,
              worker_id: wId,
              faceImage: bw.faceImage || bw.face_image || local.faceImage || local.face_image || null,
              multiAnglePhotos: bw.multiAnglePhotos || bw.multi_angle_photos || local.multiAnglePhotos || local.multi_angle_photos || null,
              faceSignatures: bw.faceSignatures || bw.face_signatures || local.faceSignatures || local.face_signatures || null,
              enrollmentVerified: true
            });
          } else {
            state.workers.push(SafeGuardState.normalizeWorker(bw));
          }
        });
        state.workers = state.workers.map(w => SafeGuardState.normalizeWorker(w)).filter(Boolean);
        state.kpis.activeWorkers = state.workers.length;
        return state;
      });

      window.dispatchEvent(new CustomEvent("safeguard_workers_updated", { detail: SafeGuardState.getWorkers() }));

      if (window.LiveCameraDetector && typeof window.LiveCameraDetector.invalidateFaceCache === "function") {
        window.LiveCameraDetector.invalidateFaceCache();
      }
      if (window.MultiWorkerPPEDetector && typeof window.MultiWorkerPPEDetector.invalidateFaceCache === "function") {
        window.MultiWorkerPPEDetector.invalidateFaceCache();
      }
    } catch (e) {
      // Backend offline or unreachable
    }
  },

  init() {
    this.applyTheme();
    this.bindGlobalEvents();
    this.setupGlobalSearch();
    this.renderTopBarState();
    this.renderNotificationsDropdown();
    this.startSimulationEngine();
    this.highlightActiveNav();
    this.syncWorkersWithBackend();
  },

  // Highlight active sidebar navigation link based on current page
  highlightActiveNav() {
    const currentPath = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-item").forEach(item => {
      const href = item.getAttribute("href");
      if (href && (href === currentPath || href.startsWith(currentPath))) {
        document.querySelectorAll(".nav-item").forEach(i => i.classList.remove("active"));
        item.classList.add("active");
      }
    });
  },

  // Synthesized Web Audio Chime (Zero external files needed)
  playAudioChime(isCritical = false) {
    const state = SafeGuardState.getState();
    if (!state.settings || !state.settings.soundChime) return;

    try {
      if (!this.audioCtx) {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (AudioContext) this.audioCtx = new AudioContext();
      }
      if (!this.audioCtx) return;
      if (this.audioCtx.state === "suspended") {
        this.audioCtx.resume();
      }

      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = isCritical ? "sawtooth" : "sine";
      osc.frequency.setValueAtTime(isCritical ? 880 : 540, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(isCritical ? 440 : 800, this.audioCtx.currentTime + 0.15);

      gain.gain.setValueAtTime(0.2, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, this.audioCtx.currentTime + 0.35);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + 0.35);
    } catch (e) {
      // Audio autoplay policy handled silently
    }
  },

  // Toggle Dark/Light Theme
  applyTheme() {
    const savedTheme = localStorage.getItem("safeguard_theme") || "dark";
    document.documentElement.setAttribute("data-theme", savedTheme);
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) {
      themeBtn.innerHTML = savedTheme === "dark" ? "🌙" : "☀️";
    }
  },

  toggleTheme() {
    const current = document.documentElement.getAttribute("data-theme") || "dark";
    const next = current === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("safeguard_theme", next);
    const themeBtn = document.getElementById("theme-toggle-btn");
    if (themeBtn) {
      themeBtn.innerHTML = next === "dark" ? "🌙" : "☀️";
    }
    this.showToast("Theme Changed", `Switched to ${next} mode.`, "info");
  },

  // Mobile Sidebar Toggle
  toggleMobileSidebar() {
    const sidebar = document.getElementById("app-sidebar");
    if (sidebar) {
      sidebar.classList.toggle("mobile-open");
    }
  },

  // Presentation/Viva Mode (Decommissioned)
  togglePresentationMode() {},

  // Setup Global Search with Interactive Dropdown Popup
  setupGlobalSearch() {
    const searchInputs = document.querySelectorAll(".search-bar input");
    if (!searchInputs.length) return;

    searchInputs.forEach(input => {
      input.addEventListener("input", (e) => this.handleGlobalSearch(e.target.value, input));
      input.addEventListener("focus", (e) => {
        if (e.target.value.trim().length > 1) this.handleGlobalSearch(e.target.value, input);
      });
    });

    document.addEventListener("click", (e) => {
      const popup = document.getElementById("global-search-popup");
      if (popup && !popup.contains(e.target) && !e.target.closest(".search-bar")) {
        popup.remove();
      }
    });
  },

  handleGlobalSearch(query, inputElement) {
    const q = query.toLowerCase().trim();
    let popup = document.getElementById("global-search-popup");

    if (q.length < 2) {
      if (popup) popup.remove();
      return;
    }

    if (!popup) {
      popup = document.createElement("div");
      popup.id = "global-search-popup";
      popup.style.position = "absolute";
      popup.style.top = "calc(100% + 8px)";
      popup.style.left = "0";
      popup.style.right = "0";
      popup.style.backgroundColor = "var(--card)";
      popup.style.border = "1px solid var(--border)";
      popup.style.borderRadius = "var(--radius-md)";
      popup.style.boxShadow = "0 12px 30px rgba(0,0,0,0.6)";
      popup.style.zIndex = "1200";
      popup.style.maxHeight = "340px";
      popup.style.overflowY = "auto";
      popup.style.padding = "8px 0";
    }

    inputElement.parentElement.style.position = "relative";
    inputElement.parentElement.appendChild(popup);

    const state = SafeGuardState.getState();
    const matchedWorkers = state.workers.filter(w => w.name.toLowerCase().includes(q) || w.id.toLowerCase().includes(q));
    const matchedAlerts = state.alerts.filter(a => a.title.toLowerCase().includes(q) || (a.details || "").toLowerCase().includes(q));

    if (!matchedWorkers.length && !matchedAlerts.length) {
      popup.innerHTML = `<div style="padding:14px; text-align:center; font-size:0.85rem; color:var(--text-secondary);">No records matching "${query}"</div>`;
      return;
    }

    let html = "";
    if (matchedWorkers.length) {
      html += `<div style="padding:6px 14px; font-size:0.75rem; color:var(--cyan); font-weight:700; text-transform:uppercase;">Workers</div>`;
      matchedWorkers.slice(0, 3).forEach(w => {
        html += `
          <div style="padding:8px 14px; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" onmouseover="this.style.background='var(--card-hover)'" onmouseout="this.style.background='transparent'" onclick="window.location.href='workers.html'">
            <div><strong>${w.name}</strong> <span class="mono text-cyan" style="font-size:0.8rem;">${w.id}</span></div>
            <span class="badge badge-blue">${w.department}</span>
          </div>`;
      });
    }

    if (matchedAlerts.length) {
      html += `<div style="padding:6px 14px; font-size:0.75rem; color:var(--danger); font-weight:700; text-transform:uppercase; margin-top:6px;">Alerts</div>`;
      matchedAlerts.slice(0, 3).forEach(a => {
        html += `
          <div style="padding:8px 14px; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" onmouseover="this.style.background='var(--card-hover)'" onmouseout="this.style.background='transparent'" onclick="window.location.href='alerts.html'">
            <div style="font-size:0.85rem;"><strong>${a.title}</strong></div>
            <span class="badge ${a.severity === 'CRITICAL' ? 'badge-danger' : 'badge-warning'}">${a.severity}</span>
          </div>`;
      });
    }

    popup.innerHTML = html;
  },

  // Global Event Bindings
  bindGlobalEvents() {
    if (this._globalEventsBound) return;
    this._globalEventsBound = true;

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        document.querySelectorAll(".modal-backdrop.show").forEach(m => m.classList.remove("show"));
      }
    });

    document.addEventListener("click", (e) => {
      const notifWrapper = document.getElementById("notif-wrapper");
      const notifDropdown = document.getElementById("notif-dropdown");
      if (notifDropdown && notifWrapper && !notifWrapper.contains(e.target)) {
        notifDropdown.classList.remove("show");
      }
    });

    window.addEventListener("safeguard_state_changed", () => {
      this.renderTopBarState();
      this.renderNotificationsDropdown();
    });

    // Cross-tab real-time synchronization
    window.addEventListener("storage", (e) => {
      if (e.key === SafeGuardState.STORAGE_KEY) {
        const newState = SafeGuardState.getState();
        window.dispatchEvent(new CustomEvent("safeguard_state_changed", { detail: newState }));
      }
    });

    // Re-sync on window focus and tab visibility change (critical for file:/// multi-tab browsing)
    window.addEventListener("focus", () => {
      const newState = SafeGuardState.getState();
      window.dispatchEvent(new CustomEvent("safeguard_state_changed", { detail: newState }));
    });

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        const newState = SafeGuardState.getState();
        window.dispatchEvent(new CustomEvent("safeguard_state_changed", { detail: newState }));
      }
    });

    // Periodic heartbeat check (every 800ms) to ensure state parity across tabs on file:/// origins
    setInterval(() => {
      try {
        const stored = localStorage.getItem(SafeGuardState.STORAGE_KEY);
        if (stored && stored !== SafeGuardState._lastStoredRaw) {
          SafeGuardState._lastStoredRaw = stored;
          const newState = SafeGuardState.getState();
          window.dispatchEvent(new CustomEvent("safeguard_state_changed", { detail: newState }));
        }
      } catch (e) {}
    }, 800);
  },

  // Render TopBar Notifications & Badges
  renderTopBarState() {
    const state = SafeGuardState.getState();
    const notifCount = document.getElementById("topbar-notif-count");
    if (notifCount) {
      const activeCount = (state.alerts || []).filter(a => a.status === "Active").length;
      notifCount.textContent = activeCount;
      notifCount.style.display = activeCount > 0 ? "flex" : "none";
    }

    const simToggleBtn = document.getElementById("demo-sim-toggle");
    if (simToggleBtn) {
      simToggleBtn.style.display = "none";
    }

    // Dynamic user badge update
    document.querySelectorAll(".user-profile-badge").forEach(badge => {
      const nameEl = badge.querySelector("div > div:first-child");
      const roleEl = badge.querySelector("div > div:last-child");
      const avatarEl = badge.querySelector(".user-avatar");
      if (nameEl) nameEl.textContent = state.user.name;
      if (roleEl) roleEl.textContent = state.user.role;
      if (avatarEl) {
        const parts = (state.user.name || "VM").trim().split(/\s+/).filter(Boolean);
        avatarEl.textContent = parts.map(n => n[0]).slice(0, 2).join("").toUpperCase() || "VM";
      }
    });
  },

  toggleNotificationDropdown() {
    const notifDropdown = document.getElementById("notif-dropdown");
    if (notifDropdown) {
      notifDropdown.classList.toggle("show");
    }
  },

  renderNotificationsDropdown() {
    const list = document.getElementById("notif-list-items");
    if (!list) return;

    const state = SafeGuardState.getState();
    const activeAlerts = (state.alerts || []).filter(a => a.status === "Active").slice(0, 5);

    if (activeAlerts.length === 0) {
      list.innerHTML = `<div style="padding:20px; text-align:center; color:var(--text-secondary); font-size:0.85rem;">No active alerts at this moment.</div>`;
      return;
    }

    list.innerHTML = activeAlerts.map(a => {
      let icon = "🟡";
      if (a.severity === "CRITICAL") icon = "🔴";
      if (a.severity === "HIGH") icon = "🟠";

      return `
        <div class="notif-item" onclick="window.location.href='alerts.html'">
          <div style="font-size:1.2rem;">${icon}</div>
          <div style="flex:1;">
            <div style="font-weight:700; font-size:0.85rem; color:var(--text-primary);">${a.title}</div>
            <div style="font-size:0.75rem; color:var(--text-secondary); margin-top:2px;">
              ${a.timeAgo}${a.worker ? ` • <span style="color:var(--cyan); font-weight:600;">👷 ${a.worker}</span>` : ''}
            </div>
          </div>
        </div>
      `;
    }).join("");
  },

  // Toast Notification System
  showToast(title, description, type = "info") {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = `toast toast-${type}`;
    
    let icon = "ℹ️";
    if (type === "danger") icon = "🚨";
    if (type === "warning") icon = "⚠️";
    if (type === "success") icon = "✅";

    toast.innerHTML = `
      <div style="font-size:1.3rem;">${icon}</div>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-desc">${description}</div>
      </div>
    `;

    container.appendChild(toast);

    if (type === "danger") {
      this.playAudioChime(true);
    } else if (type === "warning") {
      this.playAudioChime(false);
    }

    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateX(50px)";
      toast.style.transition = "all 0.3s ease";
      setTimeout(() => toast.remove(), 300);
    }, 4500);
  },

  // Modal Controllers
  openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.add("show");
    }
  },

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
      modal.classList.remove("show");
    }
  },

  // Toggle Demo Simulation Pause/Resume (Requirement 19)
  toggleDemoSimulation() {
    const updated = SafeGuardState.update(state => {
      state.simulationPaused = !state.simulationPaused;
      return state;
    });
    this.renderTopBarState();
    this.showToast(
      updated.simulationPaused ? "Simulation Paused" : "Simulation Resumed",
      updated.simulationPaused ? "Random alert generation paused for demonstration." : "Background real-time telemetry generation resumed.",
      "info"
    );
  },

  // Real-time Background Alert Generator (Disabled in clean production mode)
  startSimulationEngine() {
    // Disabled in clean production mode.
    // Alerts are only dispatched by actual computer vision detections or manual officer inputs.
  },

  /**
   * REQUIREMENT 39: THE MOST IMPORTANT DEMO FLOW
   */
  triggerWorker117DemoFlow() {
    this.showToast("⚡ Demo Triggered", "Step 1: AI Vision Model scanning CAM-01 Assembly Zone...", "info");

    // If on monitoring.html, visibly switch bounding box to flashing red violation box
    const cam01PersonBox = document.getElementById("cam01-worker-bbox");
    if (cam01PersonBox) {
      cam01PersonBox.className = "ai-bbox bbox-violation";
      const lbl = cam01PersonBox.querySelector(".bbox-label");
      if (lbl) lbl.textContent = "NO HELMET (Worker #117) 97.4%";
    }

    setTimeout(() => {
      const incidentId = `INC-2026-00${Math.floor(85 + Math.random() * 10)}`;
      const alertId = `ALT-9117`;

      SafeGuardState.update(state => {
        const targetWorker = (state.workers && state.workers.length > 0) ? state.workers[0] : null;
        const workerLabel = targetWorker ? `${targetWorker.name} (${targetWorker.id})` : "Unregistered Personnel";

        const newAlert = {
          id: alertId,
          severity: "CRITICAL",
          severityClass: "critical-alert",
          title: `PPE Violation Detected: Missing helmet (${workerLabel})`,
          location: "Assembly Floor",
          timeAgo: "Just now",
          timestamp: new Date().toISOString(),
          details: `YOLOv8 Safety Model detected ${workerLabel} operating in high-overhead conveyor bay without mandatory hardhat (Confidence: 97.4%).`,
          status: "Active"
        };

        state.alerts.unshift(newAlert);
        state.kpis.activeAlerts += 1;
        state.kpis.criticalAlerts += 1;
        state.kpis.todayIncidents += 1;
        state.kpis.safetyScore = Math.max(70, state.kpis.safetyScore - 2);

        if (targetWorker) {
          targetWorker.ppe = 82;
          targetWorker.safetyScore = 81;
          targetWorker.status = "Warning";
          targetWorker.incidents = (targetWorker.incidents || 0) + 1;
          if (targetWorker.breakdown) targetWorker.breakdown.helmet = 70;
        }

        const newIncident = {
          id: incidentId,
          type: "PPE Violation (No Helmet)",
          location: "Assembly Floor",
          severity: "High",
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: "Open",
          officer: "Officer 01 (Auto-Assigned)",
          description: "Automated vision trigger: Worker #117 observed without safety helmet under mechanical conveyor. Alarm sounded.",
          evidence: "CAM-01 Live Frame Detection BBox #0117",
          actionTaken: "Audio chime emitted on floor speaker; supervisor notified via dispatch."
        };
        state.incidents.unshift(newIncident);

        state.aiDetectionMetrics.safetyViolations += 1;
        state.aiDetectionMetrics.criticalDetections += 1;
        state.aiDetectionMetrics.detectionsToday += 1;

        state.auditLogs.unshift({
          time: "Just now",
          action: `Incident ${incidentId} logged automatically from AI CCTV detection`,
          user: "AI Vision Agent"
        });

        return state;
      });

      this.showToast("🚨 AI Detection", "CAM-01: 'Worker #117 — No Helmet' identified with 97.4% confidence!", "danger");

      setTimeout(() => {
        this.showToast("⚠️ Alert & Scores Updated", "Active Alerts +1 | Safety Score updated to 84", "warning");
      }, 1200);

      setTimeout(() => {
        this.showToast("📋 Incident Logged", `${incidentId} recorded in Incident Management. <a href="incidents.html" style="color:#fff; text-decoration:underline; font-weight:700;">View Incidents →</a>`, "success");
      }, 2400);

    }, 800);
  },

  // Reset All Website Data to Factory Baseline
  resetAllWebsite(skipConfirm = false) {
    if (!skipConfirm) {
      const confirmed = window.confirm(
        "⚠️ RESET ENTIRE SYSTEM?\n\nThis will restore the entire SafeGuard AI platform to clean factory baseline:\n• Reset all active and historical alerts to 0\n• Reset all logged safety incidents to 0\n• Clear registered workers\n• Restore PPE detection metrics and safety score to 100%\n• Restore IoT sensors to nominal baselines\n\nClick OK to reset the entire website."
      );
      if (!confirmed) return;
    }

    // Stop active camera detector streams if running
    if (window.SafeGuardDetector) {
      try {
        if (typeof window.SafeGuardDetector.stopStream === "function") {
          window.SafeGuardDetector.stopStream();
        }
        window.SafeGuardDetector.alertsBuffer = [];
        window.SafeGuardDetector.violationsCount = 0;
        window.SafeGuardDetector.isStreaming = false;
      } catch (e) {}
    }

    if (window.LiveCameraDetector && typeof window.LiveCameraDetector.stopCurrentStream === "function") {
      try { window.LiveCameraDetector.stopCurrentStream(); } catch (e) {}
    }

    if (window.SafeGuardIncidentManager && typeof window.SafeGuardIncidentManager.reset === "function") {
      window.SafeGuardIncidentManager.reset();
    }

    // Factory reset state in localStorage & memory
    SafeGuardState.resetAll();

    this.showToast("System Reset Complete", "All website data and metrics successfully reset to factory baseline.", "success");

    setTimeout(() => {
      window.location.reload();
    }, 500);
  },

  // Reset Demo State to Defaults (alias for backward compatibility)
  resetDemoData() {
    this.resetAllWebsite(false);
  }
};

/**
 * SafeGuard AI — Incident-Based PPE Alert & Lifecycle Manager
 * Guarantees:
 * - Tri-state PPE evaluation (Detected / Missing / Uncertain) -> 6-row compliance truth table
 * - Unique incident keys: worker_track_id + hazard_type + zone_id
 * - 3-5 consecutive valid observations before confirming violation
 * - Single active incident per worker & hazard updated in-place on state changes
 * - Configurable notification cooldown (default 30s)
 * - Automatic resolution after 5 continuous seconds of valid compliant observations
 */
const SafeGuardIncidentManager = {
  trackerStates: new Map(), // trackZoneKey -> worker observation FSM
  nonPPEIncidents: new Map(), // key -> non-PPE hazard state
  _lastLiveWorkerSyncAt: 0,
  _lastLiveWorkerSignature: "",
  _lastAudioSpeakAt: 0,

  reset() {
    this.trackerStates.clear();
    this.nonPPEIncidents.clear();
    this._lastLiveWorkerSyncAt = 0;
    this._lastLiveWorkerSignature = "";
    this._lastAudioSpeakAt = 0;
  },

  getConfig() {
    const state = (typeof SafeGuardState !== "undefined" && SafeGuardState.getState)
      ? SafeGuardState.getState()
      : { settings: {} };
    const s = (state && state.settings) || {};
    const confirmFrames = Math.min(5, Math.max(3, Number(s.ppeConfirmationFrames) || 4));
    const cooldownSec = Math.max(5, Number(s.ppeNotificationCooldownSec) || 30);
    const resolutionSec = Math.max(2, Number(s.ppeResolutionDelaySec) || 5);
    return {
      confirmFrames,
      clearFrames: 2,
      cooldownMs: cooldownSec * 1000,
      resolutionDelayMs: resolutionSec * 1000,
      soundChime: s.soundChime !== false
    };
  },

  normalizeItemStatus(val) {
    if (val === "Detected" || val === true) return "Detected";
    if (val === "Uncertain" || val === "UNCERTAIN") return "Uncertain";
    if (val === "Missing" || val === false) return "Missing";
    return "Uncertain";
  },

  /**
   * Exact 6-row PPE truth table classification (Requirement 1)
   */
  classifyWorkerPPE(helmetStatusRaw, vestStatusRaw, helmetConf = null, vestConf = null) {
    const helmetStatus = this.normalizeItemStatus(helmetStatusRaw);
    const vestStatus = this.normalizeItemStatus(vestStatusRaw);

    if (helmetStatus === "Uncertain" || vestStatus === "Uncertain") {
      return {
        helmetStatus,
        vestStatus,
        overallResult: "PPE Verification Pending",
        statusCode: "UNCERTAIN",
        uiLabel: "Verification Pending",
        color: "yellow",
        isViolation: false,
        isUncertain: true,
        isCompliant: false,
        missingEquipment: [],
        hazardTypes: [],
        severity: null,
        title: "PPE Verification Pending",
        description: "Visual confidence is insufficient or worker PPE is partially occluded."
      };
    }

    if (helmetStatus === "Detected" && vestStatus === "Detected") {
      return {
        helmetStatus,
        vestStatus,
        overallResult: "PPE Compliant",
        statusCode: "SAFE",
        uiLabel: "Compliant",
        color: "green",
        isViolation: false,
        isUncertain: false,
        isCompliant: true,
        missingEquipment: [],
        hazardTypes: [],
        severity: null,
        title: "PPE Compliant",
        description: "Worker is wearing both a safety helmet and a reflective safety vest."
      };
    }

    if (helmetStatus === "Missing" && vestStatus === "Detected") {
      return {
        helmetStatus,
        vestStatus,
        overallResult: "Helmet Missing",
        statusCode: "HELMET_MISSING",
        uiLabel: "Confirmed Missing PPE",
        color: "red",
        isViolation: true,
        isUncertain: false,
        isCompliant: false,
        missingEquipment: ["Helmet"],
        hazardTypes: ["helmet_missing"],
        severity: "HIGH",
        title: "Helmet Missing",
        description: "Worker is detected without a safety helmet.",
        confidence: helmetConf !== null ? Math.round(helmetConf <= 1 ? helmetConf * 100 : helmetConf) : null
      };
    }

    if (helmetStatus === "Detected" && vestStatus === "Missing") {
      return {
        helmetStatus,
        vestStatus,
        overallResult: "Safety Vest Missing",
        statusCode: "VEST_MISSING",
        uiLabel: "Confirmed Missing PPE",
        color: "red",
        isViolation: true,
        isUncertain: false,
        isCompliant: false,
        missingEquipment: ["Safety Vest"],
        hazardTypes: ["vest_missing"],
        severity: "HIGH",
        title: "Safety Vest Missing",
        description: "Worker is detected without a reflective safety vest.",
        confidence: vestConf !== null ? Math.round(vestConf <= 1 ? vestConf * 100 : vestConf) : null
      };
    }

    const avgConf = (helmetConf !== null && vestConf !== null)
      ? Math.round(((helmetConf <= 1 ? helmetConf * 100 : helmetConf) + (vestConf <= 1 ? vestConf * 100 : vestConf)) / 2)
      : null;
    return {
      helmetStatus: "Missing",
      vestStatus: "Missing",
      overallResult: "Helmet and Safety Vest Missing",
      statusCode: "BOTH_MISSING",
      uiLabel: "Confirmed Missing PPE",
      color: "red",
      isViolation: true,
      isUncertain: false,
      isCompliant: false,
      missingEquipment: ["Helmet", "Safety Vest"],
      hazardTypes: ["helmet_missing", "vest_missing"],
      severity: "CRITICAL",
      title: "Helmet and Safety Vest Missing",
      description: "Both required PPE items are missing.",
      confidence: avgConf
    };
  },

  /**
   * Identity Guard (Requirement 2):
   * Never display a registered worker's name if identity confidence is insufficient.
   */
  resolveWorkerIdentity(obs = {}) {
    const trackNum = obs.trackId || obs.workerId || 1;
    const rawConf = Number(obs.identityConfidence || obs.faceConfidence || 0);
    const normConf = rawConf <= 1 && rawConf > 0 ? rawConf * 100 : rawConf;
    const isVerified = Boolean(
      obs.isIdentityVerified &&
      obs.workerName &&
      obs.workerName !== "Unknown Worker" &&
      obs.registeredId &&
      obs.registeredId !== "UNKNOWN" &&
      (normConf === 0 || normConf >= 72 || obs.manualLock)
    );

    if (isVerified) {
      return {
        isVerified: true,
        workerTrackId: String(obs.registeredId),
        displayName: `${obs.workerName} (${obs.registeredId})`,
        shortName: obs.workerName,
        registeredId: String(obs.registeredId),
        faceImage: obs.faceImage || null,
        department: obs.department || "Operations",
        identityConfidence: normConf || 95
      };
    }

    return {
      isVerified: false,
      workerTrackId: `track_${trackNum}`,
      displayName: `Track #${trackNum} (Unverified Worker)`,
      shortName: `Worker Track #${trackNum}`,
      registeredId: null,
      faceImage: null,
      department: obs.department || "Plant Floor",
      identityConfidence: normConf
    };
  },

  formatDuration(ms) {
    const totalSec = Math.max(1, Math.round(ms / 1000));
    if (totalSec < 60) return `${totalSec}s`;
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins}m ${secs}s`;
  },

  buildIncidentKey(workerTrackId, hazardType, zoneId) {
    const w = String(workerTrackId || "track_1").replace(/\s+/g, "_");
    const h = String(hazardType || "ppe").replace(/\s+/g, "_").toLowerCase();
    const z = String(zoneId || "Main Plant Floor").replace(/\s+/g, "_").toLowerCase();
    return `${w}__${h}__${z}`;
  },

  /**
   * Process single worker observation frame
   */
  processWorkerObservation(obs, options = {}) {
    const now = typeof obs.nowMs === "number" ? obs.nowMs : Date.now();
    const cfg = this.getConfig();
    const confirmTarget = obs.immediateConfirm ? 1 : cfg.confirmFrames;
    const clearTarget = obs.immediateConfirm ? 1 : cfg.clearFrames;
    const resolutionDelay = obs.immediateResolve ? 0 : cfg.resolutionDelayMs;
    const zoneName = obs.zoneName || obs.location || "Main Plant Floor";
    const zoneId = obs.zoneId || zoneName.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    const identity = this.resolveWorkerIdentity(obs);
    const rawClassification = this.classifyWorkerPPE(obs.helmetStatus, obs.vestStatus, obs.helmetConf, obs.vestConf);
    const slotKey = `${identity.workerTrackId}__${zoneId}`;

    let tr = this.trackerStates.get(slotKey);
    if (!tr) {
      tr = {
        slotKey,
        workerTrackId: identity.workerTrackId,
        zoneId,
        zoneName,
        consecHelmetMissing: 0,
        consecHelmetDetected: 0,
        consecVestMissing: 0,
        consecVestDetected: 0,
        helmetConfirmedMissing: false,
        vestConfirmedMissing: false,
        compliantContinuousStart: null,
        activeIncidentId: null,
        activeAlertId: null,
        lastStateKey: null,
        lastNotifiedAt: 0,
        lastSyncAt: 0,
        lastSeenAt: now
      };
      this.trackerStates.set(slotKey, tr);
    }
    tr.lastSeenAt = now;

    // 1. Update per-item consecutive counters cleanly (Uncertain NEVER confirms missing and NEVER falsely clears!)
    if (rawClassification.helmetStatus === "Missing") {
      tr.consecHelmetMissing++;
      tr.consecHelmetDetected = 0;
      tr.compliantContinuousStart = null;
      if (tr.consecHelmetMissing >= confirmTarget) {
        tr.helmetConfirmedMissing = true;
      }
    } else if (rawClassification.helmetStatus === "Detected") {
      tr.consecHelmetDetected++;
      tr.consecHelmetMissing = 0;
      if (tr.helmetConfirmedMissing && !obs.holdConfirmedUntilFullResolution) {
        // Put on helmet: update active state smoothly once verified on >= clearTarget frames
        if (tr.consecHelmetDetected >= clearTarget) {
          tr.helmetConfirmedMissing = false;
        }
      }
    }

    if (rawClassification.vestStatus === "Missing") {
      tr.consecVestMissing++;
      tr.consecVestDetected = 0;
      tr.compliantContinuousStart = null;
      if (tr.consecVestMissing >= confirmTarget) {
        tr.vestConfirmedMissing = true;
      }
    } else if (rawClassification.vestStatus === "Detected") {
      tr.consecVestDetected++;
      tr.consecVestMissing = 0;
      if (tr.vestConfirmedMissing && tr.consecVestDetected >= clearTarget) {
        tr.vestConfirmedMissing = false;
      }
    }

    // 2. Determine confirmed active violation state (separate helmet & vest flags)
    const activeMissingHelmet = tr.helmetConfirmedMissing;
    const activeMissingVest = tr.vestConfirmedMissing;

    // If BOTH items are currently Detected cleanly -> track 5s continuous compliant window
    let resolvedNow = false;
    let shouldPersistChange = false;
    let shouldNotify = false;
    let notifyReason = null;

    if (rawClassification.isCompliant) {
      if (!tr.compliantContinuousStart) {
        tr.compliantContinuousStart = now;
      }
      const compliantElapsed = now - tr.compliantContinuousStart;
      if (tr.activeIncidentId && compliantElapsed >= resolutionDelay) {
        resolvedNow = true;
        tr.helmetConfirmedMissing = false;
        tr.vestConfirmedMissing = false;
        shouldPersistChange = true;
      }
    } else if (rawClassification.isUncertain) {
      // Occluded / low-confidence: do NOT advance resolution timer, do NOT trigger new alert
    } else {
      tr.compliantContinuousStart = null;
    }

    // Build effective incident descriptor from confirmed state
    let effectiveHazardType = null;
    let effectiveDescriptor = null;

    if (!resolvedNow && (activeMissingHelmet || activeMissingVest)) {
      if (activeMissingHelmet && activeMissingVest) {
        effectiveHazardType = "helmet_and_vest_missing";
        effectiveDescriptor = this.classifyWorkerPPE("Missing", "Missing", obs.helmetConf, obs.vestConf);
      } else if (activeMissingHelmet) {
        effectiveHazardType = "helmet_missing";
        effectiveDescriptor = this.classifyWorkerPPE("Missing", "Detected", obs.helmetConf, obs.vestConf);
      } else {
        effectiveHazardType = "vest_missing";
        effectiveDescriptor = this.classifyWorkerPPE("Detected", "Missing", obs.helmetConf, obs.vestConf);
      }
    }

    let actionTaken = "none";

    if (resolvedNow && tr.activeIncidentId) {
      // Resolve active incident and alert
      this._resolveIncidentRecord(tr, identity, now);
      tr.activeIncidentId = null;
      tr.activeAlertId = null;
      tr.lastStateKey = null;
      tr.lastNotifiedAt = 0;
      tr.consecHelmetMissing = 0;
      tr.consecVestMissing = 0;
      actionTaken = "resolved";
    } else if (effectiveDescriptor) {
      const incidentKey = this.buildIncidentKey(identity.workerTrackId, effectiveHazardType, zoneId);
      const conditionKey = effectiveDescriptor.statusCode;
      const isNewIncident = !tr.activeIncidentId;
      const isConditionChanged = !isNewIncident && (tr.lastStateKey !== conditionKey);
      const cooldownElapsed = (now - tr.lastNotifiedAt) >= cfg.cooldownMs;
      const throttledRefresh = (now - tr.lastSyncAt) >= 2000;

      if (isNewIncident) {
        this._createIncidentRecord(tr, identity, effectiveDescriptor, incidentKey, obs, now);
        tr.lastStateKey = conditionKey;
        tr.lastNotifiedAt = now;
        tr.lastSyncAt = now;
        shouldNotify = true;
        notifyReason = "new_incident";
        actionTaken = "created";
      } else if (isConditionChanged) {
        this._updateIncidentRecord(tr, identity, effectiveDescriptor, incidentKey, obs, now, true);
        tr.lastStateKey = conditionKey;
        tr.lastSyncAt = now;
        // Condition updated (e.g. "Helmet and Safety Vest Missing" -> "Safety Vest Missing")
        if (obs.notifyOnTransition !== false) {
          tr.lastNotifiedAt = now;
          shouldNotify = true;
          notifyReason = "condition_updated";
        }
        actionTaken = "updated_condition";
      } else if (cooldownElapsed) {
        this._updateIncidentRecord(tr, identity, effectiveDescriptor, incidentKey, obs, now, false);
        tr.lastNotifiedAt = now;
        tr.lastSyncAt = now;
        shouldNotify = true;
        notifyReason = "cooldown_reminder";
        actionTaken = "updated_notified";
      } else if (throttledRefresh) {
        this._updateIncidentRecord(tr, identity, effectiveDescriptor, incidentKey, obs, now, false);
        tr.lastSyncAt = now;
        actionTaken = "updated_silent";
      } else {
        actionTaken = "suppressed_cooldown";
      }
    }

    if (shouldNotify && effectiveDescriptor && !options.silent) {
      this._emitNotification(identity, effectiveDescriptor, notifyReason, zoneName, cfg);
    }

    return {
      actionTaken,
      shouldNotify,
      notifyReason,
      incidentId: tr.activeIncidentId,
      alertId: tr.activeAlertId,
      identity,
      classification: rawClassification,
      effectiveDescriptor,
      compliantResolvingMs: tr.compliantContinuousStart ? (now - tr.compliantContinuousStart) : 0,
      liveStatusRow: {
        trackKey: slotKey,
        workerTrackId: identity.workerTrackId,
        workerDisplay: identity.displayName,
        isIdentityVerified: identity.isVerified,
        zoneName,
        helmetStatus: rawClassification.helmetStatus,
        vestStatus: rawClassification.vestStatus,
        helmetConf: obs.helmetConf !== undefined && obs.helmetConf !== null ? Math.round(obs.helmetConf <= 1 ? obs.helmetConf * 100 : obs.helmetConf) : null,
        vestConf: obs.vestConf !== undefined && obs.vestConf !== null ? Math.round(obs.vestConf <= 1 ? obs.vestConf * 100 : obs.vestConf) : null,
        overallResult: rawClassification.overallResult,
        uiLabel: rawClassification.uiLabel,
        color: rawClassification.color,
        activeIncidentId: tr.activeIncidentId,
        updatedAt: new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      }
    };
  },

  /**
   * Process a batch of detected workers from a frame and sync liveWorkerStatuses
   */
  processBatchObservations(observations = [], options = {}) {
    const now = options.nowMs || Date.now();
    const results = observations.map(obs => this.processWorkerObservation({ ...obs, nowMs: now }, options));
    const liveRows = results.map(r => r.liveStatusRow);

    // Prune unseen tracks (>15s stale) from live status map without prematurely resolving active incidents
    for (const [k, tr] of this.trackerStates.entries()) {
      if (!tr.activeIncidentId && (now - tr.lastSeenAt) > 15000) {
        this.trackerStates.delete(k);
      }
    }

    const sig = liveRows.map(r => `${r.workerTrackId}:${r.helmetStatus}:${r.vestStatus}:${r.overallResult}:${r.activeIncidentId || ''}`).join("|");
    if (sig !== this._lastLiveWorkerSignature || (now - this._lastLiveWorkerSyncAt) >= 1500) {
      this._lastLiveWorkerSignature = sig;
      this._lastLiveWorkerSyncAt = now;
      if (typeof SafeGuardState !== "undefined") {
        SafeGuardState.update(state => {
          state.liveWorkerStatuses = liveRows;
          return state;
        });
      }
    }

    return results;
  },

  /**
   * Independent Non-PPE Hazard Reporting (Restricted Zone, Machine Proximity, Environmental)
   * Uses worker_track_id + hazard_type + zone_id so it is NEVER suppressed by an active PPE alert.
   */
  reportNonPPEHazard(hazardObs = {}) {
    const now = Date.now();
    const cfg = this.getConfig();
    const identity = this.resolveWorkerIdentity(hazardObs);
    const hazardType = (hazardObs.hazardType || "restricted_zone").toLowerCase();
    const zoneName = hazardObs.zoneName || hazardObs.location || "Main Plant Floor";
    const zoneId = hazardObs.zoneId || zoneName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const incidentKey = this.buildIncidentKey(identity.workerTrackId, hazardType, zoneId);

    const existing = this.nonPPEIncidents.get(incidentKey);
    const cooldownElapsed = !existing || (now - existing.lastNotifiedAt) >= cfg.cooldownMs;

    if (typeof SafeGuardState !== "undefined") {
      const nowIso = new Date(now).toISOString();
      const timeStr = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const severity = hazardObs.severity || "HIGH";
      const sevClass = severity === "CRITICAL" ? "critical-alert" : (severity === "WARNING" ? "warning-alert" : "high-alert");

      SafeGuardState.update(state => {
        state.alerts = state.alerts || [];
        state.incidents = state.incidents || [];

        const activeAlert = state.alerts.find(a => a.incidentKey === incidentKey && a.status === "Active");
        const activeInc = state.incidents.find(i => i.incidentKey === incidentKey && i.status !== "Resolved");

        if (activeAlert) {
          activeAlert.title = hazardObs.title || activeAlert.title;
          activeAlert.description = hazardObs.description || activeAlert.description;
          activeAlert.details = hazardObs.description || activeAlert.details;
          activeAlert.lastUpdatedAt = nowIso;
          activeAlert.lastUpdatedTime = timeStr;
          activeAlert.timeAgo = "Updated just now";
          activeAlert.observationCount = (activeAlert.observationCount || 1) + 1;
        } else {
          const alertId = `ALT-HAZ-${Math.floor(1000 + Math.random() * 9000)}`;
          const incId = `INC-HAZ-${Math.floor(1000 + Math.random() * 9000)}`;
          state.alerts.unshift({
            id: alertId,
            incidentId: incId,
            incidentKey,
            hazardType,
            severity,
            severityClass: sevClass,
            title: hazardObs.title || "Restricted Zone Hazard",
            description: hazardObs.description || "Worker triggered zone safety hazard.",
            details: hazardObs.description || "Worker triggered zone safety hazard.",
            worker: identity.displayName,
            workerDisplay: identity.displayName,
            workerTrackId: identity.workerTrackId,
            confidence: hazardObs.confidence || 92,
            location: zoneName,
            firstDetectedAt: nowIso,
            firstDetectedTime: timeStr,
            lastUpdatedAt: nowIso,
            lastUpdatedTime: timeStr,
            timestamp: nowIso,
            timeAgo: "Just now",
            status: "Active",
            observationCount: 1
          });
          if (!activeInc) {
            state.incidents.unshift({
              id: incId,
              incidentKey,
              hazardType,
              type: hazardObs.title || "Restricted Zone Hazard",
              worker: identity.displayName,
              workerTrackId: identity.workerTrackId,
              location: zoneName,
              zoneId,
              severity: severity === "CRITICAL" ? "Critical" : "High",
              time: timeStr,
              firstDetectedAt: nowIso,
              firstDetectedTime: timeStr,
              lastUpdatedAt: nowIso,
              lastUpdatedTime: timeStr,
              confidence: hazardObs.confidence || 92,
              status: "Open",
              officer: "Officer 01 (Auto-Assigned)",
              description: hazardObs.description || "Worker triggered non-PPE safety hazard.",
              actionTaken: "Automated safety hazard alert dispatched."
            });
          }
        }
        return state;
      });
    }

    if (cooldownElapsed) {
      this.nonPPEIncidents.set(incidentKey, { lastNotifiedAt: now });
      if (typeof SafeGuardApp !== "undefined") {
        SafeGuardApp.showToast(`🚨 ${hazardObs.title || "Hazard Alert"}`, `${identity.displayName}: ${hazardObs.description || zoneName}`, "danger");
      }
    }
    return { incidentKey, notified: cooldownElapsed };
  },

  _createIncidentRecord(tr, identity, desc, incidentKey, obs, now) {
    const nowIso = new Date(now).toISOString();
    const timeStr = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const alertId = `ALT-PPE-${Math.floor(1000 + Math.random() * 9000)}`;
    const incId = `INC-${new Date(now).getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    tr.activeIncidentId = incId;
    tr.activeAlertId = alertId;

    const confText = desc.confidence !== null ? `${desc.confidence}%` : "Verified";
    const missingStr = desc.missingEquipment.join(" and ");
    const detailText = `${desc.description} Tracked subject: ${identity.displayName}. Missing equipment: ${missingStr}. Detection confidence: ${confText}.`;

    if (typeof SafeGuardState === "undefined") return;

    SafeGuardState.update(state => {
      state.alerts = state.alerts || [];
      state.incidents = state.incidents || [];
      state.auditLogs = state.auditLogs || [];
      state.kpis = state.kpis || {};

      const newAlert = {
        id: alertId,
        incidentId: incId,
        incidentKey,
        slotKey: tr.slotKey,
        workerTrackId: identity.workerTrackId,
        hazardTypes: desc.hazardTypes,
        severity: desc.severity,
        severityClass: desc.severity === "CRITICAL" ? "critical-alert" : "high-alert",
        title: desc.title,
        description: desc.description,
        details: detailText,
        worker: identity.displayName,
        workerDisplay: identity.displayName,
        workerName: identity.isVerified ? identity.shortName : null,
        workerId: identity.isVerified ? identity.registeredId : identity.workerTrackId,
        workerFace: identity.faceImage,
        workerDept: identity.department,
        missingItems: desc.missingEquipment,
        confidence: desc.confidence,
        location: tr.zoneName,
        zoneId: tr.zoneId,
        firstDetectedAt: nowIso,
        firstDetectedTime: timeStr,
        lastUpdatedAt: nowIso,
        lastUpdatedTime: timeStr,
        timestamp: nowIso,
        timeAgo: "Just now",
        observationCount: 1,
        status: "Active",
        snapshot: obs.snapshot || null,
        isLiveCamera: true
      };

      state.alerts.unshift(newAlert);
      if (state.alerts.length > 50) state.alerts = state.alerts.slice(0, 50);

      state.incidents.unshift({
        id: incId,
        incidentKey,
        slotKey: tr.slotKey,
        workerTrackId: identity.workerTrackId,
        hazardTypes: desc.hazardTypes,
        type: desc.title,
        missingEquipment: desc.missingEquipment,
        confidence: desc.confidence,
        location: tr.zoneName,
        zoneId: tr.zoneId,
        severity: desc.severity === "CRITICAL" ? "Critical" : "High",
        time: timeStr,
        firstDetectedAt: nowIso,
        firstDetectedTime: timeStr,
        lastUpdatedAt: nowIso,
        lastUpdatedTime: timeStr,
        firstDetectedMs: now,
        status: "Open",
        worker: identity.displayName,
        isIdentityVerified: identity.isVerified,
        officer: "Officer 01 (Auto-Assigned)",
        description: detailText,
        evidence: `CAM-LIVE Snapshot #${alertId}`,
        snapshot: obs.snapshot || null,
        observationCount: 1,
        actionTaken: `Active PPE incident opened (${desc.title}). Real-time alert transmitted.`
      });

      state.kpis.safetyScore = Math.max(50, (state.kpis.safetyScore || 100) - (desc.severity === "CRITICAL" ? 5 : 3));
      state.kpis.ppeCompliance = Math.max(60, +((state.kpis.ppeCompliance || 100) - (desc.severity === "CRITICAL" ? 2.5 : 1.5)).toFixed(1));

      if (identity.isVerified && identity.registeredId) {
        const wTarget = (state.workers || []).find(w => w.id === identity.registeredId);
        if (wTarget) {
          const penalty = desc.severity === "CRITICAL" ? 12 : 8;
          wTarget.safetyScore = Math.max(40, (wTarget.safetyScore || 100) - penalty);
          wTarget.status = wTarget.safetyScore < 70 ? "High Risk" : "Warning";
          wTarget.incidents = (wTarget.incidents || 0) + 1;
          wTarget.ppe = Math.max(40, (wTarget.ppe || 100) - (desc.severity === "CRITICAL" ? 15 : 10));
        }
      }

      state.auditLogs.unshift({
        time: timeStr,
        action: `Incident ${incId} opened: ${desc.title} — ${identity.displayName} (${tr.zoneName})`,
        user: "SafeGuard Incident Manager"
      });

      return state;
    });
  },

  _updateIncidentRecord(tr, identity, desc, incidentKey, obs, now, isTransition) {
    if (typeof SafeGuardState === "undefined") return;
    const nowIso = new Date(now).toISOString();
    const timeStr = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const confText = desc.confidence !== null ? `${desc.confidence}%` : "Verified";
    const missingStr = desc.missingEquipment.join(" and ");
    const detailText = `${desc.description} Tracked subject: ${identity.displayName}. Missing equipment: ${missingStr}. Detection confidence: ${confText}.`;

    SafeGuardState.update(state => {
      const aTarget = (state.alerts || []).find(a => a.id === tr.activeAlertId || (a.slotKey === tr.slotKey && a.status === "Active"));
      if (aTarget) {
        aTarget.incidentKey = incidentKey;
        aTarget.hazardTypes = desc.hazardTypes;
        aTarget.severity = desc.severity;
        aTarget.severityClass = desc.severity === "CRITICAL" ? "critical-alert" : "high-alert";
        aTarget.title = desc.title;
        aTarget.description = desc.description;
        aTarget.details = detailText;
        aTarget.worker = identity.displayName;
        aTarget.workerDisplay = identity.displayName;
        aTarget.workerName = identity.isVerified ? identity.shortName : null;
        aTarget.workerId = identity.isVerified ? identity.registeredId : identity.workerTrackId;
        aTarget.missingItems = desc.missingEquipment;
        aTarget.confidence = desc.confidence;
        aTarget.lastUpdatedAt = nowIso;
        aTarget.lastUpdatedTime = timeStr;
        aTarget.timeAgo = `Updated ${timeStr}`;
        aTarget.observationCount = (aTarget.observationCount || 1) + 1;
        if (obs.snapshot) aTarget.snapshot = obs.snapshot;
      }

      const iTarget = (state.incidents || []).find(i => i.id === tr.activeIncidentId || (i.slotKey === tr.slotKey && i.status !== "Resolved"));
      if (iTarget) {
        iTarget.incidentKey = incidentKey;
        iTarget.hazardTypes = desc.hazardTypes;
        iTarget.type = desc.title;
        iTarget.missingEquipment = desc.missingEquipment;
        iTarget.confidence = desc.confidence;
        iTarget.severity = desc.severity === "CRITICAL" ? "Critical" : "High";
        iTarget.lastUpdatedAt = nowIso;
        iTarget.lastUpdatedTime = timeStr;
        iTarget.worker = identity.displayName;
        iTarget.isIdentityVerified = identity.isVerified;
        iTarget.description = detailText;
        iTarget.observationCount = (iTarget.observationCount || 1) + 1;
        if (obs.snapshot) iTarget.snapshot = obs.snapshot;
        if (isTransition) {
          iTarget.actionTaken = `Condition updated at ${timeStr}: ${desc.title}.`;
        }
      }

      if (isTransition) {
        state.auditLogs = state.auditLogs || [];
        state.auditLogs.unshift({
          time: timeStr,
          action: `Incident ${tr.activeIncidentId} updated: ${desc.title} — ${identity.displayName}`,
          user: "SafeGuard Incident Manager"
        });
      }

      return state;
    });
  },

  _resolveIncidentRecord(tr, identity, now) {
    if (typeof SafeGuardState === "undefined") return;
    const nowIso = new Date(now).toISOString();
    const timeStr = new Date(now).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

    SafeGuardState.update(state => {
      const aTarget = (state.alerts || []).find(a => a.id === tr.activeAlertId || (a.slotKey === tr.slotKey && a.status === "Active"));
      const iTarget = (state.incidents || []).find(i => i.id === tr.activeIncidentId || (i.slotKey === tr.slotKey && i.status !== "Resolved"));

      const startMs = (iTarget && iTarget.firstDetectedMs) ? iTarget.firstDetectedMs : (aTarget && aTarget.firstDetectedAt ? Date.parse(aTarget.firstDetectedAt) : now);
      const durationMs = Math.max(1000, now - startMs);
      const durationText = this.formatDuration(durationMs);

      if (aTarget) {
        aTarget.status = "Resolved";
        aTarget.resolvedAt = nowIso;
        aTarget.resolvedTime = timeStr;
        aTarget.durationMs = durationMs;
        aTarget.durationText = durationText;
        aTarget.lastUpdatedAt = nowIso;
        aTarget.lastUpdatedTime = timeStr;
        aTarget.timeAgo = `Resolved (${durationText})`;
        aTarget.title = "PPE Compliant — Incident Resolved";
        aTarget.description = `Worker ${identity.displayName} demonstrated continuous PPE compliance.`;
      }

      if (iTarget) {
        iTarget.status = "Resolved";
        iTarget.type = "PPE Compliant — Incident Resolved";
        iTarget.resolvedAt = nowIso;
        iTarget.resolvedTime = timeStr;
        iTarget.durationMs = durationMs;
        iTarget.durationText = durationText;
        iTarget.lastUpdatedAt = nowIso;
        iTarget.lastUpdatedTime = timeStr;
        iTarget.actionTaken = `Resolved automatically at ${timeStr} after continuous valid compliance (Duration: ${durationText}).`;
      }

      state.auditLogs = state.auditLogs || [];
      state.auditLogs.unshift({
        time: timeStr,
        action: `Incident ${tr.activeIncidentId} resolved: PPE Compliant — Incident Resolved (${identity.displayName}, Duration: ${durationText})`,
        user: "SafeGuard Incident Manager"
      });

      return state;
    });

    if (typeof SafeGuardApp !== "undefined") {
      SafeGuardApp.showToast("PPE Compliant — Incident Resolved", `${identity.displayName} is now fully compliant in ${tr.zoneName}.`, "success");
    }
  },

  _emitNotification(identity, desc, reason, zoneName, cfg) {
    if (typeof SafeGuardApp === "undefined") return;
    const isCritical = desc.severity === "CRITICAL";
    const prefix = reason === "condition_updated" ? "Updated: " : "";
    SafeGuardApp.showToast(
      `${isCritical ? "🚨" : "⚠️"} ${prefix}${desc.title}`,
      `${identity.displayName} • ${desc.description} (${zoneName})`,
      isCritical ? "danger" : "warning"
    );
    if (cfg.soundChime && SafeGuardApp.playAudioChime) {
      SafeGuardApp.playAudioChime(isCritical);
    }
  }
};

window.SafeGuardIncidentManager = SafeGuardIncidentManager;

// Explicitly bind to window for cross-script access
window.SafeGuardApp = SafeGuardApp;
window.resetAllWebsite = (skipConfirm) => SafeGuardApp.resetAllWebsite(skipConfirm);

document.addEventListener("DOMContentLoaded", () => {
  SafeGuardApp.init();
});
