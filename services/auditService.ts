import { addDoc, collection } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getCurrentAuthUser } from '../lib/authAdapter';
import { isSqliteMode } from '../lib/dbBackend';
import {
  getSqliteDb,
  persistSqliteDb,
  generateSqliteId,
  notifySqliteCollection,
} from '../lib/sqliteDb';
import { AuditAction, AuditChange } from '../types';

const ENTITY_LABELS: Record<string, string> = {
  employees: 'Employees',
  groups: 'Groups',
  travels: 'Travels',
  lands: 'Lands',
  plates: 'Plates',
  ticketOwners: 'Ticket Owners',
  destinations: 'Destinations',
  drivers: 'Drivers',
  debts: 'Debts',
  expenses: 'Expenses',
  landExpenses: 'Land Expenses',
  loans: 'Loans',
  computations: 'Calculator',
  works: 'Work',
  workEmployees: 'Work Employees',
  storeItems: 'Store Items',
  storePurchases: 'Store Purchases',
  storeReceipts: 'Store Receipts',
  budgets: 'Budgets',
  budgetUsages: 'Budget Usages',
  customReminders: 'Custom Reminders',
  farms: 'Farms',
  userFarmAccess: 'User Access',
  system: 'System',
};

export function formatEntityLabel(collectionName: string): string {
  const leaf = collectionName.split('/').pop() || collectionName;
  return ENTITY_LABELS[leaf] || leaf.charAt(0).toUpperCase() + leaf.slice(1);
}

export function extractRecordLabel(data: Record<string, any> | null | undefined): string {
  if (!data) return '';
  if (typeof data.name === 'string' && data.name.trim()) return data.name.trim();
  if (typeof data.receiptNumber === 'string' && data.receiptNumber.trim()) return `#${data.receiptNumber.trim()}`;
  if (typeof data.description === 'string' && data.description.trim()) return data.description.trim();
  if (typeof data.ticket === 'string' && data.ticket.trim()) return `Ticket #${data.ticket.trim()}`;
  if (typeof data.email === 'string' && data.email.trim()) return data.email.trim();
  if (typeof data.date === 'string' && data.date.trim()) return data.date.trim();
  if (typeof data.type === 'string' && data.type.trim()) return data.type.trim();
  return '';
}

function sanitizeForFirestore(value: any): any {
  if (value === undefined) return null;
  if (value === null || typeof value !== 'object') return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value.map(item => sanitizeForFirestore(item));
  }
  const out: Record<string, any> = {};
  Object.entries(value).forEach(([k, v]) => {
    if (v !== undefined) {
      out[k] = sanitizeForFirestore(v);
    }
  });
  return out;
}

function summarizeValue(val: any): any {
  if (val === undefined) return null;
  if (val === null || typeof val !== 'object') return val;
  if (Array.isArray(val)) {
    if (val.length > 8) {
      return `[${val.length} items]`;
    }
    return sanitizeForFirestore(val);
  }
  return sanitizeForFirestore(val);
}

export function buildFieldChanges(
  before: Record<string, any> | null | undefined,
  after: Record<string, any> | null | undefined,
): Record<string, AuditChange> | undefined {
  if (!after) return undefined;
  const changes: Record<string, AuditChange> = {};

  Object.keys(after).forEach((key) => {
    if (key === 'id' || key === 'updatedAt') return;
    const nextVal = after[key];
    if (nextVal === undefined) return;
    const prevVal = before ? before[key] : undefined;

    if (JSON.stringify(prevVal ?? null) !== JSON.stringify(nextVal ?? null)) {
      changes[key] = {
        from: summarizeValue(prevVal),
        to: summarizeValue(nextVal),
      };
    }
  });

  return Object.keys(changes).length > 0 ? changes : undefined;
}

export interface LogAuditParams {
  action: AuditAction;
  collection: string;
  entity?: string;
  recordId?: string;
  summary: string;
  farmId?: string | null;
  changes?: Record<string, AuditChange>;
  metadata?: Record<string, any>;
}

/**
 * Logs an audit event to `farms/{farmId}/auditLogs` (or root `auditLogs`).
 * Never throws so auditing never disrupts primary database operations.
 */
export async function logAuditEvent(params: LogAuditParams): Promise<void> {
  try {
    const leafCol = params.collection.split('/').pop() || params.collection;
    if (leafCol === 'auditLogs') return;

    const currentUser = getCurrentAuthUser();
    const userId = currentUser?.uid || 'system';
    const userEmail = currentUser?.email || currentUser?.displayName || userId;
    const resolvedFarmId = params.farmId !== undefined
      ? params.farmId
      : (localStorage.getItem('activeFarmId') || null);

    const payload: Record<string, any> = {
      action: params.action,
      entity: params.entity || formatEntityLabel(leafCol),
      collection: leafCol,
      summary: params.summary,
      userId,
      userEmail,
      farmId: resolvedFarmId,
      timestamp: new Date().toISOString(),
    };

    if (params.recordId) payload.recordId = params.recordId;
    if (params.changes && Object.keys(params.changes).length > 0) {
      payload.changes = sanitizeForFirestore(params.changes);
    }
    if (params.metadata && Object.keys(params.metadata).length > 0) {
      payload.metadata = sanitizeForFirestore(params.metadata);
    }

    if (isSqliteMode()) {
      const sqlDb = await getSqliteDb();
      const targetCol = resolvedFarmId
        ? `farms/${resolvedFarmId}/auditLogs`
        : 'auditLogs';
      const id = generateSqliteId('aud');
      const now = new Date().toISOString();
      sqlDb.run(
        `INSERT INTO records (id, collection, data, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`,
        [id, targetCol, JSON.stringify(payload), now, now]
      );
      await persistSqliteDb();
      notifySqliteCollection(targetCol);
      return;
    }

    const colRef = resolvedFarmId
      ? collection(db, 'farms', resolvedFarmId, 'auditLogs')
      : collection(db, 'auditLogs');

    await addDoc(colRef, payload);
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}
