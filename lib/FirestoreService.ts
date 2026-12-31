
import { 
  collection, 
  doc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  getDoc,
  onSnapshot, 
  query, 
  orderBy, 
  QueryConstraint,
  Firestore,
  writeBatch
} from 'firebase/firestore';
import { db } from './firebase';
import { isSqliteMode } from './dbBackend';
import {
  getSqliteDb,
  persistSqliteDb,
  generateSqliteId,
  querySqliteRows,
  subscribeSqliteCollection,
  notifySqliteCollection,
} from './sqliteDb';
import {
  logAuditEvent,
  formatEntityLabel,
  extractRecordLabel,
  buildFieldChanges,
} from '../services/auditService';
import { playSound } from '../utils/soundEffects';

function applySqliteConstraints<T extends Record<string, any>>(
  items: T[],
  constraints: QueryConstraint[]
): T[] {
  let result = [...items];
  for (const c of constraints as any[]) {
    if (c?.type === 'orderBy') {
      const field = c._field?.segments?.[0] || c._fieldPath?.segments?.[0];
      const dir = c._direction === 'desc' ? -1 : 1;
      if (field) {
        result.sort((a, b) => {
          const va = a?.[field] ?? '';
          const vb = b?.[field] ?? '';
          if (va < vb) return -1 * dir;
          if (va > vb) return 1 * dir;
          return 0;
        });
      }
    } else if (c?.type === 'limit' && typeof c._limit === 'number') {
      result = result.slice(0, c._limit);
    }
  }
  return result;
}

export interface FirestoreServiceOptions {
  farmId?: string | null;
  enableAudit?: boolean;
}

/**
 * Generic Abstract Service Class for Firestore Collections
 * Implements CRUD and Real-time Subscription patterns.
 */
export class FirestoreService<T extends { id: string }> {
  protected collectionName: string;
  protected db: Firestore;
  protected farmId?: string | null;
  protected enableAudit: boolean;

  constructor(collectionName: string, options?: FirestoreServiceOptions) {
    this.collectionName = collectionName;
    this.db = db;
    this.farmId = options?.farmId;
    this.enableAudit = options?.enableAudit ?? true;
  }

