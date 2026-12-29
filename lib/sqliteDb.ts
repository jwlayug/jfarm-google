import initSqlJs, { Database, SqlJsStatic } from 'sql.js';

const IDB_NAME = 'jfarm_sqlite_idb';
const IDB_STORE = 'databases';
const IDB_KEY = 'main';

let sqlJsPromise: Promise<SqlJsStatic> | null = null;
let dbInstance: Database | null = null;
let initPromise: Promise<Database> | null = null;

type CollectionListener = () => void;
const collectionListeners = new Map<string, Set<CollectionListener>>();

export function subscribeSqliteCollection(collectionName: string, listener: CollectionListener): () => void {
  let set = collectionListeners.get(collectionName);
  if (!set) {
    set = new Set();
    collectionListeners.set(collectionName, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
  };
}

export function notifySqliteCollection(collectionName: string): void {
  const set = collectionListeners.get(collectionName);
  if (set) {
    set.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('SQLite listener error:', err);
      }
    });
  }
}

function openIndexedDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function loadFromIndexedDb(): Promise<Uint8Array | null> {
  try {
    const idb = await openIndexedDb();
    return await new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(IDB_KEY);
      req.onsuccess = () => {
        const res = req.result;
        resolve(res instanceof Uint8Array ? res : null);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function saveToIndexedDb(bytes: Uint8Array): Promise<void> {
  try {
    const idb = await openIndexedDb();
    await new Promise<void>((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(bytes, IDB_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch (err) {
    console.warn('Failed to persist SQLite DB to IndexedDB:', err);
  }
}

function ensureSchemaAndSeed(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      uid TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      displayName TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS farms (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS userFarmAccess (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      email TEXT,
      farmId TEXT NOT NULL,
      role TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS records (
      id TEXT PRIMARY KEY,
      collection TEXT NOT NULL,
      data TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_records_collection ON records(collection);
  `);

  const now = new Date().toISOString();

  // Seed default admin account: admin@gmail.com / admin
  const adminCheck = db.exec(`SELECT uid FROM users WHERE lower(email) = 'admin@gmail.com'`);
  let adminUid = 'sqlite-admin-1';
  if (adminCheck.length === 0 || adminCheck[0].values.length === 0) {
    db.run(
      `INSERT INTO users (uid, email, password, displayName, createdAt) VALUES (?, ?, ?, ?, ?)`,
      [adminUid, 'admin@gmail.com', 'admin', 'Admin', now]
    );
  } else {
    adminUid = String(adminCheck[0].values[0][0]);
  }

  // Seed default farm if none exist
  const farmCheck = db.exec(`SELECT COUNT(*) FROM farms`);
  const farmCount = farmCheck.length > 0 ? Number(farmCheck[0].values[0][0]) : 0;
  if (farmCount === 0) {
    db.run(
      `INSERT INTO farms (id, name, createdAt) VALUES (?, ?, ?)`,
      ['default-farm-1', 'Main Farm', now]
    );
  }

  // Seed ROOT admin role for admin@gmail.com
  const accessCheck = db.exec(
    `SELECT id FROM userFarmAccess WHERE userId = '${adminUid.replace(/'/g, "''")}' AND farmId = 'ROOT'`
  );
  if (accessCheck.length === 0 || accessCheck[0].values.length === 0) {
    db.run(
      `INSERT INTO userFarmAccess (id, userId, email, farmId, role, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
      ['access-admin-root', adminUid, 'admin@gmail.com', 'ROOT', 'admin', now]
    );
  }
}

export async function getSqliteDb(): Promise<Database> {
  if (dbInstance) return dbInstance;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    if (!sqlJsPromise) {
      sqlJsPromise = initSqlJs({
        locateFile: () => '/sql-wasm.wasm',
      });
    }
    const SQL = await sqlJsPromise;
    const savedBytes = await loadFromIndexedDb();
    const db = savedBytes ? new SQL.Database(savedBytes) : new SQL.Database();
    ensureSchemaAndSeed(db);
    dbInstance = db;
    await saveToIndexedDb(db.export());
    return db;
  })();

  return initPromise;
}

export async function persistSqliteDb(): Promise<void> {
  if (!dbInstance) return;
  const bytes = dbInstance.export();
  await saveToIndexedDb(bytes);
}

export async function exportSqliteBinary(): Promise<Uint8Array> {
  const db = await getSqliteDb();
  return db.export();
}

export async function importSqliteBinary(bytes: Uint8Array): Promise<void> {
  if (!sqlJsPromise) {
    sqlJsPromise = initSqlJs({
      locateFile: () => '/sql-wasm.wasm',
    });
  }
  const SQL = await sqlJsPromise;
  const db = new SQL.Database(bytes);
  ensureSchemaAndSeed(db);
  dbInstance = db;
  await saveToIndexedDb(db.export());
}

export function generateSqliteId(prefix = 'rec'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function querySqliteRows(db: Database, sql: string, params: any[] = []): Record<string, any>[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: Record<string, any>[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}
