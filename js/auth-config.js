/**
 * SafeGuard-AI — Authentication Configuration
 * 
 * Configure your Supabase project credentials below.
 * To get credentials:
 * 1. Create a free project at https://supabase.com
 * 2. Go to Project Settings -> API
 * 3. Copy "Project URL" into SUPABASE_URL
 * 4. Copy "anon public" key into SUPABASE_ANON_KEY
 * 
 * NOTE: If SUPABASE_URL and SUPABASE_ANON_KEY are empty or left as placeholders,
 * SafeGuard-AI operates automatically in "Developer Sandbox Mode", allowing
 * full UI testing and demo sessions without external network dependencies.
 */
window.SAFEGUARD_AUTH_CONFIG = {
  // Supabase Project Credentials
  SUPABASE_URL: window.SAFEGUARD_ENV?.SUPABASE_URL || localStorage.getItem('safeguard_supabase_url') || '',
  SUPABASE_ANON_KEY: window.SAFEGUARD_ENV?.SUPABASE_ANON_KEY || localStorage.getItem('safeguard_supabase_anon_key') || '',
  
  // Application Routes (Preserving .html for GitHub Pages compatibility)
  LOGIN_URL: 'login.html',
  SIGNUP_URL: 'signup.html',
  DASHBOARD_URL: 'dashboard.html',
  
  // Password Policy
  MIN_PASSWORD_LENGTH: 8,
  REQUIRE_UPPERCASE: true,
  REQUIRE_NUMBER: true
};