  /**
   * Subscribe to real-time updates for this collection
   */
  subscribe(
    onData: (data: T[]) => void, 
    onError: (error: Error) => void,
    constraints: QueryConstraint[] = []
  ): () => void {
    if (isSqliteMode()) {
      let active = true;
      const load = async () => {
        try {
          const db = await getSqliteDb();
          const rows = querySqliteRows(
            db,
            `SELECT id, data FROM records WHERE collection = ?`,
            [this.collectionName]
          );
          const parsed = rows.map((r) => ({
            ...(JSON.parse(String(r.data)) as Record<string, any>),
            id: String(r.id),
          })) as T[];
          if (active) {
            onData(applySqliteConstraints(parsed, constraints));
          }
        } catch (err) {
          console.error(`Error in SQLite ${this.collectionName} subscription:`, err);
          if (active) onError(err as Error);
        }
      };

      void load();
      const unsub = subscribeSqliteCollection(this.collectionName, () => {
        void load();
      });
      return () => {
        active = false;
        unsub();
      };
    }

    const q = query(collection(this.db, this.collectionName), ...constraints);
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as T[];
      onData(data);
    }, (error) => {
      console.error(`Error in ${this.collectionName} subscription:`, error);
      onError(error);
    });

    return unsubscribe;
  }

  async add(data: Omit<T, 'id'>): Promise<T> {
    if (isSqliteMode()) {
      const db = await getSqliteDb();
      const id = generateSqliteId('doc');
      const now = new Date().toISOString();
      db.run(
        `INSERT INTO records (id, collection, data, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`,
        [id, this.collectionName, JSON.stringify(data), now, now]
      );
      await persistSqliteDb();
      notifySqliteCollection(this.collectionName);
      playSound('create');

      if (this.enableAudit) {
        const entity = formatEntityLabel(this.collectionName);
        const label = extractRecordLabel(data as Record<string, any>);
        void logAuditEvent({
          action: 'create',
          collection: this.collectionName,
          entity,
          recordId: id,
          summary: `Added ${entity}${label ? ` "${label}"` : ''}`,
          farmId: this.farmId,
          metadata: data as Record<string, any>,
        });
      }
      return { id, ...data } as T;
    }

    const docRef = await addDoc(collection(this.db, this.collectionName), data);
    playSound('create');
    if (this.enableAudit) {
      const entity = formatEntityLabel(this.collectionName);
      const label = extractRecordLabel(data as Record<string, any>);
      void logAuditEvent({
        action: 'create',
        collection: this.collectionName,
        entity,
        recordId: docRef.id,
        summary: `Added ${entity}${label ? ` "${label}"` : ''}`,
        farmId: this.farmId,
        metadata: data as Record<string, any>,
      });
    }
    return { id: docRef.id, ...data } as T;
  }

  async update(id: string, data: Partial<T>): Promise<void> {
    if (isSqliteMode()) {
      const db = await getSqliteDb();
      const rows = querySqliteRows(
        db,
        `SELECT data FROM records WHERE id = ? AND collection = ? LIMIT 1`,
        [id, this.collectionName]
      );
      if (rows.length === 0) return;

      const beforeData = JSON.parse(String(rows[0].data)) as Record<string, any>;
      const merged = { ...beforeData, ...data };
      const now = new Date().toISOString();
      db.run(
        `UPDATE records SET data = ?, updatedAt = ? WHERE id = ? AND collection = ?`,
        [JSON.stringify(merged), now, id, this.collectionName]
      );
      await persistSqliteDb();
      notifySqliteCollection(this.collectionName);
      playSound('update');

      if (this.enableAudit) {
        const entity = formatEntityLabel(this.collectionName);
        const label = extractRecordLabel(data as Record<string, any>) || extractRecordLabel(beforeData);
        const changes = buildFieldChanges(beforeData, data as Record<string, any>);
        void logAuditEvent({
          action: 'update',
          collection: this.collectionName,
          entity,
          recordId: id,
          summary: `Updated ${entity}${label ? ` "${label}"` : ''}`,
          farmId: this.farmId,
          changes,
        });
      }
      return;
    }

    const docRef = doc(this.db, this.collectionName, id);
    let beforeData: Record<string, any> | undefined;
    if (this.enableAudit) {
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) beforeData = snap.data();
      } catch {
        // Best-effort snapshot before update
      }
    }

    await updateDoc(docRef, data as any);
    playSound('update');

    if (this.enableAudit) {
      const entity = formatEntityLabel(this.collectionName);
      const label = extractRecordLabel(data as Record<string, any>) || extractRecordLabel(beforeData);
      const changes = buildFieldChanges(beforeData, data as Record<string, any>);
      void logAuditEvent({
        action: 'update',
        collection: this.collectionName,
        entity,
        recordId: id,
        summary: `Updated ${entity}${label ? ` "${label}"` : ''}`,
        farmId: this.farmId,
        changes,
      });
    }
  }

  async delete(id: string): Promise<void> {
    if (isSqliteMode()) {
      const db = await getSqliteDb();
      let beforeData: Record<string, any> | undefined;
      if (this.enableAudit) {
        const rows = querySqliteRows(
          db,
          `SELECT data FROM records WHERE id = ? AND collection = ? LIMIT 1`,
          [id, this.collectionName]
        );
        if (rows.length > 0) {
          beforeData = JSON.parse(String(rows[0].data)) as Record<string, any>;
        }
      }

      db.run(`DELETE FROM records WHERE id = ? AND collection = ?`, [id, this.collectionName]);
      await persistSqliteDb();
      notifySqliteCollection(this.collectionName);
      playSound('delete');

      if (this.enableAudit) {
        const entity = formatEntityLabel(this.collectionName);
        const label = extractRecordLabel(beforeData);
        void logAuditEvent({
          action: 'delete',
          collection: this.collectionName,
          entity,
          recordId: id,
          summary: `Deleted ${entity}${label ? ` "${label}"` : ''}`,
          farmId: this.farmId,
          metadata: beforeData,
        });
      }
      return;
    }

    const docRef = doc(this.db, this.collectionName, id);
    let beforeData: Record<string, any> | undefined;
    if (this.enableAudit) {
      try {
        const snap = await getDoc(docRef);
        if (snap.exists()) beforeData = snap.data();
      } catch {
        // Best-effort snapshot before delete
      }
    }

    await deleteDoc(docRef);
    playSound('delete');

    if (this.enableAudit) {
      const entity = formatEntityLabel(this.collectionName);
      const label = extractRecordLabel(beforeData);
      void logAuditEvent({
        action: 'delete',
        collection: this.collectionName,
        entity,
        recordId: id,
        summary: `Deleted ${entity}${label ? ` "${label}"` : ''}`,
        farmId: this.farmId,
        metadata: beforeData,
      });
    }
  }

  // Utility for batch operations if needed
  getBatch() {
    return writeBatch(this.db);
  }
}
