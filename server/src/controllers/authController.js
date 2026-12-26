const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { v4: uuidv4 } = require('uuid');
const db = require('../config/database');

const VALID_ROLES = [
  'super_admin',
  'org_admin',
  'inventory_manager',
  'quality_manager',
  'warehouse_manager',
  'store_keeper',
  'material_team',
  'dtg_team',
  'viewer',
];

const getGoogleClientId = () => (process.env.GOOGLE_CLIENT_ID || '').trim();
const getGoogleAllowedDomains = () =>
  (process.env.GOOGLE_ALLOWED_DOMAINS || '')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);

const isPublicSignupAllowed = () => process.env.ALLOW_PUBLIC_SIGNUP !== 'false';

const getDefaultGoogleRole = () => {
  const configured = (process.env.GOOGLE_DEFAULT_ROLE || 'viewer').trim();
  return VALID_ROLES.includes(configured) ? configured : 'viewer';
};

const generateTokens = (userId) => {
  const accessToken = jwt.sign({ userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
  const refreshToken = jwt.sign({ userId }, process.env.JWT_REFRESH_SECRET, {
    expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  });
  return { accessToken, refreshToken };
};

const sanitizeUser = (user) => {
  if (!user) return null;
  const { password_hash, reset_token, reset_token_expiry, google_sub, ...safe } = user;
  return {
    ...safe,
    has_password: Boolean(password_hash && !String(password_hash).startsWith('!google-only:')),
    google_linked: Boolean(google_sub) || safe.auth_provider === 'google' || safe.auth_provider === 'both',
  };
};

async function issueSession(user, req, action = 'LOGIN') {
  const { accessToken, refreshToken } = generateTokens(user.id);

  await db('refresh_tokens').insert({
    id: uuidv4(),
    user_id: user.id,
    token: refreshToken,
    expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  });

  await db('users')
    .where({ id: user.id })
    .update({ last_login_at: new Date().toISOString() })
    .catch(() => {});

  await db('audit_logs')
    .insert({
      id: uuidv4(),
      org_id: user.org_id,
      user_id: user.id,
      user_name: user.name,
      user_email: user.email,
      action,
      entity_type: 'session',
      ip_address: req.ip,
    })
    .catch(() => {});

  return { accessToken, refreshToken };
}

async function getDefaultOrgId() {
  const org = await db('organizations').orderBy('created_at', 'asc').first();
  if (org) return org.id;

  const id = uuidv4();
  await db('organizations').insert({
    id,
    name: 'SMIMP Industrial Operations',
    industry: 'Manufacturing',
    default_currency: 'INR',
    default_unit: 'pcs',
  });
  return id;
}

async function notifyAdminsNewUser(orgId, newUser, providerLabel) {
  try {
    const admins = await db('users')
      .where({ org_id: orgId, is_active: true })
      .whereIn('role', ['super_admin', 'org_admin'])
      .select('id');

    if (!admins.length) return;
    await db('notifications').insert(
      admins.map((admin) => ({
        id: uuidv4(),
        org_id: orgId,
        user_id: admin.id,
        type: 'user_joined',
        title: `New User Joined (${providerLabel})`,
        body: `${newUser.name} (${newUser.email}) signed up as ${newUser.role.replace('_', ' ')}. Review role permissions in User Management.`,
        entity_type: 'user',
        entity_id: newUser.id,
        is_read: false,
      }))
    );
  } catch (_) {
    // Non-critical notification
  }
}

// ─── Public Auth Config ───────────────────────────────────────────────────────
exports.getConfig = async (req, res) => {
  const googleClientId = getGoogleClientId();
  res.json({
    googleClientId,
    googleAuthEnabled: Boolean(googleClientId),
    publicSignupEnabled: isPublicSignupAllowed(),
    allowedDomains: getGoogleAllowedDomains(),
  });
};

// ─── Email / Password Login ───────────────────────────────────────────────────
exports.login = async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await db('users').where({ email }).first();
    if (!user) return res.status(401).json({ error: 'Invalid email or password' });
    if (!user.is_active) return res.status(403).json({ error: 'Account is deactivated. Contact your administrator.' });

    if (!user.password_hash || String(user.password_hash).startsWith('!google-only:')) {
      return res.status(400).json({
        error: 'This account uses Google Sign-In. Please continue with Google.',
        code: 'GOOGLE_AUTH_REQUIRED',
      });
    }

    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

    const { accessToken, refreshToken } = await issueSession(user, req, 'LOGIN');
    const freshUser = await db('users').where({ id: user.id }).first();
    res.json({ user: sanitizeUser(freshUser), accessToken, refreshToken });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Login failed' });
  }
};

