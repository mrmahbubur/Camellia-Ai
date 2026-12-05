import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getServerConfig, auditSecurityEvent } from './config.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export interface UserRecord {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'user';
  passwordHash: string;
  salt: string;
  createdAt: string;
  lastLogin: string;
  savedData?: {
    notes?: string;
    themePreference?: string;
    chatSessionCount?: number;
    savedChats?: any[];
  };
}

export interface UserSession {
  tokenHash: string;
  userId: string;
  username: string;
  expiresAt: number;
}

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function loadSessionsFromDisk(): Map<string, UserSession> {
  const map = new Map<string, UserSession>();
  try {
    if (!fs.existsSync(SESSIONS_FILE)) {
      return map;
    }
    const raw = fs.readFileSync(SESSIONS_FILE, 'utf-8');
    const parsed = JSON.parse(raw || '{}') as Record<string, UserSession>;
    const now = Date.now();
    let pruned = false;
    for (const [k, s] of Object.entries(parsed)) {
      if (s && s.tokenHash && s.userId && typeof s.expiresAt === 'number' && s.expiresAt > now) {
        map.set(k, s);
      } else {
        pruned = true;
      }
    }
    if (pruned) {
      saveSessionsToDisk(map);
    }
  } catch (err) {
    console.error('[AUTH STORE] Error reading sessions file:', err);
  }
  return map;
}

function saveSessionsToDisk(sessions: Map<string, UserSession>): void {
  try {
    const obj: Record<string, UserSession> = {};
    const now = Date.now();
    for (const [k, v] of sessions.entries()) {
      if (v.expiresAt > now) {
        obj[k] = v;
      }
    }
    fs.writeFileSync(SESSIONS_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch (err) {
    console.error('[AUTH STORE] Error writing sessions file:', err);
  }
}

const activeSessions = loadSessionsFromDisk();

// In-memory rate limiting tracker (defense against brute-force attacks)
interface RateLimitBucket {
  count: number;
  resetAt: number;
}
const rateLimitMap = new Map<string, RateLimitBucket>();

export function checkRateLimit(
  key: string,
  maxAttempts = 10,
  windowMs = 60000
): { allowed: boolean; retryAfter?: number } {
  const now = Date.now();
  const bucket = rateLimitMap.get(key);

  if (!bucket || now > bucket.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true };
  }

  if (bucket.count >= maxAttempts) {
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);
    return { allowed: false, retryAfter };
  }

  bucket.count += 1;
  return { allowed: true };
}

export function resetRateLimit(key: string): void {
  rateLimitMap.delete(key);
}

function isConfiguredAdminEmail(emailOrIdentifier: string): boolean {
  const configuredAdmin = getServerConfig().adminEmail;
  if (!configuredAdmin) return false;
  return emailOrIdentifier.trim().toLowerCase() === configuredAdmin;
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

function loadUsers(): Record<string, UserRecord> {
  try {
    if (!fs.existsSync(USERS_FILE)) {
      return {};
    }
    const raw = fs.readFileSync(USERS_FILE, 'utf-8');
    const parsed = JSON.parse(raw || '{}') as Record<string, UserRecord>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {};
    }
    const entries = Object.values(parsed);
    let dirty = false;
    for (const u of entries) {
      if (!u.role) {
        u.role = 'user';
        dirty = true;
      }
    }
    if (dirty) {
      saveUsers(parsed);
    }
    return parsed;
  } catch (err) {
    console.error('[AUTH STORE] Error reading users file:', err);
    return {};
  }
}

function saveUsers(users: Record<string, UserRecord>): void {
  try {
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), 'utf-8');
  } catch (err) {
    console.error('[AUTH STORE] Error writing users file:', err);
  }
}

function hashPassword(password: string, salt: string): string {
  return crypto.pbkdf2Sync(password, salt, 100000, 64, 'sha512').toString('hex');
}

function issueSessionForUser(user: UserRecord): string {
  const token = crypto.randomBytes(48).toString('hex');
  const tokenHash = hashSessionToken(token);
  const expiresAt = Date.now() + SESSION_TTL_MS;
  activeSessions.set(tokenHash, {
    tokenHash,
    userId: user.id,
    username: user.username,
    expiresAt,
  });
  saveSessionsToDisk(activeSessions);
  return token;
}

