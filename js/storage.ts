/* ============================================================
   PK Khmer Type — Storage, Supabase Authentication & Cloud Sync UI
   ============================================================ */

/* Global Physics-Based Modal Dismissal Utility */
function closeModalAnimated(modalEl: any, onClosed?: any) {
  if (!modalEl || modalEl.hidden) {
    if (typeof onClosed === 'function') onClosed();
    return;
  }
  if (
    document.documentElement.classList.contains('performance-mode') ||
    document.documentElement.classList.contains('reduce-motion') ||
    document.documentElement.classList.contains('anim-mode-off')
  ) {
    modalEl.classList.remove('is-closing');
    modalEl.hidden = true;
    if (typeof onClosed === 'function') onClosed();
    return;
  }
  if (modalEl.classList.contains('is-closing')) return;
  modalEl.classList.add('is-closing');
  let settled = false;
  const finalize = () => {
    if (settled) return;
    settled = true;
    modalEl.classList.remove('is-closing');
    modalEl.hidden = true;
    if (typeof onClosed === 'function') onClosed();
  };
  const onEnd = (e: any) => {
    if (e.target === modalEl) finalize();
  };
  modalEl.addEventListener('animationend', onEnd, { once: true });
  setTimeout(finalize, 230);
}
window.closeModalAnimated = closeModalAnimated;

/* ============================================================
   Deterministic Per-Account SVG Avatar Generator
   ============================================================ */
