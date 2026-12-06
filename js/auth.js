/**
 * SafeGuard-AI — Enterprise Authentication Module
 * 
 * Supports:
 * - Real Supabase Auth (Sign Up, Sign In, Password Reset, JWT Sessions) via @supabase/supabase-js
 * - Developer Sandbox Mode (Zero-config local session simulation for preview/evaluation)
 * - Route Guards (protecting private dashboard pages, redirecting unauthenticated users)
 * - Topbar user profile sync & logout handling
 */
(function () {
  'use strict';

  const cfg = window.SAFEGUARD_AUTH_CONFIG || {
    SUPABASE_URL: '',
    SUPABASE_ANON_KEY: '',
    LOGIN_URL: 'login.html',
    SIGNUP_URL: 'signup.html',
    DASHBOARD_URL: 'dashboard.html',
    MIN_PASSWORD_LENGTH: 8
  };

  const SANDBOX_KEY = 'safeguard_sandbox_user';
  let supabaseClient = null;

  // Determine if valid Supabase credentials exist
  const isSupabaseConfigured = Boolean(
    cfg.SUPABASE_URL && 
    cfg.SUPABASE_ANON_KEY && 
    cfg.SUPABASE_URL.startsWith('https://') &&
    !cfg.SUPABASE_URL.includes('your-project')
  );

  // Initialize Supabase if credentials present
  if (isSupabaseConfigured && window.supabase && typeof window.supabase.createClient === 'function') {
    try {
      supabaseClient = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
      console.log('[SafeGuard-AI Auth] Supabase Client Initialized.');
    } catch (err) {
      console.warn('[SafeGuard-AI Auth] Failed to initialize Supabase client:', err);
    }
  }

  // --- Password Strength Validator ---
  function validatePassword(password) {
    if (!password || password.length < (cfg.MIN_PASSWORD_LENGTH || 8)) {
      return { valid: false, message: `Password must be at least ${cfg.MIN_PASSWORD_LENGTH || 8} characters.` };
    }
    if (cfg.REQUIRE_UPPERCASE && !/[A-Z]/.test(password)) {
      return { valid: false, message: 'Password must include at least one uppercase letter.' };
    }
    if (cfg.REQUIRE_NUMBER && !/[0-9]/.test(password)) {
      return { valid: false, message: 'Password must include at least one number.' };
    }
    return { valid: true };
  }

  // --- Sandbox Storage Helpers ---
  function getSandboxUser() {
    try {
      const raw = sessionStorage.getItem(SANDBOX_KEY) || localStorage.getItem(SANDBOX_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function setSandboxUser(user, persist = true) {
    const data = JSON.stringify(user);
    if (persist) {
      localStorage.setItem(SANDBOX_KEY, data);
    }
    sessionStorage.setItem(SANDBOX_KEY, data);
  }

  function clearSandboxUser() {
    sessionStorage.removeItem(SANDBOX_KEY);
    localStorage.removeItem(SANDBOX_KEY);
  }

  // --- Public Auth Interface ---
  const SafeGuardAuth = {
    isConfigured: function () {
      return isSupabaseConfigured && Boolean(supabaseClient);
    },

    /**
     * Register a new user
     */
    signUp: async function ({ fullName, email, password, marketingConsent = false }) {
      const emailTrim = (email || '').trim().toLowerCase();
      if (!emailTrim || !emailTrim.includes('@')) {
        throw new Error('Please provide a valid corporate or operational email address.');
      }
      const passVal = validatePassword(password);
      if (!passVal.valid) {
        throw new Error(passVal.message);
      }

      if (this.isConfigured()) {
        const { data, error } = await supabaseClient.auth.signUp({
          email: emailTrim,
          password: password,
          options: {
            data: {
              full_name: fullName,
              marketing_consent: marketingConsent
            }
          }
        });
        if (error) throw error;
        return { user: data.user, session: data.session, provider: 'supabase' };
      } else {
        // Sandbox registration
        const mockUser = {
          id: 'sandbox-usr-' + Math.random().toString(36).substring(2, 9),
          email: emailTrim,
          user_metadata: {
            full_name: fullName || 'EHS Safety Manager',
            marketing_consent: marketingConsent
          },
          created_at: new Date().toISOString()
        };
        setSandboxUser(mockUser, true);
        return { user: mockUser, session: { access_token: 'sandbox-token-jwt' }, provider: 'sandbox' };
      }
    },

    /**
     * Sign in an existing user
     */
    signIn: async function ({ email, password, remember = true }) {
      const emailTrim = (email || '').trim().toLowerCase();
      if (!emailTrim || !password) {
        throw new Error('Email and password are required.');
      }

      if (this.isConfigured()) {
        const { data, error } = await supabaseClient.auth.signInWithPassword({
          email: emailTrim,
          password: password
        });
        if (error) throw error;
        return { user: data.user, session: data.session, provider: 'supabase' };
      } else {
        // Sandbox login
        const existing = getSandboxUser();
        const mockUser = {
          id: existing?.id || 'sandbox-usr-' + Math.random().toString(36).substring(2, 9),
          email: emailTrim,
          user_metadata: {
            full_name: existing?.user_metadata?.full_name || 'EHS Safety Manager',
            role: 'Safety Lead'
          },
          last_sign_in_at: new Date().toISOString()
        };
        setSandboxUser(mockUser, remember);
        return { user: mockUser, session: { access_token: 'sandbox-token-jwt' }, provider: 'sandbox' };
      }
    },

    /**
     * Log out current user
     */
    signOut: async function () {
      if (this.isConfigured()) {
        await supabaseClient.auth.signOut();
      }
      clearSandboxUser();
      window.location.href = cfg.LOGIN_URL;
    },

    /**
     * Request password reset link
     */
    resetPassword: async function (email) {
      const emailTrim = (email || '').trim().toLowerCase();
      if (!emailTrim || !emailTrim.includes('@')) {
        throw new Error('Please enter a valid email address.');
      }

      if (this.isConfigured()) {
        const redirectUrl = window.location.origin + window.location.pathname.replace(/[^/]*$/, '') + 'login.html';
        const { error } = await supabaseClient.auth.resetPasswordForEmail(emailTrim, {
          redirectTo: redirectUrl
        });
        if (error) throw error;
      }
      // Security best practice: Always return generic success to prevent email enumeration
      return { success: true };
    },

    /**
     * Get current user
     */
    getUser: async function () {
      if (this.isConfigured()) {
        const { data } = await supabaseClient.auth.getUser();
        return data?.user || null;
      } else {
        return getSandboxUser();
      }
    },

    /**
     * Get current session
     */
    getSession: async function () {
      if (this.isConfigured()) {
        const { data } = await supabaseClient.auth.getSession();
        return data?.session || null;
      } else {
        const user = getSandboxUser();
        return user ? { access_token: 'sandbox-token-jwt', user } : null;
      }
    },

    /**
     * Route guard: Protect private pages
     */
    requireAuth: async function (options = {}) {
      const redirectTo = options.redirectTo || cfg.LOGIN_URL;
      const user = await this.getUser();
      if (!user) {
        const page = window.location.pathname.split('/').pop() || 'dashboard.html';
        const returnUrl = encodeURIComponent(page + window.location.search);
        window.location.href = `${redirectTo}?redirect=${returnUrl}`;
        return false;
      }
      this.syncUserBadge(user);
      return true;
    },

    /**
     * Redirect if already logged in (used on login / signup pages)
     */
    redirectIfAuthenticated: async function (options = {}) {
      const redirectTo = options.redirectTo || cfg.DASHBOARD_URL;
      const user = await this.getUser();
      if (user) {
        window.location.href = redirectTo;
      }
    },

    /**
     * Sync user badge in topbar and add sign-out action
     */
    syncUserBadge: function (user) {
      if (!user) return;
      const fullName = user.user_metadata?.full_name || user.email.split('@')[0] || 'Safety Officer';
      const initials = fullName
        .split(' ')
        .map(n => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase();

      // Find topbar user profile badge
      const badges = document.querySelectorAll('.user-profile-badge');
      badges.forEach(badge => {
        const avatar = badge.querySelector('.user-avatar');
        if (avatar) avatar.textContent = initials;
        const nameEl = badge.querySelector('div > div:first-child');
        if (nameEl) nameEl.textContent = fullName;
        const subEl = badge.querySelector('div > div:last-child');
        if (subEl) subEl.textContent = user.email;
      });

      // Inject Logout button if not already present in topbar-right
      const topbarRight = document.querySelector('.topbar-right');
      if (topbarRight && !document.getElementById('auth-logout-btn')) {
        const logoutBtn = document.createElement('button');
        logoutBtn.id = 'auth-logout-btn';
        logoutBtn.className = 'btn btn-sm btn-outline';
        logoutBtn.style.cssText = 'color:#ff6b6b; border-color:rgba(255,107,107,0.3); font-size:0.8rem; margin-left:8px;';
        logoutBtn.innerHTML = '🚪 Sign Out';
        logoutBtn.title = 'Sign Out of SafeGuard-AI';
        logoutBtn.addEventListener('click', () => {
          if (confirm('Sign out of SafeGuard-AI?')) {
            SafeGuardAuth.signOut();
          }
        });
        topbarRight.appendChild(logoutBtn);
      }
    }
  };

  window.SafeGuardAuth = SafeGuardAuth;
})();