function buildUniqueUsername(desired: string, users: Record<string, UserRecord>): string {
  const normalizedBase = desired.replace(/[^a-z0-9._-]/g, '').slice(0, 40) || 'user';
  const taken = new Set(Object.values(users).map((u) => u.username.toLowerCase()));
  if (!taken.has(normalizedBase)) return normalizedBase;
  let counter = 2;
  while (taken.has(`${normalizedBase}_${counter}`)) {
    counter += 1;
  }
  return `${normalizedBase}_${counter}`;
}

export function registerUser(
  usernameOrEmail: string,
  password: string
): { success: boolean; user?: Omit<UserRecord, 'passwordHash' | 'salt'>; token?: string; error?: string } {
  const identifier = usernameOrEmail.trim().toLowerCase();
  if (!identifier || identifier.length < 3 || identifier.length > 120) {
    return { success: false, error: 'Username or email must be between 3 and 120 characters.' };
  }

  if (/\s/.test(identifier)) {
    return { success: false, error: 'Username or email cannot contain spaces.' };
  }

  if (identifier.includes('__proto__') || identifier.includes('constructor') || identifier.includes('prototype')) {
    return { success: false, error: 'Invalid username or email format.' };
  }

  const isEmail = identifier.includes('@');
  if (isEmail) {
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(identifier)) {
      return { success: false, error: 'Please enter a valid email address.' };
    }
  } else {
    if (identifier.length > 50 || !/^[a-z0-9._-]+$/.test(identifier)) {
      return {
        success: false,
        error: 'Username may only use letters, numbers, dots, underscores, and hyphens (3–50 characters).',
      };
    }
  }

  if (!password || password.length < 6) {
    return { success: false, error: 'Password must be at least 6 characters long.' };
  }
  if (password.length > 256) {
    return { success: false, error: 'Password is too long.' };
  }

  const users = loadUsers();
  const targetEmail = isEmail ? identifier : `${identifier}@user.local`;

  const existing = Object.values(users).find((u) => {
    const uEmail = u.email.toLowerCase();
    const uName = u.username.toLowerCase();
    if (isEmail) {
      return uEmail === targetEmail;
    }
    return uName === identifier || uEmail === targetEmail;
  });

  if (existing) {
    return {
      success: false,
      error: 'An account with this username or email already exists. Please log in.',
    };
  }

  const username = isEmail
    ? buildUniqueUsername(identifier.split('@')[0], users)
    : identifier;

  const userId = `usr_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  const salt = crypto.randomBytes(32).toString('hex');
  const passwordHash = hashPassword(password, salt);
  // Least-privilege by default: new accounts always start as standard users.
  const role: 'admin' | 'user' = 'user';

  const now = new Date().toISOString();
  const newUser: UserRecord = {
    id: userId,
    username,
    email: targetEmail,
    role,
    passwordHash,
    salt,
    createdAt: now,
    lastLogin: now,
    savedData: {
      notes: 'Welcome to your private workspace session.',
      themePreference: 'dark',
      chatSessionCount: 0,
      savedChats: [],
    },
  };

  users[userId] = newUser;
  saveUsers(users);
  auditSecurityEvent('user_registered', { userId, role });

  const token = issueSessionForUser(newUser);
  const { passwordHash: _, salt: __, ...safeUser } = newUser;
  return { success: true, user: safeUser, token };
}

export function authenticateUser(
  usernameOrEmail: string,
  password: string
): { success: boolean; user?: Omit<UserRecord, 'passwordHash' | 'salt'>; token?: string; error?: string } {
  const identifier = usernameOrEmail.trim().toLowerCase();
  if (!identifier || !password) {
    return { success: false, error: 'Username/email and password are required.' };
  }

  const users = loadUsers();
  const allUsers = Object.values(users);
  const user =
    allUsers.find((u) => u.email.toLowerCase() === identifier) ||
    allUsers.find((u) => u.username.toLowerCase() === identifier);

  if (!user) {
    return { success: false, error: 'Invalid username or password.' };
  }

  const testHash = hashPassword(password, user.salt);
  const hashBufA = Buffer.from(testHash, 'hex');
  const hashBufB = Buffer.from(user.passwordHash, 'hex');
  if (hashBufA.length !== hashBufB.length || !crypto.timingSafeEqual(hashBufA, hashBufB)) {
    return { success: false, error: 'Invalid username or password.' };
  }

  user.lastLogin = new Date().toISOString();
  users[user.id] = user;
  saveUsers(users);
  auditSecurityEvent('user_login_success', { userId: user.id, role: user.role });

  const token = issueSessionForUser(user);
  const { passwordHash: _, salt: __, ...safeUser } = user;
  return { success: true, user: safeUser, token };
}

export function getAdminBootstrapStatus(userEmail?: string): {
  hasAdmin: boolean;
  passcodeConfigured: boolean;
  adminEmailRestricted: boolean;
  eligible: boolean;
} {
  const users = loadUsers();
  const cfg = getServerConfig();
  const eligible = !cfg.adminEmail || Boolean(userEmail && isConfiguredAdminEmail(userEmail));
  return {
    hasAdmin: Object.values(users).some((u) => u.role === 'admin'),
    passcodeConfigured: Boolean(cfg.adminClaimPasscode),
    adminEmailRestricted: Boolean(cfg.adminEmail),
    eligible,
  };
}

export function claimAdminRole(
  userId: string,
  passcode?: string
): { success: boolean; user?: Omit<UserRecord, 'passwordHash' | 'salt'>; error?: string } {
  const users = loadUsers();
  const user = users[userId];
  if (!user) {
    return { success: false, error: 'Account not found.' };
  }
  if (user.role === 'admin') {
    const { passwordHash: _, salt: __, ...safeUser } = user;
    return { success: true, user: safeUser };
  }

  const cfg = getServerConfig();
  const hasExistingAdmin = Object.values(users).some((u) => u.role === 'admin');

  if (cfg.adminEmail && !isConfiguredAdminEmail(user.email)) {
    auditSecurityEvent('admin_claim_denied_email', { userId });
    return { success: false, error: 'This account is not authorized to claim administrator access.' };
  }

  if (cfg.adminClaimPasscode) {
    if (!passcode || !timingSafeCompareStrings(passcode, cfg.adminClaimPasscode)) {
      auditSecurityEvent('admin_claim_denied_passcode', { userId });
      return { success: false, error: 'Invalid administrator passcode.' };
    }
  } else if (hasExistingAdmin) {
    auditSecurityEvent('admin_claim_denied_locked', { userId });
    return {
      success: false,
      error: 'An administrator account already exists. Configure ADMIN_CLAIM_PASSCODE on the server to grant additional admin access.',
    };
  }

  user.role = 'admin';
  users[user.id] = user;
  saveUsers(users);
  auditSecurityEvent('admin_role_claimed', { userId: user.id });

  const { passwordHash: _, salt: __, ...safeUser } = user;
  return { success: true, user: safeUser };
}

export function getUserByToken(token: string): Omit<UserRecord, 'passwordHash' | 'salt'> | null {
  if (!token || typeof token !== 'string') return null;
  const tokenHash = hashSessionToken(token);
  let session = activeSessions.get(tokenHash);

  if (!session) {
    const diskSessions = loadSessionsFromDisk();
    session = diskSessions.get(tokenHash);
    if (session) {
      activeSessions.set(tokenHash, session);
    }
  }

  if (!session || Date.now() > session.expiresAt) {
    if (session) {
      activeSessions.delete(tokenHash);
      saveSessionsToDisk(activeSessions);
    }
    return null;
  }

  const users = loadUsers();
  const user = users[session.userId];
  if (!user) {
    activeSessions.delete(tokenHash);
    saveSessionsToDisk(activeSessions);
    return null;
  }

  const { passwordHash: _, salt: __, ...safeUser } = user;
  return safeUser;
}

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

function sanitizeSyncText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(CONTROL_CHARS_REGEX, '').slice(0, maxLen);
}

function sanitizeSyncHttpUri(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(CONTROL_CHARS_REGEX, '').trim().slice(0, 2048);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeSavedUserData(raw: unknown): NonNullable<UserRecord['savedData']> {
  const input = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const clean: NonNullable<UserRecord['savedData']> = {};

  if (typeof input.notes === 'string') {
    clean.notes = sanitizeSyncText(input.notes, 10000);
  }
  if (input.themePreference === 'dark' || input.themePreference === 'light') {
    clean.themePreference = input.themePreference;
  }
  if (typeof input.chatSessionCount === 'number' && Number.isFinite(input.chatSessionCount)) {
    clean.chatSessionCount = Math.min(10000, Math.max(0, Math.floor(input.chatSessionCount)));
  }

  if (Array.isArray(input.savedChats)) {
    const now = new Date().toISOString();
    clean.savedChats = input.savedChats
      .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object' && !Array.isArray(s)))
      .slice(0, 30)
      .map((s) => {
        const createdAt =
          typeof s.createdAt === 'string' && !Number.isNaN(Date.parse(s.createdAt))
            ? s.createdAt.slice(0, 64)
            : now;
        const updatedAt =
          typeof s.updatedAt === 'string' && !Number.isNaN(Date.parse(s.updatedAt))
            ? s.updatedAt.slice(0, 64)
            : createdAt;

        const rawMessages = Array.isArray(s.messages) ? s.messages : [];
        const messages = rawMessages
          .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object' && !Array.isArray(m)))
          .slice(-150)
          .map((m) => {
            const role = m.role === 'user' || m.role === 'assistant' ? m.role : 'assistant';
            const cleanSources = Array.isArray(m.sources)
              ? m.sources
                  .filter((src): src is Record<string, unknown> => Boolean(src && typeof src === 'object' && !Array.isArray(src)))
                  .slice(0, 30)
                  .map((src) => {
                    const safeUri = sanitizeSyncHttpUri(src.uri);
                    if (!safeUri) return null;
                    return {
                      index: typeof src.index === 'number' && Number.isFinite(src.index) ? Math.max(0, Math.min(100, Math.floor(src.index))) : 0,
                      title: sanitizeSyncText(src.title, 300).trim(),
                      uri: safeUri,
                      domain: sanitizeSyncText(src.domain, 255).trim(),
                      ...(typeof src.snippet === 'string' ? { snippet: sanitizeSyncText(src.snippet, 1000).trim() } : {}),
                    };
                  })
                  .filter((src): src is NonNullable<typeof src> => src !== null)
              : undefined;

            const cleanQueries = Array.isArray(m.searchQueries)
              ? m.searchQueries
                  .filter((q): q is string => typeof q === 'string')
                  .slice(0, 20)
                  .map((q) => sanitizeSyncText(q, 300).trim())
                  .filter(Boolean)
              : undefined;

            const providerUsed =
              m.providerUsed === 'gemini' || m.providerUsed === 'anthropic' || m.providerUsed === 'openrouter'
                ? m.providerUsed
                : undefined;

            const feedback = m.feedback === 'up' || m.feedback === 'down' ? m.feedback : undefined;

            return {
              id: sanitizeSyncText(m.id, 128).trim() || `msg_${crypto.randomBytes(6).toString('hex')}`,
              role,
              text: sanitizeSyncText(m.text, 64000),
              timestamp:
                typeof m.timestamp === 'string' && !Number.isNaN(Date.parse(m.timestamp))
                  ? m.timestamp.slice(0, 64)
                  : updatedAt,
              ...(cleanSources && cleanSources.length > 0 ? { sources: cleanSources } : {}),
              ...(cleanQueries && cleanQueries.length > 0 ? { searchQueries: cleanQueries } : {}),
              ...(typeof m.modelUsed === 'string' ? { modelUsed: sanitizeSyncText(m.modelUsed, 160).trim() } : {}),
              ...(typeof m.modelIdUsed === 'string' ? { modelIdUsed: sanitizeSyncText(m.modelIdUsed, 160).trim() } : {}),
              ...(providerUsed ? { providerUsed } : {}),
              ...(typeof m.switchedFrom === 'string' ? { switchedFrom: sanitizeSyncText(m.switchedFrom, 160).trim() } : {}),
              ...(feedback ? { feedback } : {}),
              ...(typeof m.error === 'boolean' ? { error: m.error } : {}),
              ...(typeof m.errorText === 'string' ? { errorText: sanitizeSyncText(m.errorText, 1000).trim() } : {}),
            };
          });

        return {
          id: sanitizeSyncText(s.id, 128).trim() || `session_${crypto.randomBytes(6).toString('hex')}`,
          title: sanitizeSyncText(s.title, 200).trim() || 'New conversation',
          createdAt,
          updatedAt,
          ...(typeof s.model === 'string' ? { model: sanitizeSyncText(s.model, 160).trim() } : {}),
          pinned: Boolean(s.pinned),
          messages,
        };
      });
  }

  return clean;
}

export function updateUserData(userId: string, data: unknown): boolean {
  const users = loadUsers();
  if (!users[userId]) return false;

  const cleanUpdate = sanitizeSavedUserData(data);
  users[userId].savedData = {
    ...users[userId].savedData,
    ...cleanUpdate,
  };
  saveUsers(users);
  return true;
}

export function revokeSession(token: string): void {
  if (!token || typeof token !== 'string') return;
  const tokenHash = hashSessionToken(token);
  activeSessions.delete(tokenHash);
  saveSessionsToDisk(activeSessions);
}
