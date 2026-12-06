/**
 * SafeGuard-AI — Enterprise Cookie & Storage Consent Manager
 * Aligned with DPDP Act 2023, GDPR, and ePrivacy standards.
 * Supports persistent consent, granular category customization, and programmatic access.
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'safeguard_cookie_consent';
  const CONSENT_VERSION = 1;

  const defaultConsent = {
    version: CONSENT_VERSION,
    timestamp: null,
    essential: true,      // Strictly necessary (Auth, CSRF, Session, Security)
    preferences: false,   // UI themes, layout defaults
    analytics: false      // Usage metrics, performance tracking
  };

  function getSavedConsent() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === CONSENT_VERSION) {
        return parsed;
      }
    } catch (e) {
      console.warn('[SafeGuard-AI] Consent storage access error:', e);
    }
    return null;
  }

  function saveConsent(consent) {
    consent.version = CONSENT_VERSION;
    consent.timestamp = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(consent));
      window.dispatchEvent(new CustomEvent('safeguard:consent-updated', { detail: consent }));
    } catch (e) {
      console.warn('[SafeGuard-AI] Failed to write consent:', e);
    }
  }

  function injectStyles() {
    if (document.getElementById('safeguard-consent-styles')) return;
    const style = document.createElement('style');
    style.id = 'safeguard-consent-styles';
    style.textContent = `
      .sg-consent-banner {
        position: fixed;
        bottom: 24px;
        left: 24px;
        right: 24px;
        max-width: 980px;
        margin: 0 auto;
        background: #101713;
        border: 1px solid rgba(183, 227, 106, 0.25);
        box-shadow: 0 16px 40px rgba(0, 0, 0, 0.65), 0 0 20px rgba(22, 163, 106, 0.15);
        border-radius: 12px;
        padding: 20px 24px;
        z-index: 999999;
        display: flex;
        flex-direction: column;
        gap: 16px;
        color: #F6F8F2;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
        animation: sgSlideUp 0.35s cubic-bezier(0.16, 1, 0.3, 1);
      }
      @media (min-width: 860px) {
        .sg-consent-banner {
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
          padding: 18px 24px;
        }
      }
      @keyframes sgSlideUp {
        from { transform: translateY(100%); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }
      .sg-consent-content {
        flex: 1;
        font-size: 0.9rem;
        line-height: 1.55;
        color: rgba(246, 248, 242, 0.88);
      }
      .sg-consent-content strong {
        color: #FFFFFF;
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .sg-consent-content a {
        color: #B7E36A;
        text-decoration: underline;
        text-underline-offset: 3px;
        font-weight: 500;
      }
      .sg-consent-content a:hover {
        color: #FFFFFF;
      }
      .sg-consent-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        align-items: center;
      }
      .sg-btn {
        font-family: inherit;
        font-size: 0.85rem;
        font-weight: 600;
        padding: 9px 16px;
        border-radius: 6px;
        cursor: pointer;
        transition: all 0.2s ease;
        border: none;
        outline: none;
      }
      .sg-btn:focus-visible {
        outline: 2px solid #B7E36A;
        outline-offset: 2px;
      }
      .sg-btn-primary {
        background: #16A36A;
        color: #FFFFFF;
      }
      .sg-btn-primary:hover {
        background: #128255;
      }
      .sg-btn-secondary {
        background: rgba(255, 255, 255, 0.08);
        color: #F6F8F2;
        border: 1px solid rgba(255, 255, 255, 0.18);
      }
      .sg-btn-secondary:hover {
        background: rgba(255, 255, 255, 0.15);
        border-color: rgba(255, 255, 255, 0.3);
      }
      .sg-btn-text {
        background: transparent;
        color: #B7E36A;
        padding: 8px 12px;
        text-decoration: underline;
        text-underline-offset: 3px;
      }
      .sg-btn-text:hover {
        color: #FFFFFF;
      }

      /* Modal Backdrop & Dialog */
      .sg-modal-backdrop {
        position: fixed;
        inset: 0;
        background: rgba(16, 23, 19, 0.85);
        backdrop-filter: blur(4px);
        z-index: 1000000;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        animation: sgFadeIn 0.2s ease;
      }
      @keyframes sgFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      .sg-modal-box {
        background: #12372A;
        border: 1px solid rgba(183, 227, 106, 0.3);
        border-radius: 14px;
        max-width: 620px;
        width: 100%;
        max-height: 90vh;
        overflow-y: auto;
        color: #F6F8F2;
        padding: 28px;
        box-shadow: 0 24px 50px rgba(0, 0, 0, 0.8);
      }
      .sg-modal-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 16px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        padding-bottom: 14px;
      }
      .sg-modal-header h3 {
        margin: 0;
        font-size: 1.25rem;
        font-weight: 700;
        color: #FFFFFF;
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .sg-modal-close {
        background: transparent;
        border: none;
        color: rgba(246, 248, 242, 0.6);
        font-size: 1.5rem;
        cursor: pointer;
        padding: 4px;
        line-height: 1;
      }
      .sg-modal-close:hover {
        color: #FFFFFF;
      }
      .sg-category-row {
        background: rgba(16, 23, 19, 0.6);
        border: 1px solid rgba(255, 255, 255, 0.08);
        border-radius: 8px;
        padding: 16px;
        margin-bottom: 14px;
      }
      .sg-category-title-bar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }
      .sg-category-name {
        font-weight: 600;
        font-size: 0.95rem;
        color: #FFFFFF;
      }
      .sg-badge-locked {
        font-size: 0.72rem;
        font-weight: 700;
        text-transform: uppercase;
        background: rgba(22, 163, 106, 0.2);
        color: #B7E36A;
        border: 1px solid rgba(183, 227, 106, 0.3);
        padding: 2px 8px;
        border-radius: 4px;
      }
      .sg-category-desc {
        font-size: 0.83rem;
        line-height: 1.5;
        color: rgba(246, 248, 242, 0.75);
        margin: 0;
      }
      /* Switch Toggle */
      .sg-switch {
        position: relative;
        display: inline-block;
        width: 44px;
        height: 24px;
      }
      .sg-switch input {
        opacity: 0;
        width: 0;
        height: 0;
      }
      .sg-slider {
        position: absolute;
        cursor: pointer;
        inset: 0;
        background-color: rgba(255, 255, 255, 0.2);
        transition: 0.25s;
        border-radius: 24px;
      }
      .sg-slider:before {
        position: absolute;
        content: "";
        height: 18px;
        width: 18px;
        left: 3px;
        bottom: 3px;
        background-color: white;
        transition: 0.25s;
        border-radius: 50%;
      }
      input:checked + .sg-slider {
        background-color: #16A36A;
      }
      input:checked + .sg-slider:before {
        transform: translateX(20px);
      }
      .sg-modal-footer {
        display: flex;
        justify-content: flex-end;
        gap: 12px;
        margin-top: 20px;
        border-top: 1px solid rgba(255, 255, 255, 0.1);
        padding-top: 16px;
      }
    `;
    document.head.appendChild(style);
  }

  function renderBanner() {
    if (document.getElementById('sg-consent-banner')) return;
    const banner = document.createElement('aside');
    banner.id = 'sg-consent-banner';
    banner.className = 'sg-consent-banner';
    banner.setAttribute('role', 'region');
    banner.setAttribute('aria-label', 'Cookie and Storage Consent');

    banner.innerHTML = `
      <div class="sg-consent-content">
        <strong>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke="#B7E36A"/>
          </svg>
          Privacy &amp; Data Governance
        </strong>
        SafeGuard-AI uses essential browser storage to secure authentication sessions and manage jobsite safety preferences. Optional analytics are disabled by default. Read our <a href="cookie-policy.html">Cookie Policy</a> and <a href="privacy-policy.html">Privacy Policy</a> to learn how your data is protected under the DPDP Act 2023.
      </div>
      <div class="sg-consent-actions">
        <button type="button" class="sg-btn sg-btn-primary" id="sg-btn-accept-all">Accept All</button>
        <button type="button" class="sg-btn sg-btn-secondary" id="sg-btn-reject-optional">Reject Non-Essential</button>
        <button type="button" class="sg-btn sg-btn-text" id="sg-btn-customize">Customize</button>
      </div>
    `;

    document.body.appendChild(banner);

    document.getElementById('sg-btn-accept-all').addEventListener('click', function () {
      saveConsent({ essential: true, preferences: true, analytics: true });
      closeBanner();
    });

    document.getElementById('sg-btn-reject-optional').addEventListener('click', function () {
      saveConsent({ essential: true, preferences: false, analytics: false });
      closeBanner();
    });

    document.getElementById('sg-btn-customize').addEventListener('click', function () {
      openPreferencesModal();
    });
  }

  function closeBanner() {
    const banner = document.getElementById('sg-consent-banner');
    if (banner) banner.remove();
  }

  function openPreferencesModal() {
    const existing = document.getElementById('sg-preferences-modal');
    if (existing) existing.remove();

    const current = getSavedConsent() || defaultConsent;

    const modal = document.createElement('div');
    modal.id = 'sg-preferences-modal';
    modal.className = 'sg-modal-backdrop';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'sg-modal-title');

    modal.innerHTML = `
      <div class="sg-modal-box">
        <div class="sg-modal-header">
          <h3 id="sg-modal-title">Cookie &amp; Storage Preferences</h3>
          <button type="button" class="sg-modal-close" id="sg-modal-close-btn" aria-label="Close dialog">&times;</button>
        </div>
        <p style="font-size:0.85rem; color:rgba(246,248,242,0.8); line-height:1.5; margin-bottom:16px;">
          Choose which storage categories you allow on this device. You can update these settings at any time using the <em>Cookie Preferences</em> link in the footer.
        </p>

        <!-- Category 1: Essential -->
        <div class="sg-category-row">
          <div class="sg-category-title-bar">
            <span class="sg-category-name">1. Strictly Necessary (Always Active)</span>
            <span class="sg-badge-locked">Required</span>
          </div>
          <p class="sg-category-desc">
            Essential for identity verification, session security, CSRF protection, and recording your privacy preferences. The platform cannot function without this storage.
          </p>
        </div>

        <!-- Category 2: Preferences -->
        <div class="sg-category-row">
          <div class="sg-category-title-bar">
            <label class="sg-category-name" for="sg-toggle-pref">2. Functional &amp; Site Preferences</label>
            <label class="sg-switch">
              <input type="checkbox" id="sg-toggle-pref" ${current.preferences ? 'checked' : ''}>
              <span class="sg-slider"></span>
            </label>
          </div>
          <p class="sg-category-desc">
            Stores your preferred visual theme (dark/light), zone filtering parameters, and audio alert volume across sessions.
          </p>
        </div>

        <!-- Category 3: Analytics -->
        <div class="sg-category-row">
          <div class="sg-category-title-bar">
            <label class="sg-category-name" for="sg-toggle-analytics">3. System Performance &amp; Telemetry Analytics</label>
            <label class="sg-switch">
              <input type="checkbox" id="sg-toggle-analytics" ${current.analytics ? 'checked' : ''}>
              <span class="sg-slider"></span>
            </label>
          </div>
          <p class="sg-category-desc">
            Allows aggregated, non-personally identifiable metrics on model latency, detection frame rates, and client error counts to help engineers optimize edge inference performance.
          </p>
        </div>

        <div class="sg-modal-footer">
          <button type="button" class="sg-btn sg-btn-secondary" id="sg-modal-reject-all">Reject All Optional</button>
          <button type="button" class="sg-btn sg-btn-primary" id="sg-modal-save">Save My Choices</button>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    const closeBtn = document.getElementById('sg-modal-close-btn');
    closeBtn.addEventListener('click', function () {
      modal.remove();
    });

    modal.addEventListener('click', function (e) {
      if (e.target === modal) modal.remove();
    });

    document.addEventListener('keydown', function escHandler(e) {
      if (e.key === 'Escape' && document.getElementById('sg-preferences-modal')) {
        modal.remove();
        document.removeEventListener('keydown', escHandler);
      }
    });

    document.getElementById('sg-modal-reject-all').addEventListener('click', function () {
      saveConsent({ essential: true, preferences: false, analytics: false });
      modal.remove();
      closeBanner();
    });

    document.getElementById('sg-modal-save').addEventListener('click', function () {
      const prefChecked = document.getElementById('sg-toggle-pref').checked;
      const analyticsChecked = document.getElementById('sg-toggle-analytics').checked;
      saveConsent({ essential: true, preferences: prefChecked, analytics: analyticsChecked });
      modal.remove();
      closeBanner();
    });
  }

  // Public API
  window.SafeGuardConsent = {
    openPreferences: function () {
      injectStyles();
      openPreferencesModal();
    },
    getConsent: function () {
      return getSavedConsent();
    },
    hasConsentFor: function (category) {
      const c = getSavedConsent();
      if (!c) return category === 'essential';
      return !!c[category];
    }
  };

  // Initialize on DOM load
  function init() {
    injectStyles();
    const consent = getSavedConsent();
    if (!consent) {
      // Delay slightly for smooth page load
      setTimeout(renderBanner, 700);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
