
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
import {
  logAuditEvent,
  formatEntityLabel,
  extractRecordLabel,
  buildFieldChanges,
} from '../services/auditService';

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
    const docRef = await addDoc(collection(this.db, this.collectionName), data);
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
