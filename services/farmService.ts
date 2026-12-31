
import { 
  collection, 
  getDocs, 
  addDoc, 
  query,
  orderBy,
  writeBatch,
  deleteDoc,
  doc
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { isSqliteMode } from '../lib/dbBackend';
import {
  getSqliteDb,
  persistSqliteDb,
  generateSqliteId,
  querySqliteRows,
} from '../lib/sqliteDb';
import { Farm } from '../types';
import { logAuditEvent } from './auditService';

const COLLECTION_NAME = 'farms';

// List of all subcollections that need to be cleaned up when a farm is deleted
const SUB_COLLECTIONS = [
  'employees', 'groups', 'travels', 'lands', 'plates',
  'destinations', 'drivers', 'debts', 'expenses', 'loans',
  'works', 'workEmployees', 'computations', 'landExpenses',
  'storeItems', 'storePurchases', 'storeReceipts',
  'budgets', 'budgetUsages', 'auditLogs'
];

export const addFarm = async (name: string): Promise<Farm> => {
  try {
    const now = new Date().toISOString();
    const farmData = {
      name,
      createdAt: now
    };

    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      const id = generateSqliteId('farm');
      sqlDb.run(
        `INSERT INTO farms (id, name, createdAt) VALUES (?, ?, ?)`,
        [id, name, now]
      );
      await persistSqliteDb();
      void logAuditEvent({
        action: 'create',
        collection: COLLECTION_NAME,
        entity: 'Farms',
        recordId: id,
        summary: `Created Farm "${name}"`,
        farmId: id,
        metadata: farmData,
      });
      return { id, ...farmData };
    }
    
    const docRef = await addDoc(collection(db, COLLECTION_NAME), farmData);
    void logAuditEvent({
      action: 'create',
      collection: COLLECTION_NAME,
      entity: 'Farms',
      recordId: docRef.id,
      summary: `Created Farm "${name}"`,
      farmId: docRef.id,
      metadata: farmData,
    });
    return { id: docRef.id, ...farmData };
  } catch (error) {
    console.error("Error adding farm: ", error);
    throw error;
  }
};

export const getFarms = async (): Promise<Farm[]> => {
  try {
    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      const rows = querySqliteRows(
        sqlDb,
        `SELECT id, name, createdAt FROM farms ORDER BY createdAt ASC`
      );
      return rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        createdAt: String(r.createdAt),
      }));
    }

    const q = query(collection(db, COLLECTION_NAME), orderBy('createdAt', 'asc'));
    const querySnapshot = await getDocs(q);
    
    const farms: Farm[] = [];
    querySnapshot.forEach((doc) => {
      farms.push({ id: doc.id, ...doc.data() } as Farm);
    });
    
    return farms;
  } catch (error) {
    console.error("Error fetching farms: ", error);
    throw error;
  }
};

export const deleteFarm = async (farmId: string): Promise<void> => {
  try {
    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      sqlDb.run(`DELETE FROM records WHERE collection LIKE ?`, [`farms/${farmId}/%`]);
      sqlDb.run(`DELETE FROM farms WHERE id = ?`, [farmId]);
      await persistSqliteDb();
      void logAuditEvent({
        action: 'delete',
        collection: COLLECTION_NAME,
        entity: 'Farms',
        recordId: farmId,
        summary: `Deleted Farm (${farmId})`,
        farmId: null,
      });
      return;
    }

    // 1. Delete all subcollections
    // Firestore does not delete subcollections automatically. We must do it manually.
    for (const subCol of SUB_COLLECTIONS) {
      const subColRef = collection(db, COLLECTION_NAME, farmId, subCol);
      const snapshot = await getDocs(subColRef);
      
      if (snapshot.empty) continue;

      // Batch delete (max 500 per batch)
      const chunks = [];
      let currentChunk: any[] = [];
      
      snapshot.docs.forEach(doc => {
        currentChunk.push(doc);
        if (currentChunk.length === 400) {
          chunks.push([...currentChunk]);
          currentChunk = [];
        }
      });
      if (currentChunk.length > 0) chunks.push(currentChunk);

      for (const chunk of chunks) {
        const batch = writeBatch(db);
        chunk.forEach((docSnap: any) => {
          batch.delete(docSnap.ref);
        });
        await batch.commit();
      }
    }

    // 2. Delete the farm document itself
    await deleteDoc(doc(db, COLLECTION_NAME, farmId));
    void logAuditEvent({
      action: 'delete',
      collection: COLLECTION_NAME,
      entity: 'Farms',
      recordId: farmId,
      summary: `Deleted Farm (${farmId})`,
      farmId: null,
    });
    
  } catch (error) {
    console.error("Error deleting farm: ", error);
    throw error;
  }
};
