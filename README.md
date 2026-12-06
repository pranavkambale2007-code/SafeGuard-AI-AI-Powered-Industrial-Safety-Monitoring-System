# SafeGuard-AI — Industrial Computer-Vision Safety Monitoring System

**Live Production URL:** [https://pranavkambale2007-code.github.io/SafeGuard-AI/](https://pranavkambale2007-code.github.io/SafeGuard-AI/)  
**Primary Mission:** *Every Worker Deserves to Go Home Safe.*  
**Standard Alignments:** OSHA 1926 &bull; ANSI Z89.1 &bull; ISO 45001 &bull; India DPDP Act 2023

---

## 1. Project Overview

SafeGuard-AI is an artificial intelligence-assisted industrial safety monitoring platform engineered for heavy construction sites and industrial manufacturing environments. By analyzing optical camera feeds (RTSP/WebRTC) via deep learning neural networks (YOLOv8), SafeGuard-AI automatically verifies personal protective equipment (PPE) compliance, tracks worker proximity to heavy machinery (tower cranes, excavators), and alerts safety officers before near-misses become injuries.

### Key Implemented Capabilities
- **Photorealistic 3D Construction Digital Twin:** Native Three.js simulation in daylight lighting featuring tower cranes, hydraulic cranes, excavators, multistorey concrete buildings under construction, and safety-tagged workers.
- **Automated PPE Compliance Detection:** Real-time recognition of ANSI Type I/II safety helmets (hard hats) and Class 2/3 high-visibility reflective vests.
- **Worker Registry & Facial Identification:** Multi-angle worker face tracking using 128-dimensional mathematical vector embeddings.
- **Temporal Verification & Alert Suppression:** 3.0-second confirmation delay before logging violations and 10,000ms worker-specific cooldown suppression to prevent alert fatigue.
- **Complete Technical SEO & AI Search Visibility:** Canonical tags, Open Graph, Twitter Cards, JSON-LD (`Organization`, `WebSite`, `SoftwareApplication`, `FAQPage`), XML sitemap, and robots.txt.
- **Legal Compliance Suite:** Privacy Policy (`privacy-policy.html`), Terms and Conditions (`terms.html`), and Cookie Policy (`cookie-policy.html`) aligned with India's Digital Personal Data Protection (DPDP) Act 2023.
- **Persistent Cookie Consent Manager:** Granular preference manager (`js/cookie-consent.js`) with Accept All, Reject Non-Essential, and custom modal.

---

## 2. Authentication Architecture (Supabase Auth + Sandbox Fallback)

SafeGuard-AI uses a client-side architecture compatible with static GitHub Pages hosting, integrating **Supabase Auth** (`@supabase/supabase-js` via CDN) for cloud authentication and a zero-dependency **Developer Sandbox Mode** for evaluation without external network credentials.

### How It Works
1. **Cloud Authentication Mode (When Credentials Configured):**
   - End-to-end SSL communication with Supabase Auth API (`https://<project-ref>.supabase.co/auth/v1`).
   - Secure salted password hashing and JWT session handling managed by Supabase.
   - User profile metadata (`full_name`, `marketing_consent`, `role`) stored securely.
   - Email verification and password recovery via encrypted redirect tokens.
2. **Developer Sandbox Mode (Zero-Config Fallback):**
   - Automatically activates when `SUPABASE_URL` or `SUPABASE_ANON_KEY` are not provided.
   - Allows evaluators, testers, and developers to register, sign in, persist sessions, test route guards, and log out locally using `sessionStorage` and `localStorage`.
   - Never fails silently or throws unhandled promise errors.

### Supabase Production Setup Instructions
To link your production Supabase project:
1. Create a free project at [supabase.com](https://supabase.com).
2. Navigate to **Project Settings &rarr; API**.
3. Copy **Project URL** and **anon (public)** key.
4. Update `js/auth-config.js` or set them in the browser via `localStorage.setItem('safeguard_supabase_url', 'YOUR_URL')` and `localStorage.setItem('safeguard_supabase_anon_key', 'YOUR_KEY')`.
5. Under **Authentication &rarr; URL Configuration**, add your production redirect URL:
   - Site URL: `https://pranavkambale2007-code.github.io/SafeGuard-AI/`
   - Additional Redirect URLs: `https://pranavkambale2007-code.github.io/SafeGuard-AI/login.html`

```javascript
// js/auth-config.js
window.SAFEGUARD_AUTH_CONFIG = {
  SUPABASE_URL: 'https://xyzcompany.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...',
  LOGIN_URL: 'login.html',
  SIGNUP_URL: 'signup.html',
  DASHBOARD_URL: 'dashboard.html'
};
```

---

## 3. Legal & Privacy Governance (DPDP Act 2023 Alignment)

SafeGuard-AI is designed around **Data Minimization by Design**:
- **Zero Raw Video Storage:** Optical camera streams showing 100% compliant safety behavior are analyzed in volatile memory and purged immediately.
- **Biometric Governance:** Worker face enrollment generates irreversible 128-dimensional mathematical vector embeddings; raw facial photographs are not exposed or archived in public databases.
- **Critical Safety Disclaimer:** SafeGuard-AI is explicitly designated as an **assistive decision-support tool**. It does **not** replace licensed safety inspectors, physical machine guards, or mandatory employer EHS obligations.

---

## 4. Repository Structure

```text
├── index.html                   # Upgraded landing page with 3D animation, SEO, Knowledge, and FAQ
├── about.html                   # Mission, engineering architecture, and operational boundaries
├── contact.html                 # Contact and EHS pilot request form
├── login.html                   # Enterprise Sign In portal
├── signup.html                  # Facility Registration portal
├── privacy-policy.html          # DPDP Act 2023 aligned privacy policy
├── terms.html                   # Terms of Service with critical safety disclaimers
├── cookie-policy.html           # Cookie and local storage transparency documentation
├── 404.html                     # Branded GitHub Pages 404 error page
├── robots.txt                   # Search crawler directives
├── sitemap.xml                  # Canonical XML sitemap
├── dashboard.html               # Control center dashboard (Protected Route)
├── monitoring.html              # Real-time computer vision camera feed (Protected Route)
├── workers.html                 # Worker registry and face recognition (Protected Route)
├── incidents.html               # Incident ledger and violation audit logs (Protected Route)
├── analytics.html               # EHS statistical compliance reports (Protected Route)
├── alerts.html                  # Active incident alerts (Protected Route)
├── settings.html                # Platform configuration and thresholds (Protected Route)
├── css/
│   ├── style.css                # Global enterprise design system styles
│   └── landing-3d.css           # 3D Three.js viewport, daylight lighting, and HUD styling
├── js/
│   ├── auth-config.js           # Supabase and route configuration
│   ├── auth.js                  # Authentication core, route guards, and sandbox mode
│   ├── cookie-consent.js        # Persistent GDPR/DPDP cookie banner and preferences modal
│   ├── landing-3d.js            # Three.js 3D construction site scene and camera loop
│   ├── live-camera-detector.js  # Client-side computer vision inferencing
│   ├── multi-worker-detector.js # Spatial tracking across multiple workers
│   └── app.js                   # Primary reactive application controller
└── backend/                     # Python FastAPI backend & test suite
    ├── app.py                   # FastAPI application
    ├── detector.py              # YOLOv8 detection runtime with cooldown logic
    └── test_*.py                # 34 passing unit tests
```

---

## 5. Verification & Testing

### Running the Backend Unit Tests
Execute the Python test suite:
```powershell
python -m unittest discover -s "backend" -p "test_*.py"
```
*Result: 34/34 tests pass in ~1.3s.*

### Running JavaScript Syntax Checks
Verify all client-side scripts:
```powershell
node -c js/*.js
```

### Testing Authentication End-to-End
1. Open `login.html` or `signup.html`.
2. Register a new user with valid email and password (minimum 8 characters, 1 uppercase, 1 number).
3. The platform validates input, registers the session, and redirects to `dashboard.html`.
4. The topbar user profile badge dynamically reflects your authenticated user identity.
5. Clicking `🚪 Sign Out` clears the session and returns you to `login.html`.