(function initAvatarGenerator() {
  function seededRng(seed: any) {
    let h = 1779033703 ^ seed.length;
    for (let i = 0; i < seed.length; i++) {
      h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  }

  const AVATAR_PALETTES = [
    ['#ffd166', '#2d6cb3'],
    ['#2dd4a7', '#2d6cb3'],
    ['#ff3b56', '#a13d47'],
    ['#5fd694', '#238a5a'],
    ['#b98af0', '#6b3fb0'],
    ['#ff8a5c', '#e63e8c'],
    ['#63d6c9', '#268f83'],
    ['#ffe066', '#ff9f1c']
  ];
  const AVATAR_ICON_KEYS = [
    'user', 'star', 'flame', 'zap', 'crown', 'castle',
    'flag', 'trophy', 'target', 'key', 'sword', 'award'
  ];

  function generateAvatarDataUri(seed: any) {
    const rng = seededRng(String(seed || Math.random()));
    const [c1, c2] = AVATAR_PALETTES[Math.floor(rng() * AVATAR_PALETTES.length)];
    const iconKey = AVATAR_ICON_KEYS[Math.floor(rng() * AVATAR_ICON_KEYS.length)];
    const iconsMap = typeof PK_ICONS !== 'undefined' ? PK_ICONS : {};
    const iconSvg = iconsMap[iconKey] || iconsMap.user || '<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 4-6 8-6s8 2 8 6"/>';
    const angle = Math.floor(rng() * 360);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <defs>
        <linearGradient id="g" gradientTransform="rotate(${angle})">
          <stop offset="0%" stop-color="${c1}"/>
          <stop offset="100%" stop-color="${c2}"/>
        </linearGradient>
      </defs>
      <rect width="160" height="160" rx="32" fill="url(#g)"/>
      <g transform="translate(40, 40) scale(3.333)" stroke="#ffffff" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round">
        ${iconSvg}
      </g>
    </svg>`;
    return 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svg)));
  }

  window.generateAvatarDataUri = generateAvatarDataUri;
})();

/* ============================================================
   Hybrid Cloud + Local AuthProvider (Normal User Errors Only)
   ============================================================ */
const AuthProvider = (function () {
  const AVATAR_CACHE_PREFIX = 'pk_user_avatar_';
  const USERS_KEY = 'khmerAuthUsers';
  const SESSION_KEY = 'khmerAuthSession';
  let pendingRecoveryEmail: any = null;

  function loadLocalUsers() {
    try {
      return JSON.parse(localStorage.getItem(USERS_KEY) || '{}') || {};
    } catch (e) {
      return {};
    }
  }

  function saveLocalUsers(users: any) {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    } catch (e) {}
  }

  function bufToHex(buf: any) {
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  async function sha256Hex(text: any) {
    if (typeof window !== 'undefined' && window.crypto && window.crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest('SHA-256', data);
      return bufToHex(digest);
    }
    let h1 = 0xdeadbeef ^ text.length;
    let h2 = 0x41c6ce57 ^ text.length;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, '0') + (h1 >>> 0).toString(16).padStart(8, '0');
  }

  function randomSalt() {
    const arr = new Uint8Array(16);
    if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return bufToHex(arr.buffer);
  }

  async function hashPassword(password: any, salt: any) {
    return sha256Hex(salt + ':' + String(password));
  }

  function generateUserUuid(seedStr: any) {
    if (typeof window !== 'undefined' && window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID();
    }
    let s = String(seedStr || '') + ':' + Date.now() + ':' + Math.random();
    let hex = '';
    for (let i = 0; i < 32; i++) {
      const c = (s.charCodeAt(i % s.length) + i * 17 + Math.floor(Math.random() * 16)) & 0xf;
      hex += c.toString(16);
    }
    return (
      hex.slice(0, 8) + '-' +
      hex.slice(8, 12) + '-4' +
      hex.slice(13, 16) + '-a' +
      hex.slice(17, 20) + '-' +
      hex.slice(20, 32)
    );
  }

  function formatLocalUser(record: any) {
    if (!record) return null;
    let cachedAvatar = null;
    try {
      if (record.id) cachedAvatar = localStorage.getItem(AVATAR_CACHE_PREFIX + record.id);
    } catch (e) {}
    const avatar =
      cachedAvatar ||
      record.avatar ||
      (typeof window.generateAvatarDataUri === 'function'
        ? window.generateAvatarDataUri(record.id || record.email)
        : null);
    return {
      id: record.id,
      username: record.username,
      email: record.email,
      createdAt: record.createdAt || null,
      emailConfirmedAt: record.createdAt || null,
      avatar: avatar
    };
  }

  function getClientOrError() {
    if (!window.PKSupabaseConfig || typeof window.PKSupabaseConfig.getSupabaseClient !== 'function') {
      return {
        client: null,
        error: 'Cloud service is not configured.'
      };
    }
    if (!window.PKSupabaseConfig.isSupabaseConfigured()) {
      return {
        client: null,
        error: window.PKSupabaseConfig.getSupabaseSetupError() || 'Cloud service is not configured.'
      };
    }
    const client = window.PKSupabaseConfig.getSupabaseClient();
    if (!client) {
      return {
        client: null,
        error: window.PKSupabaseConfig.getSupabaseSetupError() || 'Unable to initialize cloud client.'
      };
    }
    return { client, error: null };
  }

  function formatSupabaseUser(sbUser: any, profileRow?: any) {
    if (!sbUser) return null;
    const meta = sbUser.user_metadata || {};
    const email = sbUser.email || '';
    const displayName =
      (profileRow && profileRow.display_name) ||
      meta.display_name ||
      meta.username ||
      (email ? email.split('@')[0] : 'Scribe');
    let cachedAvatar = null;
    try {
      cachedAvatar = localStorage.getItem(AVATAR_CACHE_PREFIX + sbUser.id);
    } catch (e) {}
    const avatar =
      cachedAvatar ||
      meta.avatar_data_uri ||
      (typeof window.generateAvatarDataUri === 'function'
        ? window.generateAvatarDataUri(sbUser.id || email)
        : null);

    return {
      id: sbUser.id,
      username: displayName,
      email: email,
      createdAt: sbUser.created_at || null,
      emailConfirmedAt: sbUser.email_confirmed_at || sbUser.confirmed_at || null,
      avatar: avatar
    };
  }

  function normalizeAuthError(err: any, fallbackMsg: any) {
    if (!err) return fallbackMsg || 'Unable to sign in. Please try again.';
    const raw = String(err.message || err.error_description || err || '').trim();
    const lower = raw.toLowerCase();
    if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('offline') || (typeof navigator !== 'undefined' && navigator.onLine === false)) {
      return 'Offline Mode Active: Could not reach the cloud server. Your typing progress is safely preserved in local storage on this computer.';
    }
    if (lower.includes('invalid login credentials') || lower.includes('invalid email or password')) {
      return 'Invalid email or password. Please check your credentials and try again.';
    }
    if (lower.includes('email not confirmed')) {
      return 'Your email address has not been confirmed yet. Please check your inbox for the verification link.';
    }
    if (lower.includes('user already registered') || lower.includes('already been registered')) {
      return 'An account with this email address already exists. Please sign in instead.';
    }
    if (lower.includes('rate limit') || lower.includes('too many requests') || lower.includes('security purposes')) {
      return 'Too many attempts in a short period. Please wait a moment and try again.';
    }
    if (lower.includes('password should be at least')) {
      return 'Password must be at least 8 characters.';
    }
    if (lower.includes('same_password') || lower.includes('different from the old password')) {
      return 'New password must be different from your current password.';
    }
    return raw || fallbackMsg || 'Unable to complete request. Please try again.';
  }

  return {
    isConfigured() {
      return Boolean(
        window.PKSupabaseConfig &&
        typeof window.PKSupabaseConfig.isSupabaseConfigured === 'function' &&
        window.PKSupabaseConfig.isSupabaseConfigured()
      );
    },

    getSetupError() {
      if (!window.PKSupabaseConfig || typeof window.PKSupabaseConfig.getSupabaseSetupError !== 'function') {
        return 'Supabase configuration is unavailable.';
      }
      return window.PKSupabaseConfig.getSupabaseSetupError();
    },

    async signUp({ username, email, password, requireCloud }: any) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const cleanName = String(username || '').trim().slice(0, 64) || cleanEmail.split('@')[0];
      const { client, error: cfgErr } = getClientOrError();

      if (!client) {
        if (requireCloud) return { ok: false, code: 'CONFIG_MISSING', error: cfgErr };

        const users = loadLocalUsers();
        if (users[cleanEmail]) {
          return {
            ok: false,
            code: 'DUPLICATE_EMAIL',
            error: 'An account with this email address already exists. Please sign in instead.'
          };
        }
        const nameTaken = Object.values(users).some(
          (u) => u && String((u as any).username || '').toLowerCase() === cleanName.toLowerCase()
        );
        if (nameTaken) {
          return {
            ok: false,
            code: 'USERNAME_TAKEN',
            error: 'That display name is already taken. Please choose another.'
          };
        }

        const salt = randomSalt();
        const hash = await hashPassword(password, salt);
        const uid = generateUserUuid(cleanEmail);
        const nowIso = new Date().toISOString();
        const avatar =
          typeof window.generateAvatarDataUri === 'function'
            ? window.generateAvatarDataUri(uid + ':' + cleanEmail)
            : null;

        const record = {
          id: uid,
          username: cleanName,
          email: cleanEmail,
          salt,
          hash,
          createdAt: nowIso,
          avatar
        };
        users[cleanEmail] = record;
        saveLocalUsers(users);
        try {
          localStorage.setItem(SESSION_KEY, JSON.stringify({ id: uid, email: cleanEmail }));
        } catch (e) {}

        const formatted = formatLocalUser(record);
        return {
          ok: true,
          confirmationRequired: false,
          email: cleanEmail,
          user: formatted,
          rawUser: { id: uid, email: cleanEmail, user_metadata: { display_name: cleanName } },
          session: { user: formatted }
        };
      }

      const redirectTo = window.PKSupabaseConfig.getAuthRedirectUrl();

      try {
        const { data, error } = await client.auth.signUp({
          email: cleanEmail,
          password: String(password),
          options: {
            emailRedirectTo: redirectTo,
            data: {
              display_name: cleanName
            }
          }
        });

        if (error) {
          return { ok: false, error: normalizeAuthError(error, 'Could not create account.') };
        }

        if (data && data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
          return {
            ok: false,
            code: 'DUPLICATE_EMAIL',
            error: 'An account with this email address already exists. Please sign in or reset your password.'
          };
        }

        if (!data || !data.user) {
          return { ok: false, error: 'Could not create account. Please try again.' };
        }

        if (data.session) {
          try {
            await client.from('profiles').upsert(
              {
                id: data.user.id,
                display_name: cleanName,
                updated_at: new Date().toISOString()
              },
              { onConflict: 'id' }
            );
          } catch (profileErr) {}
        }

        const confirmationRequired = !data.session;
        return {
          ok: true,
          confirmationRequired,
          email: cleanEmail,
          user: formatSupabaseUser(data.user),
          session: data.session || null
        };
      } catch (err) {
        return { ok: false, error: normalizeAuthError(err, 'Unable to connect. Please check your internet connection.') };
      }
    },

    async resendVerificationEmail({ email }: any) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      if (!cleanEmail) return { ok: false, error: 'Please enter a valid email address.' };
      const { client } = getClientOrError();
      if (!client) return { ok: true };
      try {
        const { error } = await client.auth.resend({
          type: 'signup',
          email: cleanEmail,
          options: {
            emailRedirectTo: window.PKSupabaseConfig.getAuthRedirectUrl()
          }
        });
        if (error) return { ok: false, error: normalizeAuthError(error, 'Could not resend verification email.') };
        return { ok: true };
      } catch (err) {
        return { ok: false, error: normalizeAuthError(err, 'Could not resend verification email.') };
      }
    },

    async signIn({ email, identifier, password, requireCloud }: any) {
      const rawId = String(email || identifier || '').trim();
      const idLower = rawId.toLowerCase();
      const { client, error: cfgErr } = getClientOrError();

      if (!client) {
        if (requireCloud) return { ok: false, code: 'CONFIG_MISSING', error: cfgErr };

        const users = loadLocalUsers();
        const record =
          users[idLower] ||
          Object.values(users).find(
            (u) => u && String((u as any).username || '').toLowerCase() === idLower
          );
        if (!record) {
          return {
            ok: false,
            code: 'ACCOUNT_NOT_FOUND',
            error: 'No account found for that email or username. Please sign up first.'
          };
        }

        const hash = await hashPassword(password, record.salt);
        if (hash !== record.hash) {
          return {
            ok: false,
            code: 'INVALID_PASSWORD',
            error: 'Incorrect password. Please try again.'
          };
        }

        if (!record.id) {
          record.id = generateUserUuid(record.email);
          saveLocalUsers(users);
        }
        if (!record.avatar && typeof window.generateAvatarDataUri === 'function') {
          record.avatar = window.generateAvatarDataUri(record.id + ':' + record.email);
          saveLocalUsers(users);
        }

        try {
          localStorage.setItem(SESSION_KEY, JSON.stringify({ id: record.id, email: record.email }));
        } catch (e) {}

        const formatted = formatLocalUser(record);
        return {
          ok: true,
          user: formatted,
          rawUser: { id: record.id, email: record.email, user_metadata: { display_name: record.username } },
          session: { user: formatted }
        };
      }

      try {
        const { data, error } = await client.auth.signInWithPassword({
          email: idLower,
          password: String(password)
        });
        if (error) {
          const isUnconfirmed = String(error.message || '').toLowerCase().includes('email not confirmed');
          return {
            ok: false,
            code: isUnconfirmed ? 'EMAIL_NOT_CONFIRMED' : 'AUTH_ERROR',
            email: idLower,
            error: normalizeAuthError(error, 'Incorrect email or password. Please try again.')
          };
        }
        if (!data || !data.user || !data.session) {
          return { ok: false, error: 'Incorrect email or password. Please try again.' };
        }

        let profileRow = null;
        try {
          const { data: prof } = await client
            .from('profiles')
            .select('id, display_name, created_at, updated_at')
            .eq('id', data.user.id)
            .maybeSingle();
          profileRow = prof || null;
        } catch (e) {}

        return {
          ok: true,
          user: formatSupabaseUser(data.user, profileRow),
          rawUser: data.user,
          session: data.session
        };
      } catch (err) {
        return { ok: false, error: normalizeAuthError(err, 'Unable to sign in right now. Please try again.') };
      }
    },

    async signOut() {
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch (e) {}
      const { client } = getClientOrError();
      if (!client) return { ok: true };
      try {
        const { error } = await client.auth.signOut();
        if (error) return { ok: false, error: normalizeAuthError(error, 'Failed to sign out.') };
        return { ok: true };
      } catch (err) {
        return { ok: false, error: normalizeAuthError(err, 'Failed to sign out.') };
      }
    },

    async requestPasswordReset({ email, requireCloud }: any) {
      const cleanEmail = String(email || '').trim().toLowerCase();
      const { client, error: cfgErr } = getClientOrError();

      if (!client) {
        if (requireCloud) return { ok: false, code: 'CONFIG_MISSING', error: cfgErr };
        const users = loadLocalUsers();
        const record = users[cleanEmail];
        if (!record) {
          return {
            ok: false,
            code: 'ACCOUNT_NOT_FOUND',
            error: 'No account found with that email address. Please check your email or sign up.'
          };
        }
        pendingRecoveryEmail = cleanEmail;
        return { ok: true, localDirectReset: true, email: cleanEmail };
      }

      try {
        const { error } = await client.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: window.PKSupabaseConfig.getAuthRedirectUrl()
        });
        if (error) {
          return { ok: false, error: normalizeAuthError(error, 'Could not send password reset email.') };
        }
        return { ok: true };
      } catch (err) {
        return { ok: false, error: normalizeAuthError(err, 'Could not send password reset email.') };
      }
    },

    async updatePassword({ password, requireCloud }: any) {
      const { client, error: cfgErr } = getClientOrError();

      if (!client) {
        if (requireCloud) return { ok: false, code: 'CONFIG_MISSING', error: cfgErr };
        const users = loadLocalUsers();
        let targetEmail: any = pendingRecoveryEmail;
        if (!targetEmail) {
          try {
            const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
            if (sess && sess.email) targetEmail = String(sess.email).trim().toLowerCase();
          } catch (e) {}
        }
        if (!targetEmail || !users[targetEmail]) {
          return { ok: false, error: 'Please sign in or enter your email on Forgot Password first.' };
        }
        const record = users[targetEmail];
        const newSalt = randomSalt();
        const newHash = await hashPassword(password, newSalt);
        record.salt = newSalt;
        record.hash = newHash;
        if (!record.id) record.id = generateUserUuid(targetEmail);
        saveLocalUsers(users);
        pendingRecoveryEmail = null;
        try {
          localStorage.setItem(SESSION_KEY, JSON.stringify({ id: record.id, email: record.email }));
        } catch (e) {}
        return { ok: true, user: formatLocalUser(record) };
      }

      try {
        const { data, error } = await client.auth.updateUser({
          password: String(password)
        });
        if (error) {
          return { ok: false, error: normalizeAuthError(error, 'Could not update password.') };
        }
        return { ok: true, user: data && data.user ? formatSupabaseUser(data.user) : null };
      } catch (err) {
        return { ok: false, error: normalizeAuthError(err, 'Could not update password.') };
      }
    },

    async updateAvatar({ avatarDataUrl, fileBlob }: any) {
      const { client } = getClientOrError();
      if (!client) {
        const users = loadLocalUsers();
        let sess = null;
        try {
          sess = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
        } catch (e) {}
        if (!sess || !sess.email) {
          return { ok: false, error: 'Please sign in to update your profile picture.' };
        }
        const key = String(sess.email).trim().toLowerCase();
        const record = users[key];
        if (!record) return { ok: false, error: 'Account not found.' };
        record.avatar = avatarDataUrl;
        saveLocalUsers(users);
        try {
          if (record.id) localStorage.setItem(AVATAR_CACHE_PREFIX + record.id, avatarDataUrl);
        } catch (e) {}
        if (fileBlob && window.PKCloudSync && typeof window.PKCloudSync.uploadUserFile === 'function') {
          try {
            const avatarFile = new File([fileBlob], 'avatar.jpg', { type: 'image/jpeg' });
            await window.PKCloudSync.uploadUserFile(avatarFile, { category: 'avatar' });
          } catch (_e) {}
        }
        return { ok: true, user: formatLocalUser(record) };
      }

      try {
        const { data: userData, error: userErr } = await client.auth.getUser();
        if (userErr || !userData || !userData.user) {
          return { ok: false, error: 'Please sign in to update your profile picture.' };
        }
        const userId = userData.user.id;
        try {
          localStorage.setItem(AVATAR_CACHE_PREFIX + userId, avatarDataUrl);
        } catch (e) {}

        let storagePath = null;
        if (fileBlob && window.PKCloudSync && typeof window.PKCloudSync.uploadUserFile === 'function') {
          const avatarFile = new File([fileBlob], 'avatar.jpg', { type: 'image/jpeg' });
          const upRes = await window.PKCloudSync.uploadUserFile(avatarFile, { category: 'avatar' });
          if (upRes && upRes.ok && upRes.file) {
            storagePath = upRes.file.storage_path;
          }
        }

        await client.auth.updateUser({
          data: {
            avatar_storage_path: storagePath || undefined
          }
        });

        return { ok: true, user: formatSupabaseUser(userData.user) };
      } catch (err) {
        return { ok: false, error: normalizeAuthError(err, 'Could not update profile picture.') };
      }
    },

    async getCurrentUser() {
      const { client } = getClientOrError();
      if (!client) {
        try {
          const sess = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
          if (!sess || !sess.email) return null;
          const users = loadLocalUsers();
          const key = String(sess.email).trim().toLowerCase();
          const record = users[key];
          if (!record) return null;
          if (!record.id) {
            record.id = generateUserUuid(record.email);
            saveLocalUsers(users);
          }
          if (!record.avatar && typeof window.generateAvatarDataUri === 'function') {
            record.avatar = window.generateAvatarDataUri(record.id + ':' + record.email);
            saveLocalUsers(users);
          }
          return formatLocalUser(record);
        } catch (e) {
          return null;
        }
      }
      try {
        const { data: sessionData } = await client.auth.getSession();
        const session = sessionData && sessionData.session;
        if (!session || !session.user) return null;
        return formatSupabaseUser(session.user);
      } catch (e) {
        return null;
      }
    },

    async getCurrentRawUser() {
      const { client } = getClientOrError();
      if (!client) {
        const u = await this.getCurrentUser();
        return u ? { id: u.id, email: u.email, user_metadata: { display_name: u.username } } : null;
      }
      try {
        const { data: sessionData } = await client.auth.getSession();
        return (sessionData && sessionData.session && sessionData.session.user) || null;
      } catch (e) {
        return null;
      }
    }
  };
})();
window.AuthProvider = AuthProvider;

/* =====================================================================
   PER-ACCOUNT LOCAL SNAPSHOT ISOLATION
   ===================================================================== */
function isProgressKey(key: any) {
  if (!key || typeof key !== 'string') return false;
  if (key === 'khmerTrialBest') return true;
  if (key === 'khmerGlobalStats') return true;
  if (key === 'khmerTrackingData_v1') return true;
  if (key === 'khmerReviewData_v1') return true;
  if (key === 'khmerProgress_v2' || key === 'khmerProgress_v1') return true;
  if (key === 'khmerCustomLessons_v1' || key === 'khmerCustomProgress_v1') return true;
  if (key.indexOf('khmerLessonBest_') === 0) return true;
  if (/^khmerRaceBest[A-Z]/.test(key)) return true;
  if (key === 'pk_adaptive_state_v1' || key.startsWith('pk_adaptive_')) return true;
  return false;
}
if (typeof window !== 'undefined') window.isProgressKey = isProgressKey;

const AccountProgress = (function () {
  const STORE_KEY = 'khmerAccountProgress';

  function loadStore() {
    try {
      return JSON.parse(localStorage.getItem(STORE_KEY) || '{}');
    } catch (e) {
      return {};
    }
  }
  function saveStore(store: any) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(store));
    } catch (e) {}
  }

  function clearLiveProgressKeys() {
    try {
      Object.keys(localStorage).forEach((k) => {
        if (isProgressKey(k)) localStorage.removeItem(k);
      });
    } catch (e) {}
  }

  function snapshotAndClear(accountIdOrEmail: any) {
    if (!accountIdOrEmail) {
      clearLiveProgressKeys();
      return;
    }
    const key = String(accountIdOrEmail).trim().toLowerCase();
    const snapshot: Record<string, any> = {};
    try {
      Object.keys(localStorage).forEach((k) => {
        if (isProgressKey(k)) snapshot[k] = localStorage.getItem(k);
      });
    } catch (e) {}
    const store = loadStore();
    store[key] = snapshot;
    saveStore(store);
    clearLiveProgressKeys();
  }

  function restore(accountIdOrEmail: any) {
    if (!accountIdOrEmail) return;
    const key = String(accountIdOrEmail).trim().toLowerCase();
    const store = loadStore();
    const snapshot = store[key];
    if (!snapshot) return;
    try {
      Object.keys(snapshot).forEach((k) => {
        if (isProgressKey(k) && !localStorage.getItem(k)) {
          localStorage.setItem(k, snapshot[k]);
        }
      });
    } catch (e) {}
  }

  function clearAccountSnapshot(accountIdOrEmail: any) {
    if (!accountIdOrEmail) return;
    const key = String(accountIdOrEmail).trim().toLowerCase();
    const store = loadStore();
    delete store[key];
    saveStore(store);
  }

  function updateAccountSnapshot(accountIdOrEmail: any) {
    if (!accountIdOrEmail) return;
    const key = String(accountIdOrEmail).trim().toLowerCase();
    const snapshot: Record<string, any> = {};
    try {
      Object.keys(localStorage).forEach((k) => {
        if (isProgressKey(k)) snapshot[k] = localStorage.getItem(k);
      });
    } catch (e) {}
    const store = loadStore();
    store[key] = snapshot;
    saveStore(store);
  }

  return { snapshotAndClear, restore, clearAccountSnapshot, clearLiveProgressKeys, updateAccountSnapshot };
})();
window.AccountProgress = AccountProgress;

/* ============================================================
   Authentication, Cloud Sync & Personal File Manager UI
   ============================================================ */
(function initAuthAndCloudSyncUI() {
  const authOpenBtn = document.getElementById('authOpenBtn');
  const authAccountChip = document.getElementById('authAccountChip');
  const authChipAvatar = document.getElementById('authChipAvatar');
  const authChipName = document.getElementById('authChipName');
  const cloudSyncStatusBadge = document.getElementById('cloudSyncStatusBadge');
  const cloudSyncStatusLabel = document.getElementById('cloudSyncStatusLabel') || document.getElementById('cloudSyncStatusText');

  const authModal = document.getElementById('authModal');
  const authCard = document.getElementById('authCard');
  const authCloseBtn = document.getElementById('authCloseBtn');
  const authModalTitleText = document.getElementById('authModalTitleText');
  const supabaseConfigBanner = document.getElementById('supabaseConfigBanner');
  const supabaseConfigBannerText = document.getElementById('supabaseConfigBannerText');

  const signInForm = document.getElementById('signInForm');
  const signUpForm = document.getElementById('signUpForm');
  const forgotForm = document.getElementById('forgotForm');
  const recoveryForm = document.getElementById('recoveryForm');
  const verifyEmailPanel = document.getElementById('verifyEmailPanel');
  const accountPanel = document.getElementById('accountPanel');
  const allAuthPanels = [
    signInForm,
    signUpForm,
    forgotForm,
    recoveryForm,
    verifyEmailPanel,
    accountPanel
  ].filter(Boolean);

  const authTabs = document.getElementById('authTabs');
  const authTabSignIn = document.getElementById('authTabSignIn');
  const authTabSignUp = document.getElementById('authTabSignUp');

  if (!authModal || !signInForm || !signUpForm) return;

  let pendingVerifyEmail = '';
  let hasReconciledInitialSession = false;

  let loggedSetupHintOnce = false;
  function updateConfigBanner() {
    if (!supabaseConfigBanner) return;
    supabaseConfigBanner.hidden = true;
    if (!AuthProvider.isConfigured() && !loggedSetupHintOnce) {
      loggedSetupHintOnce = true;
      if (typeof console !== 'undefined' && console.info) {
        console.info('[PK Khmer Type] ' + AuthProvider.getSetupError());
      }
    }
  }

  function showAuthPanel(panel: any, title: any) {
    updateConfigBanner();
    allAuthPanels.forEach((p) => {
      if (p) p.hidden = p !== panel;
    });
    if (authModalTitleText && title) {
      authModalTitleText.textContent = title;
    }

    if (panel === accountPanel) {
      (authCard as any).classList.add('is-account');
    } else {
      (authCard as any).classList.remove('is-account');
    }

    if (panel === signInForm || panel === signUpForm) {
      (authTabs as any).hidden = false;
      const onSignUp = panel === signUpForm;
      (authTabs as any).classList.toggle('on-signup', onSignUp);
      (authTabSignIn as any).classList.toggle('active', !onSignUp);
      (authTabSignUp as any).classList.toggle('active', onSignUp);
      (authTabSignIn as any).setAttribute('aria-selected', String(!onSignUp));
      (authTabSignUp as any).setAttribute('aria-selected', String(onSignUp));
    } else {
      (authTabs as any).hidden = true;
    }

    const firstInput = panel ? panel.querySelector('input:not([type="checkbox"]):not([type="file"])') : null;
    if (firstInput) requestAnimationFrame(() => firstInput.focus());

    if (panel) {
      panel
        .querySelectorAll(':scope > .auth-field, :scope > .auth-row-between, :scope > .auth-checkbox')
        .forEach((el: any, i: any) => {
          el.style.animationDelay = i * 0.05 + 's';
        });
    }
  }

  (authTabSignIn as any).addEventListener('click', () => {
    if (!signInForm.hidden) return;
    showAuthPanel(signInForm, 'Sign In');
  });
  (authTabSignUp as any).addEventListener('click', () => {
    if (!signUpForm.hidden) return;
    showAuthPanel(signUpForm, 'Sign Up');
  });

  function clearFieldError(fieldEl: any, errorEl: any) {
    if (fieldEl) fieldEl.closest('.auth-field')?.classList.remove('has-error');
    if (errorEl) errorEl.textContent = '';
  }
  function setFieldError(fieldEl: any, errorEl: any, message: any) {
    if (fieldEl) fieldEl.closest('.auth-field')?.classList.add('has-error');
    if (errorEl) errorEl.textContent = message;
  }
  function setFormError(el: any, message: any) {
    if (!el) return;
    if (!message) {
      el.hidden = true;
      el.textContent = '';
      return;
    }
    el.hidden = false;
    el.textContent = message;
  }
  function setSubmitLoading(btn: any, loading: any) {
    if (!btn) return;
    btn.classList.toggle('is-loading', loading);
    btn.disabled = loading;
  }
  function shakeForm(form: any) {
    if (!form) return;
    form.classList.remove('auth-shake');
    void form.offsetWidth;
    form.classList.add('auth-shake');
    form.addEventListener('animationend', () => form.classList.remove('auth-shake'), { once: true });
  }
  async function flashSuccess(btn: any, label: any) {
    if (!btn) return;
    const labelEl = btn.querySelector('.auth-submit-label');
    if (!labelEl) return;
    const original = labelEl.textContent;
    btn.classList.add('is-success');
    labelEl.textContent = label;
    await new Promise((r) => setTimeout(r, 480));
    btn.classList.remove('is-success');
    labelEl.textContent = original;
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const DISPOSABLE_EMAIL_DOMAINS = new Set([
    'mailinator.com', 'guerrillamail.com', 'guerrillamail.info', 'guerrillamail.biz',
    'guerrillamail.de', 'guerrillamail.net', 'sharklasers.com', 'grr.la',
    'temp-mail.org', 'tempmail.com', 'tempmail.net', 'tempmailo.com', '10minutemail.com',
    '10minutemail.net', '20minutemail.com', 'throwawaymail.com', 'trashmail.com',
    'trashmail.net', 'yopmail.com', 'yopmail.net', 'yopmail.fr', 'moakt.com',
    'getnada.com', 'maildrop.cc', 'dispostable.com', 'fakeinbox.com', 'mytemp.email'
  ]);

  function checkEmailQuality(rawEmail: any) {
    const email = (rawEmail || '').trim();
    if (!EMAIL_RE.test(email)) {
      return { ok: false, reason: 'Enter a valid email address.' };
    }
    if (/\.\./.test(email) || /^\.|\.@|@\.|\.$/.test(email)) {
      return { ok: false, reason: 'Email address has an invalid dot placement.' };
    }
    const at = email.lastIndexOf('@');
    const local = email.slice(0, at);
    const domain = email.slice(at + 1).toLowerCase();
    if (local.length > 64 || domain.length > 253) {
      return { ok: false, reason: 'Email address is too long.' };
    }
    if (!/^[a-z]{2,24}$/i.test(domain.split('.').pop())) {
      return { ok: false, reason: 'Email domain looks invalid.' };
    }
    if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
      return { ok: false, reason: 'Temporary or disposable email addresses are not allowed.' };
    }
    return { ok: true };
  }

  /* ---------- Cursor spotlight glow on the card ---------- */
  (authCard as any).addEventListener('mousemove', (e: any) => {
    const rect = (authCard as any).getBoundingClientRect();
    (authCard as any).style.setProperty('--mx', (((e.clientX - rect.left) / rect.width) * 100).toFixed(1) + '%');
    (authCard as any).style.setProperty('--my', (((e.clientY - rect.top) / rect.height) * 100).toFixed(1) + '%');
  });
  (authCard as any).addEventListener('mouseleave', () => {
    (authCard as any).style.setProperty('--mx', '50%');
    (authCard as any).style.setProperty('--my', '15%');
  });

  /* ---------- Show / hide password ---------- */
  document.querySelectorAll('.auth-toggle-pw').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = document.getElementById((btn as any).dataset.target);
      if (!target) return;
      const show = (target as any).type === 'password';
      (target as any).type = show ? 'text' : 'password';
      btn.setAttribute('aria-pressed', show ? 'true' : 'false');
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
      if (typeof pkIcon === 'function') {
        btn.innerHTML = show ? pkIcon('eye-off', 14) : pkIcon('eye', 14);
      }
    });
  });

  /* ---------- Password strength (Sign Up) ---------- */
  const authPasswordStrengthLabel = document.getElementById('authPasswordStrengthLabel');
  const authStrengthBars = [
    document.getElementById('authBar1'),
    document.getElementById('authBar2'),
    document.getElementById('authBar3'),
    document.getElementById('authBar4')
  ];
  function passwordStrength(pw: any) {
    let score = 0;
    if (pw.length >= 8) score++;
    if (pw.length >= 12) score++;
    if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score++;
    if (/\d/.test(pw)) score++;
    if (/[^A-Za-z0-9]/.test(pw)) score++;
    return Math.min(score, 4);
  }
  const STRENGTH_META = [
    { label: '—', cls: '', bars: 0 },
    { label: 'Weak', cls: 'strength-weak', bars: 1 },
    { label: 'Fair', cls: 'strength-fair', bars: 2 },
    { label: 'Good', cls: 'strength-good', bars: 3 },
    { label: 'Strong', cls: 'strength-strong', bars: 4 }
  ];
  const BAR_CLASSES: Record<string, any> = { 1: 'lit-weak', 2: 'lit-fair', 3: 'lit-good', 4: 'lit-strong' };
  function updateStrengthUI(score: any) {
    const meta = STRENGTH_META[score];
    authStrengthBars.forEach((bar, i) => {
      if (bar) bar.className = 'auth-strength-bar' + (i < meta.bars ? ' ' + BAR_CLASSES[score] : '');
    });
    if (authPasswordStrengthLabel) {
      authPasswordStrengthLabel.className = 'auth-strength-label' + (meta.cls ? ' ' + meta.cls : '');
      authPasswordStrengthLabel.innerHTML = `Strength: <b>${meta.label}</b>`;
    }
  }
  updateStrengthUI(0);
  const signUpPasswordInput = document.getElementById('signUpPassword');
  if (signUpPasswordInput) {
    signUpPasswordInput.addEventListener('input', (e) => {
      const pw = (e.target as any).value;
      updateStrengthUI(pw ? Math.max(passwordStrength(pw), 1) : 0);
    });
  }

  /* ---------- Cloud Sync Status Badge ---------- */
  function updateSyncStatusUI(state?: any) {
    if (!state && window.PKCloudSync && typeof window.PKCloudSync.getSyncState === 'function') {
      state = window.PKCloudSync.getSyncState();
    }
    if (!state) return;

    const accSessionStatusText = document.getElementById('accSessionStatusText');
    const accSyncTimeText = document.getElementById('accSyncTimeText');

    const statusLabels: Record<string, any> = {
      idle: 'Saved',
      syncing: 'Syncing...',
      synced: 'Synced',
      offline: 'Offline (Saved)',
      error: 'Saved Locally',
      unconfigured: 'Saved'
    };

    if (cloudSyncStatusBadge && cloudSyncStatusLabel) {
      cloudSyncStatusBadge.dataset.status = state.status === 'unconfigured' ? 'synced' : (state.status || 'synced');
      const pendingSuffix = state.pendingCount > 0 ? ` (${state.pendingCount})` : '';
      cloudSyncStatusLabel.textContent = (statusLabels[state.status] || 'Synced') + pendingSuffix;
    }

    if (accSessionStatusText) {
      const isRemoteClient = Boolean(
        window.PKSupabaseConfig &&
        typeof window.PKSupabaseConfig.getSupabaseClient === 'function' &&
        window.PKSupabaseConfig.getSupabaseClient()
      );
      if (state.status === 'offline') {
        accSessionStatusText.textContent = 'Offline — Progress saved on this device';
        accSessionStatusText.title = 'Offline mode. Progress is preserved in local storage.';
      } else if (state.status === 'syncing') {
        accSessionStatusText.textContent = 'Saving your progress...';
      } else if (!isRemoteClient) {
        accSessionStatusText.textContent = 'Local Sync — Saved on this device';
        accSessionStatusText.title = 'Local-first storage. Use Export & Import to transfer progress between devices.';
      } else {
        accSessionStatusText.textContent = 'Account Active & Cloud Synced';
        accSessionStatusText.title = 'Remote cloud sync is connected.';
      }
    }

    if (accSyncTimeText) {
      if (state.lastSyncedAt) {
        try {
          const dt = new Date(state.lastSyncedAt);
          accSyncTimeText.textContent = 'Last saved: ' + dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch (e) {
          accSyncTimeText.textContent = 'Saved just now';
        }
      } else {
        accSyncTimeText.textContent = 'Up to date';
      }
    }
  }

  if (window.PKCloudSync && typeof window.PKCloudSync.onSyncStateChange === 'function') {
    window.PKCloudSync.onSyncStateChange(updateSyncStatusUI);
  }

  /* ---------- Refresh Topbar Auth Button State ---------- */
  async function refreshAuthButtonState() {
    updateConfigBanner();
    const user = await AuthProvider.getCurrentUser();
    if (user) {
      if (authOpenBtn) authOpenBtn.hidden = true;
      if (authAccountChip) authAccountChip.hidden = false;
      const chipImg = document.createElement('img');
      chipImg.src = user.avatar || window.DEFAULT_AVATAR;
      chipImg.alt = '';
      if (authChipAvatar) {
        authChipAvatar.textContent = '';
        authChipAvatar.appendChild(chipImg);
      }
      if (authChipName) authChipName.textContent = user.username;
      if (cloudSyncStatusBadge) cloudSyncStatusBadge.hidden = false;
      updateSyncStatusUI();
    } else {
      if (authOpenBtn) authOpenBtn.hidden = false;
      if (authAccountChip) authAccountChip.hidden = true;
      if (cloudSyncStatusBadge) cloudSyncStatusBadge.hidden = true;
    }
    return user;
  }

  function formatJoinDate(ts: any) {
    if (!ts) return 'this session';
    try {
      return new Date(ts).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    } catch (e) {
      return '—';
    }
  }

  const ACCOUNT_RANKS = [
    { min: 0, name: 'Novice Scribe' },
    { min: 5, name: 'Apprentice Scribe' },
    { min: 12, name: 'Temple Scribe' },
    { min: 22, name: 'Keeper of Letters' },
    { min: 35, name: 'Master Calligrapher' }
  ];
  function rankForCount(n: any, _total?: any) {
    let r = ACCOUNT_RANKS[0];
    let idx = 0;
    for (let i = 0; i < ACCOUNT_RANKS.length; i++) {
      if (n >= ACCOUNT_RANKS[i].min) {
        r = ACCOUNT_RANKS[i];
        idx = i;
      }
    }
    const next = ACCOUNT_RANKS[idx + 1] || null;
    return { name: r.name, next };
  }

  /* ---------- Cloud Storage Vault & Lightbox Implementation ---------- */
  const cloudThumbnailCache = new Map(); // fileId -> { blob, blobUrl }
  let activeLightboxItem: any = null;

  function escapeHtml(s: any) {
    return String(s ?? '').replace(/[&<>"']/g, (ch) => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' } as Record<string, string>)[ch] || ch));
  }

  function formatCloudFileInfo(f: any) {
    const rawName = String(f.file_name || 'file');
    const lower = rawName.toLowerCase();
    const mime = String(f.mime_type || '').toLowerCase();
    const isJsonBackup = lower.endsWith('.json') || mime === 'application/json';
    const isImage = /\.(png|jpe?g|webp|gif|svg)$/i.test(lower) || mime.startsWith('image/');

    let ext = '';
    const lastDot = rawName.lastIndexOf('.');
    if (lastDot > 0) {
      ext = rawName.slice(lastDot + 1).toUpperCase();
    }

    let smartTitle = rawName;
    let tagText = ext || 'FILE';
    let tagClass = '';

    if (isJsonBackup) {
      smartTitle = 'Progress & Settings Backup';
      tagText = 'BACKUP';
      tagClass = 'tag-backup';
    } else if (isImage) {
      tagClass = 'tag-image';
      if (/^[a-f0-9]{16,}/i.test(rawName) || /_[0-9]{8,}/.test(rawName) || rawName.includes('.png_2K_')) {
        smartTitle = 'Profile Media / Artwork';
      } else {
        smartTitle = rawName.replace(/\.[^/.]+$/, '');
      }
    }

    return {
      rawName,
      smartTitle,
      tagText: escapeHtml(tagText),
      tagClass,
      isJsonBackup,
      isImage,
      safeRawName: escapeHtml(rawName),
      safeTitle: escapeHtml(smartTitle)
    };
  }

  function openCloudImageLightbox(fileRecord: any, blobUrl: any) {
    const modal = document.getElementById('accImageLightboxModal');
    const img = document.getElementById('accLightboxImg');
    const title = document.getElementById('accLightboxTitle');
    const details = document.getElementById('accLightboxDetails');
    if (!modal || !img) return;

    activeLightboxItem = { fileRecord, blobUrl };
    const info = formatCloudFileInfo(fileRecord);
    const kb = Math.max(1, Math.round((Number(fileRecord.size_bytes) || 0) / 1024));
    const dateStr = fileRecord.updated_at ? new Date(fileRecord.updated_at).toLocaleString() : '';

    (img as any).src = blobUrl;
    if (title) title.textContent = info.smartTitle;
    if (details) details.textContent = `${info.rawName} (${kb} KB · ${dateStr})`;
    modal.hidden = false;
  }

  function closeCloudImageLightbox() {
    const modal = document.getElementById('accImageLightboxModal');
    if (modal) modal.hidden = true;
    activeLightboxItem = null;
  }

  async function applyFileAsProfileAvatar(fileRecord: any, blob: any) {
    if (!blob || !window.AuthProvider || typeof window.AuthProvider.updateAvatar !== 'function') return;
    try {
      const objUrl = URL.createObjectURL(blob);
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = objUrl;
      });
      URL.revokeObjectURL(objUrl);

      const canvas = document.createElement('canvas');
      canvas.width = 160;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      const minDim = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
      const sx = Math.max(0, ((img.naturalWidth || img.width) - minDim) / 2);
      const sy = Math.max(0, ((img.naturalHeight || img.height) - minDim) / 2);
      (ctx as any).drawImage(img, sx, sy, minDim, minDim, 0, 0, 160, 160);
      const avatarDataUrl = canvas.toDataURL('image/jpeg', 0.88);

      const avRes = await window.AuthProvider.updateAvatar({ avatarDataUrl });
      if (!avRes.ok) {
        if (typeof showToast === 'function') showToast(pkIcon('zap', 18), 'Avatar Update Failed', avRes.error || 'Could not update avatar.');
        return;
      }

      // Update avatar previews in DOM
      const accAv = document.getElementById('authAccountAvatar');
      if (accAv) {
        accAv.innerHTML = '';
        const accImg = document.createElement('img');
        accImg.src = avatarDataUrl;
        accImg.alt = 'Avatar';
        accImg.className = 'acc-avatar-photo';
        accAv.appendChild(accImg);
      }
      const btnAv = document.getElementById('authBtnAvatar');
      if (btnAv) {
        btnAv.innerHTML = '';
        const bImg = document.createElement('img');
        bImg.src = avatarDataUrl;
        bImg.alt = 'Avatar';
        bImg.className = 'auth-btn-photo';
        btnAv.appendChild(bImg);
      }
      if (typeof showToast === 'function') {
        showToast(pkIcon('check', 18), 'Profile Avatar Updated', 'Your new cloud avatar is active across all devices.');
      }
    } catch (err: any) {
      if (typeof showToast === 'function') showToast(pkIcon('zap', 18), 'Avatar Error', err.message || 'Could not process image.');
    }
  }

  async function refreshCloudFilesList() {
    const listEl = document.getElementById('accCloudFilesList');
    const quotaEl = document.getElementById('accCloudVaultQuota');
    const refreshBtn = document.getElementById('accRefreshCloudFilesBtn');
    if (!listEl) return;
    if (!window.PKCloudSync || typeof window.PKCloudSync.listUserFiles !== 'function') {
      listEl.innerHTML = '<div class="acc-cloud-files-empty">Cloud storage module unavailable.</div>';
      return;
    }

    if (refreshBtn) refreshBtn.classList.add('is-spinning');
    listEl.innerHTML = '<div class="acc-cloud-files-empty">Loading private cloud vault...</div>';

    try {
      const res = await window.PKCloudSync.listUserFiles();
      if (!res.ok) {
        listEl.innerHTML = `<div class="acc-cloud-files-empty">${escapeHtml(res.error || 'Could not load cloud files.')}</div>`;
        if (quotaEl) quotaEl.textContent = 'Unavailable';
        return;
      }
      const files = res.files || [];

      // Update quota badge
      let totalBytes = 0;
      files.forEach((f: any) => { totalBytes += (Number(f.size_bytes) || 0); });
      const totalKb = Math.round(totalBytes / 1024);
      const totalFormatted = totalKb > 1024 ? `${(totalKb / 1024).toFixed(1)} MB` : `${totalKb} KB`;
      if (quotaEl) {
        quotaEl.textContent = `${files.length} File${files.length === 1 ? '' : 's'} · ${totalFormatted}`;
      }

      if (files.length === 0) {
        listEl.innerHTML = '<div class="acc-cloud-files-empty">No cloud files yet. Click "Snapshot" to store an encrypted cloud backup or "Upload" personal media.</div>';
        return;
      }

      listEl.innerHTML = files
        .map((f: any) => {
          const info = formatCloudFileInfo(f);
          const kb = Math.max(1, Math.round((Number(f.size_bytes) || 0) / 1024));
          const dateStr = f.updated_at ? new Date(f.updated_at).toLocaleDateString() : '';
          const safeId = escapeHtml(f.id);

          let thumbIcon = '';
          if (info.isJsonBackup) {
            thumbIcon = `<div class="acc-file-thumb-wrap is-backup" title="JSON Backup Snapshot">
              <svg class="pk-icon acc-file-thumb-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
            </div>`;
          } else if (info.isImage) {
            thumbIcon = `<div class="acc-file-thumb-wrap is-image" data-thumb-id="${safeId}" title="Click to view full image">
              <svg class="pk-icon acc-file-thumb-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>
            </div>`;
          } else {
            thumbIcon = `<div class="acc-file-thumb-wrap is-generic" title="Document File">
              <svg class="pk-icon acc-file-thumb-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
            </div>`;
          }

          return `<div class="acc-cloud-file-card" data-file-id="${safeId}">
            ${thumbIcon}
            <div class="acc-file-body">
              <div class="acc-file-title-row">
                <span class="acc-file-smart-name" title="${info.safeTitle}">${info.safeTitle}</span>
                <span class="acc-file-ext-tag ${info.tagClass}">${info.tagText}</span>
              </div>
              <div class="acc-file-meta-row">
                <span>${kb} KB</span>
                <span>·</span>
                <span>${dateStr}</span>
                <span>·</span>
                <span class="acc-file-raw-name" title="${info.safeRawName}">${info.safeRawName}</span>
              </div>
            </div>
            <div class="acc-file-btns">
              ${info.isJsonBackup ? `<button type="button" class="acc-file-act-btn restore" data-action="restore" data-id="${safeId}" title="Restore backup snapshot">
                <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><polyline points="3 3 3 8 8 8"/></svg>
                <span>Restore</span>
              </button>` : ''}
              ${info.isImage ? `<button type="button" class="acc-file-act-btn avatar-btn" data-action="set-avatar" data-id="${safeId}" title="Set this image as your profile avatar">
                <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                <span>Avatar</span>
              </button>` : ''}
              ${info.isImage ? `<button type="button" class="acc-file-act-btn" data-action="preview" data-id="${safeId}" title="View full image">
                <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
                <span>View</span>
              </button>` : ''}
              <button type="button" class="acc-file-act-btn" data-action="download" data-id="${safeId}" title="Download file to computer">
                <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
              </button>
              <button type="button" class="acc-file-act-btn danger" data-action="delete" data-id="${safeId}" title="Delete permanently from cloud">
                <svg class="pk-icon" width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
              </button>
            </div>
          </div>`;
        })
        .join('');

      // Asynchronously fetch & render image thumbnails
      files.forEach(async (f: any) => {
        const info = formatCloudFileInfo(f);
        if (!info.isImage) return;

        let cached = cloudThumbnailCache.get(f.id);
        if (!cached) {
          const dlRes = await window.PKCloudSync.downloadUserFile(f);
          if (dlRes.ok && dlRes.blob) {
            const blobUrl = URL.createObjectURL(dlRes.blob);
            cached = { blob: dlRes.blob, blobUrl };
            cloudThumbnailCache.set(f.id, cached);
          }
        }

        if (cached && cached.blobUrl) {
          const thumbWrap = listEl.querySelector(`.acc-file-thumb-wrap[data-thumb-id="${f.id}"]`);
          if (thumbWrap) {
            thumbWrap.innerHTML = `<img src="${cached.blobUrl}" class="acc-file-thumb" alt="${info.safeTitle}">`;
            (thumbWrap as any).onclick = () => openCloudImageLightbox(f, cached.blobUrl);
          }
        }
      });

      // Hook up card buttons
      listEl.querySelectorAll('.acc-file-act-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const action = (btn as any).dataset.action;
          const fileId = (btn as any).dataset.id;
          const fileRecord = files.find((item: any) => item.id === fileId);
          if (!fileRecord) return;

          if (action === 'restore') {
            const confirmed = typeof templeConfirm === 'function'
              ? await templeConfirm(
                  `Restore cloud snapshot "${fileRecord.file_name}" and merge it with your current progress and settings?`,
                  { title: 'Restore Cloud Snapshot?', confirmLabel: 'Restore Snapshot' }
                )
              : confirm(`Restore cloud snapshot "${fileRecord.file_name}"?`);
            if (!confirmed) return;
            (btn as any).disabled = true;
            const restoreRes = await window.PKCloudSync.restoreCloudBackupSnapshot(fileRecord.id);
            (btn as any).disabled = false;
            if (!restoreRes.ok) {
              if (typeof showToast === 'function') showToast(pkIcon('zap', 18), 'Restore failed', restoreRes.error);
              return;
            }
            if (typeof showToast === 'function') {
              showToast(pkIcon('check', 18), 'Snapshot Restored', 'Reloading your synchronized workspace...');
            }
            setTimeout(() => location.reload(), 500);
          } else if (action === 'preview') {
            let cached = cloudThumbnailCache.get(fileRecord.id);
            if (!cached) {
              (btn as any).disabled = true;
              const dlRes = await window.PKCloudSync.downloadUserFile(fileRecord);
              (btn as any).disabled = false;
              if (dlRes.ok && dlRes.blob) {
                const blobUrl = URL.createObjectURL(dlRes.blob);
                cached = { blob: dlRes.blob, blobUrl };
                cloudThumbnailCache.set(fileRecord.id, cached);
              }
            }
            if (cached && cached.blobUrl) {
              openCloudImageLightbox(fileRecord, cached.blobUrl);
            }
          } else if (action === 'set-avatar') {
            let cached = cloudThumbnailCache.get(fileRecord.id);
            if (!cached) {
              (btn as any).disabled = true;
              const dlRes = await window.PKCloudSync.downloadUserFile(fileRecord);
              (btn as any).disabled = false;
              if (dlRes.ok && dlRes.blob) {
                const blobUrl = URL.createObjectURL(dlRes.blob);
                cached = { blob: dlRes.blob, blobUrl };
                cloudThumbnailCache.set(fileRecord.id, cached);
              }
            }
            if (cached && cached.blob) {
              (btn as any).disabled = true;
              await applyFileAsProfileAvatar(fileRecord, cached.blob);
              (btn as any).disabled = false;
            }
          } else if (action === 'download') {
            (btn as any).disabled = true;
            let blob = cloudThumbnailCache.get(fileRecord.id)?.blob;
            if (!blob) {
              const dlRes = await window.PKCloudSync.downloadUserFile(fileRecord);
              if (dlRes.ok && dlRes.blob) blob = dlRes.blob;
            }
            (btn as any).disabled = false;
            if (!blob) {
              if (typeof showToast === 'function') showToast(pkIcon('zap', 18), 'Download failed', 'Could not download file.');
              return;
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = fileRecord.file_name || 'cloud-file';
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          } else if (action === 'delete') {
            const confirmed = typeof templeConfirm === 'function'
              ? await templeConfirm(
                  `Permanently delete "${fileRecord.file_name}" from your private cloud storage?`,
                  { title: 'Delete Cloud File?', danger: true, confirmLabel: 'Delete' }
                )
              : confirm(`Delete "${fileRecord.file_name}"?`);
            if (!confirmed) return;
            (btn as any).disabled = true;
            const delRes = await window.PKCloudSync.deleteUserFile(fileRecord.id);
            if (!delRes.ok) {
              (btn as any).disabled = false;
              if (typeof showToast === 'function') showToast(pkIcon('zap', 18), 'Delete failed', delRes.error || 'Could not delete file.');
              return;
            }
            cloudThumbnailCache.delete(fileRecord.id);
            await refreshCloudFilesList();
          }
        });
      });
    } finally {
      if (refreshBtn) refreshBtn.classList.remove('is-spinning');
    }
  }

  /* ---------- Account Segmented Tabs Switcher ---------- */
  function switchAccountTab(targetBtn: any) {
    const tabs = [
      { btn: document.getElementById('accTabBtnOverview'), pane: document.getElementById('accSectionOverview') },
      { btn: document.getElementById('accTabBtnVault'), pane: document.getElementById('accSectionVault') },
      { btn: document.getElementById('accTabBtnSecurity'), pane: document.getElementById('accSectionSecurity') }
    ];
    tabs.forEach(({ btn, pane }) => {
      if (!btn || !pane) return;
      const isMatch = btn === targetBtn;
      btn.classList.toggle('active', isMatch);
      btn.setAttribute('aria-selected', isMatch ? 'true' : 'false');
      pane.hidden = !isMatch;
    });
    if (targetBtn && targetBtn.id === 'accTabBtnVault') {
      refreshCloudFilesList();
    }
  }

  ['accTabBtnOverview', 'accTabBtnVault', 'accTabBtnSecurity'].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => switchAccountTab(btn));
    }
  });

  function populateAccountPanel(user: any) {
    (document.getElementById('authAccountName') as any).textContent = user.username;
    (document.getElementById('authAccountEmail') as any).textContent = user.email;
    (document.getElementById('authAccountJoined') as any).textContent = formatJoinDate(user.createdAt);
    const accAv = document.getElementById('authAccountAvatar');
    const accImg = document.createElement('img');
    accImg.src = user.avatar || window.DEFAULT_AVATAR;
    accImg.alt = '';
    (accAv as any).textContent = '';
    (accAv as any).appendChild(accImg);

    updateSyncStatusUI();
    refreshCloudFilesList();
    const overviewTabBtn = document.getElementById('accTabBtnOverview');
    if (overviewTabBtn) switchAccountTab(overviewTabBtn);

    const snap = typeof window.getAccountSnapshot === 'function' ? window.getAccountSnapshot() : null;
    const grid = document.getElementById('accountStatsGrid');
    const rankLabel = document.getElementById('authAccountRank');
    const xpFill = document.getElementById('accXpFill');
    const xpLabel = document.getElementById('accXpLabel');

    if (snap) {
      const rank = rankForCount(snap.lessonsMastered, snap.totalLessons);
      (rankLabel as any).textContent = rank.name;
      if (rank.next) {
        const span = rank.next.min - (ACCOUNT_RANKS.find((r) => r.name === rank.name)?.min || 0);
        const into = snap.lessonsMastered - (ACCOUNT_RANKS.find((r) => r.name === rank.name)?.min || 0);
        const pct = span > 0 ? Math.max(4, Math.min(100, Math.round((into / span) * 100))) : 100;
        (xpFill as any).style.width = pct + '%';
        (xpLabel as any).innerHTML = `${snap.lessonsMastered} mastered — <b>${rank.next.min - snap.lessonsMastered}</b> more to ${rank.next.name}`;
      } else {
        (xpFill as any).style.width = '100%';
        (xpLabel as any).textContent = `${snap.lessonsMastered} lessons mastered — top rank reached`;
      }

      const tiles = [
        [pkIcon('scroll', 16), snap.lessonsMastered + '/' + snap.totalLessons, 'Lessons Mastered'],
        [pkIcon('zap', 16), snap.bestWpm, 'Best WPM'],
        [pkIcon('flame', 16), snap.streak, 'Day Streak'],
        [pkIcon('castle', 16), snap.trialBest, 'Temple Trial Best'],
        [pkIcon('flag', 16), snap.raceBestWpm, 'Race Best WPM'],
        [pkIcon('target', 16), snap.accuracy + '%', 'Avg Accuracy'],
        [pkIcon('edit', 16), snap.totalChars, 'Total Characters'],
        [pkIcon('timer', 16), snap.practiceMinutes + 'm', 'Practice Time'],
        [pkIcon('calendar', 16), snap.daysPracticed, 'Days Practiced']
      ];
      (grid as any).innerHTML = tiles
        .map(
          ([icon, val, label], i) =>
            `<div class="stat-tile" style="animation-delay:${i * 45}ms">
          <div class="stat-tile-icon">${icon}</div>
          <div class="stat-tile-val">${val}</div>
          <div class="stat-tile-label">${label}</div>
        </div>`
        )
        .join('');
    } else {
      (rankLabel as any).textContent = 'Novice Scribe';
      (xpFill as any).style.width = '4%';
      (xpLabel as any).textContent = 'Start a lesson to begin earning rank';
      (grid as any).innerHTML = '';
    }
  }

  async function openAccountModal() {
    (authModal as any).hidden = false;
    updateConfigBanner();
    const user = await AuthProvider.getCurrentUser();
    if (user) {
      populateAccountPanel(user);
      showAuthPanel(accountPanel, 'Your Account');
    } else {
      showAuthPanel(signInForm, 'Sign In');
    }
    (authCloseBtn as any).focus();
  }

  /* ---------- Avatar Upload (Local + Private Cloud Storage) ---------- */
  const accAvatarEditBtn = document.getElementById('accAvatarEditBtn');
  const accAvatarInput = document.getElementById('accAvatarInput');
  if (accAvatarEditBtn && accAvatarInput) {
    accAvatarEditBtn.addEventListener('click', () => accAvatarInput.click());
    accAvatarInput.addEventListener('change', () => {
      const file = (accAvatarInput as any).files && (accAvatarInput as any).files[0];
      if (!file) return;
      const img = new Image();
      const reader = new FileReader();
      reader.onload = () => {
        img.onload = async () => {
          const size = 160;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          const scale = Math.max(size / img.width, size / img.height);
          const w = img.width * scale;
          const h = img.height * scale;
          (ctx as any).drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          canvas.toBlob(async (blob) => {
            const result = await AuthProvider.updateAvatar({ avatarDataUrl: dataUrl, fileBlob: blob });
            if (result.ok) {
              const accAv = document.getElementById('authAccountAvatar');
              (accAv as any).textContent = '';
              const accImg = document.createElement('img');
              accImg.src = dataUrl;
              accImg.alt = '';
              (accAv as any).appendChild(accImg);
              await refreshAuthButtonState();
              await refreshCloudFilesList();
            }
          }, 'image/jpeg', 0.85);
        };
        img.src = String(reader.result || '');
      };
      reader.readAsDataURL(file);
      (accAvatarInput as any).value = '';
    });
  }

  /* ---------- Account Panel Cloud Sync & File Buttons ---------- */
  const accSyncNowBtn = document.getElementById('accSyncNowBtn');
  if (accSyncNowBtn) {
    accSyncNowBtn.addEventListener('click', async () => {
      if (!window.PKCloudSync) return;
      (accSyncNowBtn as any).disabled = true;
      const syncResult = await window.PKCloudSync.syncAllNow();
      (accSyncNowBtn as any).disabled = false;
      const user = await AuthProvider.getCurrentUser();
      if (user) populateAccountPanel(user);

      if (syncResult && syncResult.localMode) {
        if (typeof showToast === 'function') {
          showToast(
            pkIcon('check', 18),
            'Local Storage Saved',
            'Progress is saved on this device. Use Export & Import to transfer across devices.'
          );
        }
      } else if (syncResult && syncResult.ok) {
        if (typeof showToast === 'function') {
          showToast(pkIcon('check', 18), 'Cloud Synced', 'All progress and settings are up to date in the cloud.');
        }
      }
    });
  }

  const accExportSyncBtn = document.getElementById('accExportSyncBtn');
  if (accExportSyncBtn) {
    accExportSyncBtn.addEventListener('click', () => {
      if (typeof window.PKExportBackup === 'function') {
        window.PKExportBackup();
      }
    });
  }

  const accImportSyncBtn = document.getElementById('accImportSyncBtn');
  if (accImportSyncBtn) {
    accImportSyncBtn.addEventListener('click', () => {
      if (typeof window.PKImportBackup === 'function') {
        window.PKImportBackup();
      } else {
        const input = document.getElementById('importProgressInput');
        if (input) input.click();
      }
    });
  }

  const accCreateCloudBackupBtn = document.getElementById('accCreateCloudBackupBtn');
  if (accCreateCloudBackupBtn) {
    accCreateCloudBackupBtn.addEventListener('click', async () => {
      if (!window.PKCloudSync) return;
      (accCreateCloudBackupBtn as any).disabled = true;
      const res = await window.PKCloudSync.createCloudBackupSnapshot();
      (accCreateCloudBackupBtn as any).disabled = false;
      if (!res.ok) {
        if (typeof showToast === 'function') showToast(pkIcon('zap', 18), 'Snapshot Failed', res.error || 'Could not save snapshot.');
        return;
      }
      if (typeof showToast === 'function') {
        showToast(pkIcon('check', 18), 'Cloud Snapshot Saved', 'Encrypted backup stored in your private user-files bucket.');
      }
      await refreshCloudFilesList();
    });
  }

  const accUploadCloudFileBtn = document.getElementById('accUploadCloudFileBtn');
  const accUploadCloudFileInput =
    document.getElementById('accCloudFileInput') ||
    document.getElementById('accUploadCloudFileInput');
  if (accUploadCloudFileBtn && accUploadCloudFileInput) {
    accUploadCloudFileBtn.addEventListener('click', () => accUploadCloudFileInput.click());
    accUploadCloudFileInput.addEventListener('change', async () => {
      const file = (accUploadCloudFileInput as any).files && (accUploadCloudFileInput as any).files[0];
      (accUploadCloudFileInput as any).value = '';
      if (!file || !window.PKCloudSync) return;
      (accUploadCloudFileBtn as any).disabled = true;
      const res = await window.PKCloudSync.uploadUserFile(file, { category: 'personal' });
      (accUploadCloudFileBtn as any).disabled = false;
      if (!res.ok) {
        if (typeof showToast === 'function') showToast(pkIcon('zap', 18), 'Upload Failed', res.error || 'Could not upload file.');
        return;
      }
      if (typeof showToast === 'function') {
        showToast(pkIcon('check', 18), 'File Saved', `"${file.name}" saved to your personal files.`);
      }
      await refreshCloudFilesList();
    });
  }

  const accRefreshCloudFilesBtn = document.getElementById('accRefreshCloudFilesBtn');
  if (accRefreshCloudFilesBtn) {
    accRefreshCloudFilesBtn.addEventListener('click', () => refreshCloudFilesList());
  }

  // Cloud Vault Drag-and-Drop file upload
  const accVaultChassis = document.getElementById('accountCloudFilesSection');
  if (accVaultChassis) {
    accVaultChassis.addEventListener('dragover', (e) => {
      e.preventDefault();
      accVaultChassis.classList.add('drag-active');
    });
    accVaultChassis.addEventListener('dragleave', (e) => {
      if (!accVaultChassis.contains(e.relatedTarget as Node | null)) {
        accVaultChassis.classList.remove('drag-active');
      }
    });
    accVaultChassis.addEventListener('drop', async (e) => {
      e.preventDefault();
      accVaultChassis.classList.remove('drag-active');
      if (!e.dataTransfer || !e.dataTransfer.files || !e.dataTransfer.files.length) return;
      const file = e.dataTransfer.files[0];
      if (!file || !window.PKCloudSync) return;
      if (typeof showToast === 'function') {
        showToast(pkIcon('upload', 18), 'Uploading File', `Uploading "${file.name}" to private Cloud Vault...`);
      }
      const res = await window.PKCloudSync.uploadUserFile(file, { category: 'personal' });
      if (!res.ok) {
        if (typeof showToast === 'function') showToast(pkIcon('zap', 18), 'Upload Failed', res.error || 'Could not upload file.');
        return;
      }
      if (typeof showToast === 'function') {
        showToast(pkIcon('check', 18), 'File Stored in Vault', `"${file.name}" saved to your personal vault.`);
      }
      await refreshCloudFilesList();
    });
  }

  // Cloud Vault Lightbox Modal Handlers
  const accLightboxModal = document.getElementById('accImageLightboxModal');
  const accLightboxCloseBtn = document.getElementById('accLightboxCloseBtn');
  const accLightboxDoneBtn = document.getElementById('accLightboxDoneBtn');
  const accLightboxDownloadBtn = document.getElementById('accLightboxDownloadBtn');
  const accLightboxSetAvatarBtn = document.getElementById('accLightboxSetAvatarBtn');

  if (accLightboxCloseBtn) accLightboxCloseBtn.addEventListener('click', closeCloudImageLightbox);
  if (accLightboxDoneBtn) accLightboxDoneBtn.addEventListener('click', closeCloudImageLightbox);
  if (accLightboxModal) {
    accLightboxModal.addEventListener('click', (e) => {
      if (e.target === accLightboxModal) closeCloudImageLightbox();
    });
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !accLightboxModal.hidden) {
        closeCloudImageLightbox();
      }
    });
  }
  if (accLightboxDownloadBtn) {
    accLightboxDownloadBtn.addEventListener('click', () => {
      if (!activeLightboxItem || !activeLightboxItem.blobUrl || !activeLightboxItem.fileRecord) return;
      const a = document.createElement('a');
      a.href = activeLightboxItem.blobUrl;
      a.download = activeLightboxItem.fileRecord.file_name || 'cloud-image';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    });
  }
  if (accLightboxSetAvatarBtn) {
    accLightboxSetAvatarBtn.addEventListener('click', async () => {
      if (!activeLightboxItem || !activeLightboxItem.fileRecord) return;
      const cached = cloudThumbnailCache.get(activeLightboxItem.fileRecord.id);
      if (cached && cached.blob) {
        (accLightboxSetAvatarBtn as any).disabled = true;
        await applyFileAsProfileAvatar(activeLightboxItem.fileRecord, cached.blob);
        (accLightboxSetAvatarBtn as any).disabled = false;
        closeCloudImageLightbox();
      }
    });
  }


  const accChangePasswordBtn = document.getElementById('accChangePasswordBtn');
  if (accChangePasswordBtn && recoveryForm) {
    accChangePasswordBtn.addEventListener('click', () => {
      showAuthPanel(recoveryForm, 'Update Password');
    });
  }

  const recoveryCancelBtn = document.getElementById('recoveryCancelBtn');
  if (recoveryCancelBtn) {
    recoveryCancelBtn.addEventListener('click', async () => {
      const user = await AuthProvider.getCurrentUser();
      if (user) {
        showAuthPanel(accountPanel, 'Your Account');
      } else {
        showAuthPanel(signInForm, 'Sign In');
      }
    });
  }

  const deleteAccountBtn = document.getElementById('deleteAccountBtn');
  if (deleteAccountBtn) {
    deleteAccountBtn.addEventListener('click', async () => {
      const user = await AuthProvider.getCurrentUser();
      if (!user) return;
      const confirmed = typeof templeConfirm === 'function'
        ? await templeConfirm(
            `Permanently delete your account (${user.email}) and erase all saved progress, settings, and personal files? This action cannot be undone.`,
            { title: 'Delete Your Account?', danger: true, confirmLabel: 'Yes, Delete My Account' }
          )
        : confirm(`Permanently delete your account (${user.email}) and all saved data?`);
      if (!confirmed) return;

      (deleteAccountBtn as any).disabled = true;
      let res = { ok: false, error: 'Could not delete account. Please try again.' };
      if (window.PKCloudSync && typeof window.PKCloudSync.deleteAccountAndCloudData === 'function') {
        res = await window.PKCloudSync.deleteAccountAndCloudData();
      }
      (deleteAccountBtn as any).disabled = false;

      if (!res.ok) {
        if (typeof showToast === 'function') {
          showToast(pkIcon('zap', 18), 'Could Not Delete Account', res.error || 'Please try again.');
        }
        return;
      }

      AccountProgress.clearAccountSnapshot(user.id);
      AccountProgress.clearAccountSnapshot(user.email);
      AccountProgress.clearLiveProgressKeys();

      try {
        sessionStorage.setItem(
          'khmerPostAuthToast',
          JSON.stringify({
            icon: pkIcon('check', 18),
            title: 'Account Deleted',
            sub: 'Your account and saved data have been permanently removed.'
          })
        );
      } catch (e) {}
      location.reload();
    });
  }

  const accountViewStatsBtn = document.getElementById('accountViewStatsBtn');
  if (accountViewStatsBtn) {
    accountViewStatsBtn.addEventListener('click', () => {
      authModal.hidden = true;
      const btn = document.getElementById('statsOpenBtn');
      if (btn) btn.click();
    });
  }
  const accountSettingsBtn = document.getElementById('accountSettingsBtn');
  if (accountSettingsBtn) {
    accountSettingsBtn.addEventListener('click', () => {
      authModal.hidden = true;
      const btn = document.getElementById('settingsOpenBtn');
      if (btn) btn.click();
    });
  }

  if (authOpenBtn) authOpenBtn.addEventListener('click', openAccountModal);
  if (authAccountChip) authAccountChip.addEventListener('click', openAccountModal);
  if (cloudSyncStatusBadge) {
    cloudSyncStatusBadge.addEventListener('click', openAccountModal);
  }

  function closeAuthModal() {
    closeModalAnimated(authModal);
  }
  if (authCloseBtn) authCloseBtn.addEventListener('click', closeAuthModal);
  if (authModal) {
    authModal.addEventListener('click', (e) => {
      if (e.target === authModal) closeAuthModal();
    });
    authModal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeAuthModal();
    });
  }

  const gotoSignUpBtn = document.getElementById('gotoSignUpBtn');
  if (gotoSignUpBtn) gotoSignUpBtn.addEventListener('click', () => showAuthPanel(signUpForm, 'Sign Up'));
  const gotoSignInBtn = document.getElementById('gotoSignInBtn');
  if (gotoSignInBtn) gotoSignInBtn.addEventListener('click', () => showAuthPanel(signInForm, 'Sign In'));
  const forgotPasswordLink = document.getElementById('forgotPasswordLink');
  if (forgotPasswordLink) forgotPasswordLink.addEventListener('click', () => showAuthPanel(forgotForm, 'Reset Password'));
  const backToSignInBtn = document.getElementById('backToSignInBtn');
  if (backToSignInBtn) backToSignInBtn.addEventListener('click', () => showAuthPanel(signInForm, 'Sign In'));

  const verifyBackToSignInBtn = document.getElementById('verifyBackToSignInBtn');
  if (verifyBackToSignInBtn) {
    verifyBackToSignInBtn.addEventListener('click', () => showAuthPanel(signInForm, 'Sign In'));
  }

  const resendVerifyEmailBtn = document.getElementById('resendVerifyEmailBtn');
  if (resendVerifyEmailBtn) {
    resendVerifyEmailBtn.addEventListener('click', async () => {
      const noteEl = document.getElementById('verifyEmailNote') || document.getElementById('verifyEmailResendNote');
      if (!pendingVerifyEmail) return;
      setSubmitLoading(resendVerifyEmailBtn, true);
      const res = await AuthProvider.resendVerificationEmail({ email: pendingVerifyEmail });
      setSubmitLoading(resendVerifyEmailBtn, false);
      if (noteEl) {
        noteEl.hidden = false;
        noteEl.textContent = res.ok
          ? `Verification link resent to ${pendingVerifyEmail}. Check your inbox and spam folder.`
          : res.error || 'Could not resend verification email.';
      }
    });
  }

  /* ---------- Sign In Submit ---------- */
  signInForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const identifierEl = document.getElementById('signInIdentifier');
    const passwordEl = document.getElementById('signInPassword');
    const identifierErr = document.getElementById('signInIdentifierError');
    const passwordErr = document.getElementById('signInPasswordError');
    const formErr = document.getElementById('signInFormError');
    clearFieldError(identifierEl, identifierErr);
    clearFieldError(passwordEl, passwordErr);
    setFormError(formErr, '');

    let valid = true;
    const rawIdentifier = (identifierEl as any).value.trim();
    if (!rawIdentifier) {
      setFieldError(identifierEl, identifierErr, 'Please enter your email or username.');
      valid = false;
    } else if (rawIdentifier.includes('@') && !EMAIL_RE.test(rawIdentifier)) {
      setFieldError(identifierEl, identifierErr, 'Please enter a valid email address.');
      valid = false;
    } else if (rawIdentifier.length < 2) {
      setFieldError(identifierEl, identifierErr, 'Please enter a valid email or username.');
      valid = false;
    }
    if (!(passwordEl as any).value) {
      setFieldError(passwordEl, passwordErr, 'Please enter your password.');
      valid = false;
    }
    if (!valid) {
      shakeForm(signInForm);
      return;
    }

    const submitBtn = document.getElementById('signInSubmitBtn');
    setSubmitLoading(submitBtn, true);
    const result = await AuthProvider.signIn({
      email: rawIdentifier,
      identifier: rawIdentifier,
      password: (passwordEl as any).value
    });
    (passwordEl as any).value = '';
    setSubmitLoading(submitBtn, false);

    if (!result.ok) {
      if (result.code === 'EMAIL_NOT_CONFIRMED' && verifyEmailPanel) {
        pendingVerifyEmail = rawIdentifier;
        const addrEl = document.getElementById('verifyEmailTarget') || document.getElementById('verifyEmailAddress');
        if (addrEl) addrEl.textContent = rawIdentifier;
        showAuthPanel(verifyEmailPanel, 'Verify Your Email');
        return;
      }
      setFormError(formErr, result.error || 'Incorrect email or password. Please try again.');
      shakeForm(signInForm);
      return;
    }

    await flashSuccess(submitBtn, 'Success!');
    AccountProgress.restore((result.user as any).id || (result.user as any).email);
    if (window.PKCloudSync && typeof window.PKCloudSync.reconcileOnSignIn === 'function') {
      await window.PKCloudSync.reconcileOnSignIn(result.rawUser || result.user);
    }

    try {
      sessionStorage.setItem(
        'khmerPostAuthToast',
        JSON.stringify({
          icon: pkIcon('check', 18),
          title: 'Signed In',
          sub: `Welcome back, ${(result.user as any).username}!`
        })
      );
    } catch (err) {}
    location.reload();
  });

  /* ---------- Sign Up Submit ---------- */
  signUpForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const usernameEl = document.getElementById('signUpUsername');
    const emailEl = document.getElementById('signUpEmail');
    const passwordEl = document.getElementById('signUpPassword');
    const confirmEl = document.getElementById('signUpConfirmPassword');
    const termsEl = document.getElementById('signUpTerms');
    const usernameErr = document.getElementById('signUpUsernameError');
    const emailErr = document.getElementById('signUpEmailError');
    const passwordErr = document.getElementById('signUpPasswordError');
    const confirmErr = document.getElementById('signUpConfirmError');
    const termsErr = document.getElementById('signUpTermsError');
    const formErr = document.getElementById('signUpFormError');

    [usernameEl, emailEl, passwordEl, confirmEl].forEach((el, i) =>
      clearFieldError(el, [usernameErr, emailErr, passwordErr, confirmErr][i])
    );
    (termsErr as any).textContent = '';
    setFormError(formErr, '');

    let valid = true;
    const username = (usernameEl as any).value.trim();
    if (username.length < 2) {
      setFieldError(usernameEl, usernameErr, 'Display name must be at least 2 characters.');
      valid = false;
    } else if (!/^[A-Za-z0-9_\-\s\u1780-\u17FF]+$/.test(username)) {
      setFieldError(usernameEl, usernameErr, 'Use only letters, numbers, spaces, hyphens, and underscores.');
      valid = false;
    }

    const email = (emailEl as any).value.trim();
    const emailCheck = checkEmailQuality(email);
    if (!emailCheck.ok) {
      setFieldError(emailEl, emailErr, emailCheck.reason);
      valid = false;
    }

    const password = (passwordEl as any).value;
    if (password.length < 8) {
      setFieldError(passwordEl, passwordErr, 'Password must be at least 8 characters.');
      valid = false;
    }

    if ((confirmEl as any).value !== password || !(confirmEl as any).value) {
      setFieldError(confirmEl, confirmErr, 'Passwords do not match.');
      valid = false;
    }

    if (!(termsEl as any).checked) {
      (termsErr as any).textContent = 'Please agree to the Terms & Conditions to continue.';
      valid = false;
    }

    if (!valid) {
      shakeForm(signUpForm);
      return;
    }

    const submitBtn = document.getElementById('signUpSubmitBtn');
    setSubmitLoading(submitBtn, true);
    const result = await AuthProvider.signUp({ username, email, password });
    (passwordEl as any).value = '';
    (confirmEl as any).value = '';
    setSubmitLoading(submitBtn, false);

    if (!result.ok) {
      setFormError(formErr, result.error || 'Could not create account. Please try again.');
      shakeForm(signUpForm);
      return;
    }

    (signUpForm as any).reset();
    updateStrengthUI(0);

    if (result.confirmationRequired && verifyEmailPanel) {
      pendingVerifyEmail = result.email;
      const addrEl = document.getElementById('verifyEmailTarget') || document.getElementById('verifyEmailAddress');
      if (addrEl) addrEl.textContent = result.email;
      const noteEl = document.getElementById('verifyEmailNote') || document.getElementById('verifyEmailResendNote');
      if (noteEl) noteEl.hidden = true;
      showAuthPanel(verifyEmailPanel, 'Check Your Email');
      return;
    }

    await flashSuccess(submitBtn, 'Welcome!');
    AccountProgress.restore((result.user as any).id || (result.user as any).email);
    if (window.PKCloudSync && typeof window.PKCloudSync.reconcileOnSignIn === 'function' && result.user) {
      await window.PKCloudSync.reconcileOnSignIn({ id: result.user.id, email: result.user.email });
    }
    try {
      sessionStorage.setItem(
        'khmerPostAuthToast',
        JSON.stringify({
          icon: pkIcon('star', 18),
          title: 'Welcome!',
          sub: `Signed in as ${(result.user as any).username}. Happy typing!`
        })
      );
    } catch (err) {}
    authModal.hidden = true;
    location.reload();
  });

  /* ---------- Forgot Password Submit ---------- */
  (forgotForm as any).addEventListener('submit', async (e: any) => {
    e.preventDefault();
    const emailEl = document.getElementById('forgotEmail');
    const emailErr = document.getElementById('forgotEmailError');
    const formErr = document.getElementById('forgotFormError');
    const noteEl = document.getElementById('forgotFormNote');
    clearFieldError(emailEl, emailErr);
    setFormError(formErr, '');
    (noteEl as any).hidden = true;

    const forgotEmailCheck = checkEmailQuality((emailEl as any).value.trim());
    if (!forgotEmailCheck.ok) {
      setFieldError(emailEl, emailErr, forgotEmailCheck.reason);
      return;
    }

    const submitBtn = document.getElementById('forgotSubmitBtn');
    setSubmitLoading(submitBtn, true);
    const res = await AuthProvider.requestPasswordReset({ email: (emailEl as any).value.trim() });
    setSubmitLoading(submitBtn, false);

    if (!res.ok) {
      setFormError(formErr, res.error || 'No account found with that email address.');
      shakeForm(forgotForm);
      return;
    }

    (forgotForm as any).reset();
    if (res.localDirectReset && recoveryForm) {
      showAuthPanel(recoveryForm, 'Set New Password');
      return;
    }

    (noteEl as any).hidden = false;
    (noteEl as any).textContent =
      'We sent a password reset link to your email address. Click the link in your email to set a new password.';
  });

  /* ---------- Password Recovery / Update Password Submit ---------- */
  if (recoveryForm) {
    recoveryForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPwEl = document.getElementById('recoveryNewPassword');
      const confirmPwEl = document.getElementById('recoveryConfirmPassword');
      const newPwErr = document.getElementById('recoveryNewPasswordError');
      const confirmPwErr =
        document.getElementById('recoveryConfirmPasswordError') ||
        document.getElementById('recoveryConfirmError');
      const formErr = document.getElementById('recoveryFormError');
      const noteEl = document.getElementById('recoveryFormNote');

      clearFieldError(newPwEl, newPwErr);
      clearFieldError(confirmPwEl, confirmPwErr);
      setFormError(formErr, '');
      if (noteEl) noteEl.hidden = true;

      let valid = true;
      const newPassword = (newPwEl as any).value;
      if (!newPassword || newPassword.length < 8) {
        setFieldError(newPwEl, newPwErr, 'New password must be at least 8 characters.');
        valid = false;
      }
      if ((confirmPwEl as any).value !== newPassword || !(confirmPwEl as any).value) {
        setFieldError(confirmPwEl, confirmPwErr, 'Passwords do not match.');
        valid = false;
      }
      if (!valid) {
        shakeForm(recoveryForm);
        return;
      }

      const submitBtn = document.getElementById('recoverySubmitBtn');
      setSubmitLoading(submitBtn, true);
      const res = await AuthProvider.updatePassword({ password: newPassword });
      (newPwEl as any).value = '';
      (confirmPwEl as any).value = '';
      setSubmitLoading(submitBtn, false);

      if (!res.ok) {
        setFormError(formErr, res.error || 'Could not update password. Please try again.');
        shakeForm(recoveryForm);
        return;
      }

      await flashSuccess(submitBtn, 'Updated!');
      (recoveryForm as any).reset();
      if (window.history && window.history.replaceState) {
        window.history.replaceState({}, document.title, window.location.pathname + window.location.search);
      }
      if (typeof showToast === 'function') {
        showToast(pkIcon('check', 18), 'Password Updated', 'Your new password has been saved.');
      }
      await refreshAuthButtonState();
      const user = await AuthProvider.getCurrentUser();
      if (user) {
        populateAccountPanel(user);
        showAuthPanel(accountPanel, 'Your Account');
      } else {
        showAuthPanel(signInForm, 'Sign In');
      }
    });
  }

  /* ---------- Sign Out ---------- */
  const signOutBtn = document.getElementById('signOutBtn');
  if (signOutBtn) {
    signOutBtn.addEventListener('click', async () => {
      (signOutBtn as any).disabled = true;

    const outgoingUser = await AuthProvider.getCurrentUser();
    if (window.PKCloudSync && typeof window.PKCloudSync.flushOfflineQueue === 'function') {
      try {
        await window.PKCloudSync.flushOfflineQueue();
      } catch (e) {}
    }
    if (outgoingUser) {
      AccountProgress.snapshotAndClear(outgoingUser.id);
    } else {
      AccountProgress.clearLiveProgressKeys();
    }
    if (window.PKCloudSync && typeof window.PKCloudSync.clearStateOnSignOut === 'function') {
      await window.PKCloudSync.clearStateOnSignOut();
    }
    await AuthProvider.signOut();

    try {
      sessionStorage.setItem(
        'khmerPostAuthToast',
        JSON.stringify({
          icon: pkIcon('user', 18),
          title: 'Signed Out',
          sub: 'Your progress is safely synced to the cloud.'
        })
      );
    } catch (e) {}
    location.reload();
    });
  }

  /* ---------- Terms & Conditions Modal ---------- */
  const termsModal = document.getElementById('termsModal');
  const termsCloseBtn = document.getElementById('termsCloseBtn');
  const termsAckBtn = document.getElementById('termsAckBtn');
  function openTermsModal() {
    if (termsModal) {
      termsModal.hidden = false;
      if (termsAckBtn) requestAnimationFrame(() => termsAckBtn.focus());
    }
  }
  function closeTermsModal() {
    if (termsModal) closeModalAnimated(termsModal);
  }
  const authTermsLink = document.getElementById('authTermsLink');
  if (authTermsLink) authTermsLink.addEventListener('click', openTermsModal);
  if (termsCloseBtn) termsCloseBtn.addEventListener('click', closeTermsModal);
  if (termsAckBtn) {
    termsAckBtn.addEventListener('click', () => {
      const signUpTerms = document.getElementById('signUpTerms');
      if (signUpTerms) (signUpTerms as any).checked = true;
      closeTermsModal();
    });
  }
  if (termsModal) {
    termsModal.addEventListener('click', (e) => {
      if (e.target === termsModal) closeTermsModal();
    });
    termsModal.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeTermsModal();
    });
  }

  /* ---------- Supabase Auth State Listener & Recovery URL Detection ---------- */
  function checkUrlForRecoveryOrAuthCallback() {
    const hash = String(window.location.hash || '');
    const search = String(window.location.search || '');
    if (hash.includes('type=recovery') || search.includes('type=recovery')) {
      (authModal as any).hidden = false;
      showAuthPanel(recoveryForm, 'Set New Password');
      return true;
    }
    return false;
  }

  async function bootstrapAuthSession() {
    const openedRecovery = checkUrlForRecoveryOrAuthCallback();
    const rawUser = await AuthProvider.getCurrentRawUser();
    if (rawUser && !hasReconciledInitialSession) {
      hasReconciledInitialSession = true;
      AccountProgress.restore(rawUser.id);
      if (window.PKCloudSync && typeof window.PKCloudSync.reconcileOnSignIn === 'function') {
        await window.PKCloudSync.reconcileOnSignIn(rawUser);
      }
    }
    await refreshAuthButtonState();

    const sb = window.PKSupabaseConfig && window.PKSupabaseConfig.getSupabaseClient();
    if (sb && sb.auth && typeof sb.auth.onAuthStateChange === 'function') {
      sb.auth.onAuthStateChange(async (event: any, session: any) => {
        if (event === 'PASSWORD_RECOVERY' && recoveryForm) {
          (authModal as any).hidden = false;
          showAuthPanel(recoveryForm, 'Set New Password');
          return;
        }
        if (event === 'SIGNED_IN' && session && session.user && !hasReconciledInitialSession) {
          hasReconciledInitialSession = true;
          AccountProgress.restore(session.user.id);
          if (window.PKCloudSync && typeof window.PKCloudSync.reconcileOnSignIn === 'function') {
            await window.PKCloudSync.reconcileOnSignIn(session.user);
          }
          await refreshAuthButtonState();
        } else if (event === 'SIGNED_OUT') {
          hasReconciledInitialSession = false;
          await refreshAuthButtonState();
        } else if (event === 'USER_UPDATED') {
          await refreshAuthButtonState();
        }
      });
    }
    void openedRecovery;
  }

  bootstrapAuthSession();

  try {
    const queuedToast = sessionStorage.getItem('khmerPostAuthToast');
    if (queuedToast) {
      sessionStorage.removeItem('khmerPostAuthToast');
      const t = JSON.parse(queuedToast);
      if (typeof showToast === 'function') showToast(t.icon, t.title, t.sub);
    }
  } catch (e) {}

  window.addEventListener('pageshow', () => {
    refreshAuthButtonState();
  });
})();

/* ============================================================
   Settings Modal — Local Export / Import / Reset Progress Actions
   ============================================================ */
function initStorageActions() {
  function exportUnifiedBackup() {
    try {
      const data: Record<string, any> = {};
      Object.keys(localStorage).forEach((k) => {
        if (k.startsWith('khmer') || k.startsWith('pk_') || k.startsWith('kk_')) {
          data[k] = localStorage.getItem(k);
        }
      });

      const settingsSnapshot =
        window.PKCloudSync && typeof window.PKCloudSync.collectLocalSettingsSnapshot === 'function'
          ? window.PKCloudSync.collectLocalSettingsSnapshot()
          : null;

      const lessonProgressSnapshot =
        window.PKCloudSync && typeof window.PKCloudSync.collectLocalLessonProgressMap === 'function'
          ? window.PKCloudSync.collectLocalLessonProgressMap()
          : null;

      let customLessons = null;
      try {
        const rawCustom = localStorage.getItem('khmerCustomLessons_v1');
        if (rawCustom) customLessons = JSON.parse(rawCustom);
      } catch (e) {}

      const backup = {
        app: 'PK Khmer Type',
        version: '2.4.0-beta',
        exportedAt: new Date().toISOString(),
        format: 'pk-unified-backup',
        settings: settingsSnapshot,
        lessonProgress: lessonProgressSnapshot,
        customLessons: customLessons,
        achievements: (function(){ try { return JSON.parse(localStorage.getItem('pk_achievements_v1') || 'null'); } catch(e){ return null; } })(),
        testResults: (function(){ try { return JSON.parse(localStorage.getItem('pk_test_results_v2') || 'null'); } catch(e){ return null; } })(),
        storage: data,
        ...data
      };

      const dateTag = new Date().toISOString().slice(0, 10);
      const fileName = `pk-khmer-backup-${dateTag}.json`;
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      if (typeof showToast === 'function') {
        showToast(pkIcon('check', 18), 'Backup Exported', `Saved all progress and settings to "${fileName}".`);
      }
    } catch (e) {
      if (typeof showToast === 'function') {
        showToast(pkIcon('zap', 18), 'Export Failed', 'Could not export backup file.');
      }
    }
  }

  /* =====================================================================
     PHASE B: CORE RELIABILITY, ROLLBACK SNAPSHOT & STORAGE QUOTA GUARD
     ===================================================================== */
  const PRE_RESTORE_SNAPSHOT_KEY = 'pk_pre_restore_snapshot';

  function createPreRestoreSnapshot(reason = 'backup_import') {
    try {
      const snapshot: Record<string, any> = {};
      const SAFE_PREFIXES = ['khmer', 'pk_', 'kk_'];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k === PRE_RESTORE_SNAPSHOT_KEY) continue;
        if (SAFE_PREFIXES.some((pfx) => k.startsWith(pfx)) || (typeof isProgressKey === 'function' && isProgressKey(k))) {
          snapshot[k] = localStorage.getItem(k);
        }
      }
      const record = {
        app: 'PK Khmer Type',
        format: 'pk_pre_restore_snapshot',
        version: '2.4.0-beta',
        timestamp: new Date().toISOString(),
        reason: String(reason || 'backup_import'),
        keysCount: Object.keys(snapshot).length,
        data: snapshot
      };
      localStorage.setItem(PRE_RESTORE_SNAPSHOT_KEY, JSON.stringify(record));
      updateRollbackButtonVisibility();
      return { ok: true, keysCount: record.keysCount, timestamp: record.timestamp };
    } catch (e: any) {
      console.warn('Could not create pre-restore snapshot:', e);
      return { ok: false, error: e.message };
    }
  }

  function hasPreRestoreSnapshot() {
    try {
      const raw = localStorage.getItem(PRE_RESTORE_SNAPSHOT_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(parsed && parsed.data && typeof parsed.data === 'object' && Object.keys(parsed.data).length > 0);
    } catch (e) {
      return false;
    }
  }

  function getPreRestoreSnapshotInfo() {
    try {
      const raw = localStorage.getItem(PRE_RESTORE_SNAPSHOT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return {
        timestamp: parsed.timestamp || null,
        reason: parsed.reason || 'backup_import',
        keysCount: parsed.keysCount || (parsed.data ? Object.keys(parsed.data).length : 0)
      };
    } catch (e) {
      return null;
    }
  }

  function rollbackPreRestoreSnapshot() {
    try {
      const raw = localStorage.getItem(PRE_RESTORE_SNAPSHOT_KEY);
      if (!raw) throw new Error('No pre-restore snapshot found.');
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.data || typeof parsed.data !== 'object') {
        throw new Error('Pre-restore snapshot data is invalid.');
      }
      const keys = Object.keys(parsed.data);
      if (!keys.length) throw new Error('Pre-restore snapshot is empty.');
      keys.forEach((k) => {
        localStorage.setItem(k, parsed.data[k]);
      });
      return { ok: true, restoredKeysCount: keys.length, timestamp: parsed.timestamp };
    } catch (e: any) {
      console.error('Rollback failed:', e);
      return { ok: false, error: e.message };
    }
  }

  function getStorageQuotaUsage() {
    let totalBytes = 0;
    const details: Record<string, any> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      const val = localStorage.getItem(k);
      const itemBytes = (k ? k.length * 2 : 0) + (val ? val.length * 2 : 0);
      totalBytes += itemBytes;
      if ((k as any).startsWith('khmerProgress') || (k as any).startsWith('pk_progress')) {
        details.progress = (details.progress || 0) + itemBytes;
      } else if ((k as any).startsWith('khmerCustomLessons')) {
        details.customLessons = (details.customLessons || 0) + itemBytes;
      } else if ((k as any).startsWith('khmerTracking') || (k as any).startsWith('khmerReview')) {
        details.telemetry = (details.telemetry || 0) + itemBytes;
      } else if ((k as any).startsWith('pk_adaptive')) {
        details.adaptive = (details.adaptive || 0) + itemBytes;
      } else {
        details.other = (details.other || 0) + itemBytes;
      }
    }
    const MAX_ESTIMATED_BYTES = 5 * 1024 * 1024;
    return {
      usedBytes: totalBytes,
      usedKilobytes: Math.round((totalBytes / 1024) * 10) / 10,
      usedMegabytes: Math.round((totalBytes / (1024 * 1024)) * 100) / 100,
      quotaEstimatedBytes: MAX_ESTIMATED_BYTES,
      usagePercent: Math.min(100, Math.round((totalBytes / MAX_ESTIMATED_BYTES) * 1000) / 10),
      details
    };
  }

  function updateRollbackButtonVisibility() {
    const btn = document.getElementById('rollbackProgressBtn');
    if (btn) {
      if (hasPreRestoreSnapshot()) {
        btn.style.display = 'inline-flex';
        const info = getPreRestoreSnapshotInfo();
        if (info && info.timestamp) {
          const dateStr = new Date(info.timestamp).toLocaleTimeString();
          btn.title = 'Rollback to safety snapshot from ' + dateStr + ' (' + info.keysCount + ' keys)';
        }
      } else {
        btn.style.display = 'none';
      }
    }
  }

  const exportBtn = document.getElementById('exportProgressBtn');
  if (exportBtn) {
    exportBtn.addEventListener('click', exportUnifiedBackup);
  }

  async function handleImportFile(file: any) {
    if (!file) return;
    // DoS guard: reject files exceeding 10MB limit
    if (file.size > 10 * 1024 * 1024) {
      if (typeof showToast === 'function') {
        showToast(pkIcon('zap', 18), 'File Too Large', 'File exceeds the 10MB limit.');
      } else {
        alert('File exceeds the 10MB limit.');
      }
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const rawText = String(reader.result || '');
        const data = JSON.parse(rawText);
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('Invalid backup format');
        }

        const ok = typeof templeConfirm === 'function'
          ? await templeConfirm(
              'This will update your current progress and settings from the backup file.',
              { title: 'Restore backup?', confirmLabel: 'Restore', icon: pkIcon('scroll', 24) }
            )
          : confirm('Restore backup? This will update your current progress and settings.');
        if (!ok) return;
        createPreRestoreSnapshot('backup_import');

        const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
        const SAFE_PREFIXES = ['khmer', 'pk_', 'kk_'];
        let totalBytesImported = 0;
        const MAX_TOTAL_BYTES = 10 * 1024 * 1024; // 10MB max quota

        function safeSetStorage(k: any, val: any) {
          if (FORBIDDEN_KEYS.has(k) || typeof k !== 'string' || k.length > 128) return;
          const matchesPrefix = SAFE_PREFIXES.some((pfx) => k.startsWith(pfx));
          if (!matchesPrefix) return;
          if (typeof val === 'function' || typeof val === 'symbol') return;
          const serialized = typeof val === 'string' ? val : JSON.stringify(val);
          if (typeof serialized === 'string' && serialized.length <= 1024 * 1024) {
            if (totalBytesImported + serialized.length <= MAX_TOTAL_BYTES) {
              totalBytesImported += serialized.length;
              localStorage.setItem(k, serialized);
            }
          }
        }

        // 1. If structured storage dictionary exists:
        if (data.storage && typeof data.storage === 'object' && !Array.isArray(data.storage)) {
          Object.keys(data.storage).forEach((k) => {
            safeSetStorage(k, data.storage[k]);
          });
        }

        // 2. Also check top-level keys for flat backups
        Object.keys(data).forEach((k) => {
          if (k === 'storage' || k === 'settings' || k === 'lessonProgress' || k === 'customLessons') return;
          safeSetStorage(k, data[k]);
        });

        // 3. If structured settings exist, apply via CloudSync helper
        if (data.settings && typeof data.settings === 'object' && !Array.isArray(data.settings)) {
          if (window.PKCloudSync && typeof window.PKCloudSync.applySettingsSnapshotToLocal === 'function') {
            window.PKCloudSync.applySettingsSnapshotToLocal(data.settings);
          } else {
            Object.keys(data.settings).forEach((sk) => {
              if (sk !== '__proto__' && sk !== 'constructor' && sk !== 'prototype') {
                safeSetStorage(sk, data.settings[sk]);
              }
            });
          }
        }

        // 4. If structured lessonProgress exists, apply via CloudSync helper
        if (data.lessonProgress && typeof data.lessonProgress === 'object' && !Array.isArray(data.lessonProgress)) {
          if (window.PKCloudSync && typeof window.PKCloudSync.applyMergedLessonProgressToLocal === 'function') {
            window.PKCloudSync.applyMergedLessonProgressToLocal(data.lessonProgress);
          }
        }

        // 5. If direct course curriculum progress exists (courses map or schemaVersion)
        if (data.courses && typeof data.courses === 'object') {
          safeSetStorage('khmerProgress_v2', data);
          if (window.PK_PROGRESS && typeof window.PK_PROGRESS.importData === 'function') {
            window.PK_PROGRESS.importData(data, { replace: true });
          }
        }

        // 6. If custom lessons list exists
        if (Array.isArray(data.customLessons)) {
          safeSetStorage('khmerCustomLessons_v1', data.customLessons);
        }

        // 6b. If achievements or testResults exist in structured backup
        if (data.achievements) {
          safeSetStorage('pk_achievements_v1', data.achievements);
        }
        if (data.testResults) {
          safeSetStorage('pk_test_results_v2', data.testResults);
        }

        // 7. Re-sync live progress into the active user's AccountProgress store
        try {
          if (window.AuthProvider && typeof window.AuthProvider.getCurrentUser === 'function') {
            const user = await window.AuthProvider.getCurrentUser();
            if (user && AccountProgress) {
              if (user.id) AccountProgress.updateAccountSnapshot(user.id);
              if (user.email) AccountProgress.updateAccountSnapshot(user.email);
            }
          }
        } catch (e) {}

        // 8. Trigger syncAllNow if available
        if (window.PKCloudSync && typeof window.PKCloudSync.syncAllNow === 'function') {
          await window.PKCloudSync.syncAllNow();
        }

        if (typeof showToast === 'function') {
          showToast(pkIcon('check', 18), 'Backup Restored', 'Progress restored successfully! Reloading...');
        }
        setTimeout(() => location.reload(), 600);
      } catch (e) {
        if (typeof showToast === 'function') {
          showToast(pkIcon('zap', 18), 'Import Failed', 'That file could not be read as a valid backup.');
        } else {
          alert('That file could not be read as a valid backup.');
        }
      }
    };
    reader.readAsText(file);
  }

  const importProgressInput = document.getElementById('importProgressInput');
  const importProgressBtn = document.getElementById('importProgressBtn');
  if (importProgressBtn && importProgressInput) {
    importProgressBtn.addEventListener('click', () => importProgressInput.click());
    importProgressInput.addEventListener('change', () => {
      const file = (importProgressInput as any).files && (importProgressInput as any).files[0];
      (importProgressInput as any).value = '';
      if (file) handleImportFile(file);
    });
  }

    const rollbackProgressBtn = document.getElementById('rollbackProgressBtn');
  if (rollbackProgressBtn) {
    updateRollbackButtonVisibility();
    rollbackProgressBtn.addEventListener('click', async () => {
      const info = getPreRestoreSnapshotInfo();
      const timeStr = info && info.timestamp ? new Date(info.timestamp).toLocaleString() : 'before your last import';
      const ok = typeof templeConfirm === 'function'
        ? await templeConfirm(
            'Revert to the safety snapshot taken ' + timeStr + '? This will undo the imported backup.',
            { title: 'Rollback to Previous State?', confirmLabel: 'Rollback Snapshot', icon: pkIcon('refresh', 24) }
          )
        : confirm('Revert to the safety snapshot taken ' + timeStr + '?');
      if (!ok) return;
      const res = rollbackPreRestoreSnapshot();
      if (res.ok) {
        if (typeof showToast === 'function') {
          showToast(pkIcon('check', 18), 'State Restored', 'Restored ' + res.restoredKeysCount + ' items from snapshot.');
        }
        setTimeout(() => location.reload(), 600);
      } else {
        if (typeof showToast === 'function') {
          showToast(pkIcon('zap', 18), 'Rollback Failed', res.error || 'Could not restore snapshot.');
        } else {
          alert('Rollback failed: ' + (res.error || 'Unknown error'));
        }
      }
    });
  }


  /* =====================================================================
     PHASE G: SHARED-PC LOCAL MULTI-LEARNER PROFILE ENGINE
     ===================================================================== */
  const PROFILES_INDEX_KEY = 'pk_local_profiles_v1';
  const PROFILE_STORE_PREFIX = 'pk_profile_store_';

  function listLocalProfiles() {
    try {
      const raw = localStorage.getItem(PROFILES_INDEX_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.profiles)) return parsed.profiles;
      }
    } catch (e) {}
    const defaultList = [{ id: 'default', name: 'Learner 1', createdAt: new Date().toISOString() }];
    try {
      localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify({ activeProfileId: 'default', profiles: defaultList }));
    } catch (e) {}
    return defaultList;
  }

  function getActiveLocalProfile() {
    try {
      const raw = localStorage.getItem(PROFILES_INDEX_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.activeProfileId) {
          const found = (parsed.profiles || []).find((p: any) => p.id === parsed.activeProfileId);
          if (found) return found;
        }
      }
    } catch (e) {}
    return { id: 'default', name: 'Learner 1', createdAt: new Date().toISOString() };
  }

  function createLocalProfile(name: any) {
    if (!name || !name.trim()) return { ok: false, error: 'Profile name is required.' };
    const cleanName = String(name).trim().slice(0, 32);
    const profiles = listLocalProfiles();
    const id = 'prof_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const newProfile = { id, name: cleanName, createdAt: new Date().toISOString() };
    profiles.push(newProfile);
    const activeId = getActiveLocalProfile().id;
    localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify({ activeProfileId: activeId, profiles }));
    return { ok: true, profile: newProfile };
  }

  function saveProfilePartition(profileId: any) {
    if (!profileId) return;
    const partition: Record<string, any> = {};
    const SAFE_PREFIXES = ['khmer', 'pk_', 'kk_'];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k === PROFILES_INDEX_KEY || k.startsWith(PROFILE_STORE_PREFIX) || k === PRE_RESTORE_SNAPSHOT_KEY) continue;
      if (SAFE_PREFIXES.some((pfx) => k.startsWith(pfx)) || (typeof isProgressKey === 'function' && isProgressKey(k))) {
        partition[k] = localStorage.getItem(k);
      }
    }
    localStorage.setItem(PROFILE_STORE_PREFIX + profileId, JSON.stringify(partition));
  }

  function loadProfilePartition(profileId: any) {
    if (!profileId) return;
    try {
      const raw = localStorage.getItem(PROFILE_STORE_PREFIX + profileId);
      if (!raw) return;
      const partition = JSON.parse(raw);
      if (!partition || typeof partition !== 'object') return;
      Object.keys(partition).forEach((k) => {
        localStorage.setItem(k, partition[k]);
      });
    } catch (e) {}
  }

  function switchLocalProfile(targetProfileId: any) {
    const profiles = listLocalProfiles();
    const target = profiles.find((p: any) => p.id === targetProfileId);
    if (!target) return { ok: false, error: 'Profile not found.' };

    const current = getActiveLocalProfile();
    saveProfilePartition(current.id);

    const SAFE_PREFIXES = ['khmer', 'pk_', 'kk_'];
    const keysToRemove: any[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || k === PROFILES_INDEX_KEY || k.startsWith(PROFILE_STORE_PREFIX) || k === PRE_RESTORE_SNAPSHOT_KEY) continue;
      if (SAFE_PREFIXES.some((pfx) => k.startsWith(pfx)) || (typeof isProgressKey === 'function' && isProgressKey(k))) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));

    loadProfilePartition(target.id);
    localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify({ activeProfileId: target.id, profiles }));

    return { ok: true, activeProfile: target };
  }

  function deleteLocalProfile(profileId: any) {
    if (profileId === 'default') return { ok: false, error: 'Cannot delete default profile.' };
    const profiles = listLocalProfiles().filter((p: any) => p.id !== profileId);
    localStorage.removeItem(PROFILE_STORE_PREFIX + profileId);
    const active = getActiveLocalProfile();
    const newActiveId = (active.id === profileId) ? 'default' : active.id;
    localStorage.setItem(PROFILES_INDEX_KEY, JSON.stringify({ activeProfileId: newActiveId, profiles }));
    if (active.id === profileId) {
      loadProfilePartition('default');
    }
    return { ok: true, remainingProfiles: profiles };
  }

  window.PK_STORAGE = {
    listLocalProfiles,
    getActiveLocalProfile,
    createLocalProfile,
    switchLocalProfile,
    deleteLocalProfile,
    createPreRestoreSnapshot,
    hasPreRestoreSnapshot,
    getPreRestoreSnapshotInfo,
    rollbackPreRestoreSnapshot,
    getStorageQuotaUsage,
    exportUnifiedBackup,
    handleImportFile
  };

window.PKExportBackup = exportUnifiedBackup;
  window.PKImportBackup = () => {
    if (importProgressInput) importProgressInput.click();
  };

  /* ---------- Reset Progress ---------- */
  const resetProgressBtn = document.getElementById('resetProgressBtn');
  if (resetProgressBtn) {
    resetProgressBtn.addEventListener('click', async () => {
      const ok = await templeConfirm(
        'This will permanently erase all lesson scores, Temple Trial records, practice statistics, and Adaptive Practice progress.',
        { title: 'Erase all progress?', danger: true, confirmLabel: 'Yes, erase it' }
      );
      if (!ok) return;
      try {
        if (typeof window !== 'undefined') {
          window.__isResettingProgress = true;
          if (typeof window.executeLessonExit === 'function') {
            try {
              window.executeLessonExit();
            } catch (e) {}
          }
          if (typeof window.clearActiveLessonSession === 'function') {
            try {
              window.clearActiveLessonSession();
            } catch (e) {}
          }
        }
        if (
          typeof window !== 'undefined' &&
          window.PK_ADAPTIVE &&
          typeof window.PK_ADAPTIVE.resetAdaptiveState === 'function'
        ) {
          window.PK_ADAPTIVE.resetAdaptiveState();
        }
        if (
          typeof window !== 'undefined' &&
          window.PK_PROGRESS &&
          typeof window.PK_PROGRESS.resetAll === 'function'
        ) {
          window.PK_PROGRESS.resetAll();
        }
        if (
          typeof window !== 'undefined' &&
          window.PK_TRACKER &&
          typeof window.PK_TRACKER.resetAll === 'function'
        ) {
          window.PK_TRACKER.resetAll();
        }
        if (
          typeof window !== 'undefined' &&
          window.PK_REVIEW &&
          typeof window.PK_REVIEW.resetAll === 'function'
        ) {
          window.PK_REVIEW.resetAll();
        }

        // Also clear cloud lesson_progress if signed in
        const sb = window.PKSupabaseConfig && window.PKSupabaseConfig.getSupabaseClient();
        const user = await AuthProvider.getCurrentUser();
        if (user) {
          AccountProgress.clearAccountSnapshot(user.id);
          AccountProgress.clearAccountSnapshot(user.email);
          if (sb) {
            try {
              await sb.from('lesson_progress').delete().eq('user_id', user.id);
            } catch (e) {}
          }
        }

        Object.keys(localStorage).forEach((k) => {
          if (
            (k.startsWith('khmer') || k.startsWith('pk_') || isProgressKey(k)) &&
            k !== 'khmerProfile' &&
            k !== 'khmerAccounts' &&
            k !== 'khmerActiveSession' &&
            k !== 'pk_cloud_owner_user_id'
          ) {
            localStorage.removeItem(k);
          }
        });
      } catch (e) {
        console.error('Reset all progress error:', e);
      }
      location.reload();
    });
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initStorageActions);
} else {
  initStorageActions();
}