// ─── Self-Service Registration ────────────────────────────────────────────────
exports.register = async (req, res) => {
  try {
    if (!isPublicSignupAllowed()) {
      return res.status(403).json({ error: 'Public registration is disabled. Contact your administrator.' });
    }

    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const department = String(req.body.department || '').trim();

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Full name must be at least 2 characters' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long' });
    }

    const existing = await db('users').where({ email }).first();
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists' });
    }

    const orgId = await getDefaultOrgId();
    const passwordHash = await bcrypt.hash(password, 12);
    const id = uuidv4();
    const role = getDefaultGoogleRole();

    await db('users').insert({
      id,
      org_id: orgId,
      name,
      email,
      password_hash: passwordHash,
      role,
      department: department || 'General',
      auth_provider: 'local',
      is_active: true,
      last_login_at: new Date().toISOString(),
    });

    const user = await db('users').where({ id }).first();
    await notifyAdminsNewUser(orgId, user, 'Email Sign-Up');

    await db('notifications')
      .insert({
        id: uuidv4(),
        org_id: orgId,
        user_id: id,
        type: 'welcome',
        title: 'Welcome to SMIMP',
        body: 'Your account is ready. An administrator can assign operational roles whenever you need edit access.',
        is_read: false,
      })
      .catch(() => {});

    const { accessToken, refreshToken } = await issueSession(user, req, 'REGISTER');
    res.status(201).json({ user: sanitizeUser(user), accessToken, refreshToken });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
};

// ─── Google OAuth 2.0 Sign-In (ID Token Verification) ─────────────────────────
exports.googleAuth = async (req, res) => {
  try {
    const clientId = getGoogleClientId();
    if (!clientId) {
      return res.status(503).json({
        error: 'Google Sign-In is not configured on this server. Set GOOGLE_CLIENT_ID in server/.env.',
        code: 'GOOGLE_NOT_CONFIGURED',
      });
    }

    const credential = String(req.body.credential || '').trim();
    if (!credential) {
      return res.status(400).json({ error: 'Google ID token credential is required' });
    }

    const client = new OAuth2Client(clientId);
    let payload;
    try {
      const ticket = await client.verifyIdToken({
        idToken: credential,
        audience: clientId,
      });
      payload = ticket.getPayload();
    } catch (verifyErr) {
      console.error('Google token verify failed:', verifyErr.message);
      return res.status(401).json({ error: 'Invalid or expired Google sign-in token' });
    }

    if (!payload || !payload.email || !payload.email_verified) {
      return res.status(401).json({ error: 'Google account email must be verified' });
    }

    const email = payload.email.toLowerCase();
    const googleSub = payload.sub;
    const allowedDomains = getGoogleAllowedDomains();

    if (allowedDomains.length > 0) {
      const domain = email.split('@')[1] || '';
      if (!allowedDomains.includes(domain)) {
        return res.status(403).json({
          error: `Only ${allowedDomains.join(', ')} Google accounts are allowed to sign in.`,
        });
      }
    }

    // Match by Google subject ID first, then email (safe linking for existing accounts)
    let user = await db('users').where({ google_sub: googleSub }).first();
    if (!user) {
      user = await db('users').where({ email }).first();
    }

    let action = 'GOOGLE_LOGIN';

    if (user) {
      if (!user.is_active) {
        return res.status(403).json({ error: 'Account is deactivated. Contact your administrator.' });
      }
      const nextProvider = user.auth_provider === 'google' ? 'google' : 'both';
      await db('users')
        .where({ id: user.id })
        .update({
          google_sub: googleSub,
          auth_provider: nextProvider,
          avatar_url: user.avatar_url || payload.picture || null,
          updated_at: new Date().toISOString(),
        });
      user = await db('users').where({ id: user.id }).first();
    } else {
      const orgId = await getDefaultOrgId();
      const id = uuidv4();
      const role = getDefaultGoogleRole();
      const sentinelHash = `!google-only:${crypto.randomBytes(24).toString('hex')}`;

      await db('users').insert({
        id,
        org_id: orgId,
        name: payload.name || email.split('@')[0],
        email,
        password_hash: sentinelHash,
        role,
        department: payload.hd ? payload.hd.toUpperCase() : 'External',
        avatar_url: payload.picture || null,
        auth_provider: 'google',
        google_sub: googleSub,
        is_active: true,
        last_login_at: new Date().toISOString(),
      });

      user = await db('users').where({ id }).first();
      action = 'GOOGLE_SIGNUP';

      await notifyAdminsNewUser(orgId, user, 'Google OAuth');
      await db('notifications')
        .insert({
          id: uuidv4(),
          org_id: orgId,
          user_id: id,
          type: 'welcome',
          title: 'Welcome to SMIMP',
          body: 'Signed in securely with Google. Contact an administrator if you need elevated management permissions.',
          is_read: false,
        })
        .catch(() => {});
    }

    const { accessToken, refreshToken } = await issueSession(user, req, action);
    const freshUser = await db('users').where({ id: user.id }).first();
    res.json({ user: sanitizeUser(freshUser), accessToken, refreshToken });
  } catch (err) {
    console.error('Google auth error:', err);
    res.status(500).json({ error: 'Google sign-in failed' });
  }
};

