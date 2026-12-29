import {
  collection,
  getDocs,
  query,
  where,
  addDoc,
  deleteDoc,
  doc,
  updateDoc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { isSqliteMode } from '../lib/dbBackend';
import {
  getSqliteDb,
  persistSqliteDb,
  generateSqliteId,
  querySqliteRows,
} from '../lib/sqliteDb';
import { UserFarmAccess } from '../types';
import { logAuditEvent } from './auditService';

const COLLECTION_NAME = 'userFarmAccess';

export const getUserAccess = async (userId: string): Promise<UserFarmAccess[]> => {
  try {
    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      const rows = querySqliteRows(
        sqlDb,
        `SELECT id, userId, email, farmId, role, createdAt FROM userFarmAccess WHERE userId = ?`,
        [userId]
      );
      return rows.map((r) => ({
        id: String(r.id),
        userId: String(r.userId),
        email: r.email ? String(r.email) : undefined,
        farmId: String(r.farmId),
        role: r.role as UserFarmAccess['role'],
        createdAt: String(r.createdAt),
      }));
    }

    const q = query(collection(db, COLLECTION_NAME), where('userId', '==', userId));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserFarmAccess));
  } catch (error) {
    console.error("Error fetching user access:", error);
    return [];
  }
};

export const getAllUserAccess = async (): Promise<UserFarmAccess[]> => {
  try {
    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      const rows = querySqliteRows(
        sqlDb,
        `SELECT id, userId, email, farmId, role, createdAt FROM userFarmAccess`
      );
      return rows.map((r) => ({
        id: String(r.id),
        userId: String(r.userId),
        email: r.email ? String(r.email) : undefined,
        farmId: String(r.farmId),
        role: r.role as UserFarmAccess['role'],
        createdAt: String(r.createdAt),
      }));
    }

    const snapshot = await getDocs(collection(db, COLLECTION_NAME));
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserFarmAccess));
  } catch (error) {
    console.error("Error fetching all user access:", error);
    return [];
  }
}

export const grantAccess = async (access: Omit<UserFarmAccess, 'id' | 'createdAt'>) => {
  try {
    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      const id = generateSqliteId('acc');
      const now = new Date().toISOString();
      sqlDb.run(
        `INSERT INTO userFarmAccess (id, userId, email, farmId, role, createdAt) VALUES (?, ?, ?, ?, ?, ?)`,
        [id, access.userId, access.email || '', access.farmId, access.role, now]
      );
      await persistSqliteDb();
      void logAuditEvent({
        action: 'access',
        collection: COLLECTION_NAME,
        entity: 'User Access',
        recordId: id,
        summary: `Granted ${access.role} access to ${access.email || access.userId}`,
        farmId: access.farmId === 'ROOT' ? null : access.farmId,
        metadata: access,
      });
      return;
    }

    const ref = await addDoc(collection(db, COLLECTION_NAME), {
      ...access,
      createdAt: new Date().toISOString()
    });
    void logAuditEvent({
      action: 'access',
      collection: COLLECTION_NAME,
      entity: 'User Access',
      recordId: ref.id,
      summary: `Granted ${access.role} access to ${access.email || access.userId}`,
      farmId: access.farmId === 'ROOT' ? null : access.farmId,
      metadata: access,
    });
  } catch (error) {
    console.error("Error granting access:", error);
    throw error;
  }
};

export const revokeAccess = async (accessId: string) => {
  try {
    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      sqlDb.run(`DELETE FROM userFarmAccess WHERE id = ?`, [accessId]);
      await persistSqliteDb();
      void logAuditEvent({
        action: 'access',
        collection: COLLECTION_NAME,
        entity: 'User Access',
        recordId: accessId,
        summary: `Revoked user access (${accessId})`,
      });
      return;
    }

    await deleteDoc(doc(db, COLLECTION_NAME, accessId));
    void logAuditEvent({
      action: 'access',
      collection: COLLECTION_NAME,
      entity: 'User Access',
      recordId: accessId,
      summary: `Revoked user access (${accessId})`,
    });
  } catch (error) {
    console.error("Error revoking access:", error);
    throw error;
  }
};

export const updateAccessRole = async (accessId: string, role: 'admin' | 'viewer' | 'store_owner') => {
  try {
    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      sqlDb.run(`UPDATE userFarmAccess SET role = ? WHERE id = ?`, [role, accessId]);
      await persistSqliteDb();
      void logAuditEvent({
        action: 'access',
        collection: COLLECTION_NAME,
        entity: 'User Access',
        recordId: accessId,
        summary: `Updated user access role to ${role}`,
        metadata: { role },
      });
      return;
    }

    await updateDoc(doc(db, COLLECTION_NAME, accessId), { role });
    void logAuditEvent({
      action: 'access',
      collection: COLLECTION_NAME,
      entity: 'User Access',
      recordId: accessId,
      summary: `Updated user access role to ${role}`,
      metadata: { role },
    });
  } catch (error) {
    console.error("Error updating access role:", error);
    throw error;
  }
};