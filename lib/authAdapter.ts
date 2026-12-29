import {
  onAuthStateChanged as fbOnAuthStateChanged,
  signInWithEmailAndPassword as fbSignIn,
  createUserWithEmailAndPassword as fbSignUp,
  signOut as fbSignOut,
} from 'firebase/auth';
import { auth as fbAuth } from './firebase';
import { isSqliteMode, DB_BACKEND_CHANGE_EVENT } from './dbBackend';
import {
  getSqliteDb,
  persistSqliteDb,
  generateSqliteId,
  querySqliteRows,
} from './sqliteDb';

export interface AppUser {
  uid: string;
  email: string | null;
  displayName?: string | null;
}

const SQLITE_SESSION_KEY = 'jfarm_sqlite_session_uid';
const sqliteAuthListeners = new Set<(user: AppUser | null) => void>();
let cachedSqliteUser: AppUser | null = null;

function notifySqliteAuth(user: AppUser | null): void {
  cachedSqliteUser = user;
  sqliteAuthListeners.forEach((cb) => {
    try {
      cb(user);
    } catch (err) {
      console.error('Auth listener error:', err);
    }
  });
}

export function getCurrentAuthUser(): AppUser | null {
  if (isSqliteMode()) {
    return cachedSqliteUser;
  }
  const u = fbAuth.currentUser;
  return u ? { uid: u.uid, email: u.email, displayName: u.displayName } : null;
}

export function onAppAuthStateChanged(callback: (user: AppUser | null) => void): () => void {
  let innerUnsub: (() => void) | null = null;
  let disposed = false;

  const bindActiveBackend = () => {
    if (innerUnsub) {
      innerUnsub();
      innerUnsub = null;
    }
    if (disposed) return;

    if (!isSqliteMode()) {
      innerUnsub = fbOnAuthStateChanged(fbAuth, (user) => {
        callback(user ? { uid: user.uid, email: user.email, displayName: user.displayName } : null);
      });
      return;
    }

    sqliteAuthListeners.add(callback);
    innerUnsub = () => {
      sqliteAuthListeners.delete(callback);
    };

    // Restore SQLite session asynchronously
    (async () => {
      try {
        const db = await getSqliteDb();
        const savedUid = localStorage.getItem(SQLITE_SESSION_KEY);
        if (!savedUid) {
          notifySqliteAuth(null);
          return;
        }
        const rows = querySqliteRows(
          db,
          `SELECT uid, email, displayName FROM users WHERE uid = ? LIMIT 1`,
          [savedUid]
        );
        if (rows.length > 0) {
          notifySqliteAuth({
            uid: String(rows[0].uid),
            email: rows[0].email ? String(rows[0].email) : null,
            displayName: rows[0].displayName ? String(rows[0].displayName) : null,
          });
        } else {
          localStorage.removeItem(SQLITE_SESSION_KEY);
          notifySqliteAuth(null);
        }
      } catch (err) {
        console.error('SQLite auth restore error:', err);
        notifySqliteAuth(null);
      }
    })();
  };

  bindActiveBackend();

  const handleBackendChange = () => {
    bindActiveBackend();
  };
  if (typeof window !== 'undefined') {
    window.addEventListener(DB_BACKEND_CHANGE_EVENT, handleBackendChange);
  }

  return () => {
    disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener(DB_BACKEND_CHANGE_EVENT, handleBackendChange);
    }
    if (innerUnsub) {
      innerUnsub();
      innerUnsub = null;
    }
  };
}

export async function appSignIn(email: string, password: string): Promise<AppUser> {
  if (!isSqliteMode()) {
    const cred = await fbSignIn(fbAuth, email, password);
    return { uid: cred.user.uid, email: cred.user.email, displayName: cred.user.displayName };
  }

  const db = await getSqliteDb();
  const normalizedEmail = email.trim().toLowerCase();
  const rows = querySqliteRows(
    db,
    `SELECT uid, email, password, displayName FROM users WHERE lower(email) = ? LIMIT 1`,
    [normalizedEmail]
  );

  if (rows.length === 0 || String(rows[0].password) !== password) {
    const err: any = new Error('Invalid email or password.');
    err.code = 'auth/invalid-credential';
    throw err;
  }

  const user: AppUser = {
    uid: String(rows[0].uid),
    email: String(rows[0].email),
    displayName: rows[0].displayName ? String(rows[0].displayName) : null,
  };
  localStorage.setItem(SQLITE_SESSION_KEY, user.uid);
  notifySqliteAuth(user);
  return user;
}

export async function appSignUp(email: string, password: string): Promise<AppUser> {
  if (!isSqliteMode()) {
    const cred = await fbSignUp(fbAuth, email, password);
    return { uid: cred.user.uid, email: cred.user.email, displayName: cred.user.displayName };
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (password.length < 4) {
    const err: any = new Error('Password should be at least 4 characters.');
    err.code = 'auth/weak-password';
    throw err;
  }

  const db = await getSqliteDb();
  const existing = querySqliteRows(
    db,
    `SELECT uid FROM users WHERE lower(email) = ? LIMIT 1`,
    [normalizedEmail]
  );
  if (existing.length > 0) {
    const err: any = new Error('Email is already registered.');
    err.code = 'auth/email-already-in-use';
    throw err;
  }

  const uid = generateSqliteId('usr');
  const now = new Date().toISOString();
  const displayName = normalizedEmail.split('@')[0];

  db.run(
    `INSERT INTO users (uid, email, password, displayName, createdAt) VALUES (?, ?, ?, ?, ?)`,
    [uid, normalizedEmail, password, displayName, now]
  );
  await persistSqliteDb();

  const user: AppUser = { uid, email: normalizedEmail, displayName };
  localStorage.setItem(SQLITE_SESSION_KEY, user.uid);
  notifySqliteAuth(user);
  return user;
}

export async function appSignOut(): Promise<void> {
  if (!isSqliteMode()) {
    await fbSignOut(fbAuth);
    return;
  }
  localStorage.removeItem(SQLITE_SESSION_KEY);
  notifySqliteAuth(null);
}