// ─── Refresh Token ────────────────────────────────────────────────────────────
exports.refresh = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ error: 'Refresh token required' });

    const stored = await db('refresh_tokens').where({ token: refreshToken }).first();
    if (!stored || new Date(stored.expires_at) < new Date()) {
      return res.status(401).json({ error: 'Invalid or expired refresh token' });
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await db('users').where({ id: decoded.userId, is_active: true }).first();
    if (!user) return res.status(401).json({ error: 'User not found' });

    const { accessToken, refreshToken: newRefresh } = generateTokens(user.id);

    await db('refresh_tokens').where({ id: stored.id }).delete();
    await db('refresh_tokens').insert({
      id: uuidv4(),
      user_id: user.id,
      token: newRefresh,
      expires_at: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
    });

    res.json({ accessToken, refreshToken: newRefresh });
  } catch (err) {
    res.status(401).json({ error: 'Token refresh failed' });
  }
};

// ─── Logout ───────────────────────────────────────────────────────────────────
exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) await db('refresh_tokens').where({ token: refreshToken }).delete();
    res.json({ message: 'Logged out successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Logout failed' });
  }
};

// ─── Current User ─────────────────────────────────────────────────────────────
exports.me = async (req, res) => {
  res.json(sanitizeUser(req.user));
};

// ─── Update Profile ───────────────────────────────────────────────────────────
exports.updateProfile = async (req, res) => {
  try {
    const updates = { updated_at: new Date().toISOString() };
    if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
    if (req.body.phone !== undefined) updates.phone = String(req.body.phone).trim();
    if (req.body.department !== undefined) updates.department = String(req.body.department).trim();
    if (req.body.avatar_url !== undefined) updates.avatar_url = req.body.avatar_url || null;

    await db('users').where({ id: req.user.id }).update(updates);
    const updated = await db('users').where({ id: req.user.id }).first();
    res.json(sanitizeUser(updated));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Profile update failed' });
  }
};

// ─── Change / Set Password ────────────────────────────────────────────────────
exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!newPassword || String(newPassword).length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters long' });
    }

    const user = await db('users').where({ id: req.user.id }).first();
    const isGoogleOnly = !user.password_hash || String(user.password_hash).startsWith('!google-only:');

    if (!isGoogleOnly) {
      const valid = await bcrypt.compare(String(currentPassword || ''), user.password_hash);
      if (!valid) return res.status(400).json({ error: 'Current password is incorrect' });
    }

    const hash = await bcrypt.hash(String(newPassword), 12);
    await db('users').where({ id: req.user.id }).update({
      password_hash: hash,
      auth_provider: user.google_sub ? 'both' : 'local',
      updated_at: new Date().toISOString(),
    });

    res.json({ message: isGoogleOnly ? 'Password set successfully' : 'Password changed successfully' });
  } catch (err) {
    res.status(500).json({ error: 'Password change failed' });
  }
};
