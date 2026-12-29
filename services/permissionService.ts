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
import { UserFarmAccess } from '../types';
import { logAuditEvent } from './auditService';

const COLLECTION_NAME = 'userFarmAccess';

export const getUserAccess = async (userId: string): Promise<UserFarmAccess[]> => {
  try {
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
    const snapshot = await getDocs(collection(db, COLLECTION_NAME));
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as UserFarmAccess));
  } catch (error) {
    console.error("Error fetching all user access:", error);
    return [];
  }
}

export const grantAccess = async (access: Omit<UserFarmAccess, 'id' | 'createdAt'>) => {
  try {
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