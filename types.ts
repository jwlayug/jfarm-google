import React from 'react';

// --- UI Types (Existing) ---

export interface NavItem {
  label: string;
  icon: React.ComponentType<any>;
  active?: boolean;
}

export interface Deal {
  id: string;
  name: string;
  email: string;
  amount: number;
  avatar: string;
}

export interface StatData {
  label: string;
  value: string;
  trend: number; // percentage
  trendUp: boolean;
  data: number[]; // for sparkline
  color: string;
  icon: any;
}

export interface RevenueData {
  name: string;
  sales: number;
  revenue: number;
  profit: number;
}

export interface TableRow {
  id: number;
  salesRep: { name: string; img: string };
  category: string;
  mail: string;
  location: string;
  date: string;
  status: 'Paid' | 'Pending' | 'Due';
}

// --- Domain Types (New Database Schema) ---

export interface Farm {
  id: string;
  name: string;
  createdAt: string;
}

export interface Employee {
  id: string;
  name: string;
  type: string; // e.g., 'Driver', 'Helper', 'Staff'
  // Optional: calculated fields for reports
  daysWorked?: number;
  daysAbsent?: number;
  totalWage?: number;
  unpaidDebt?: number;
}

export interface Group {
  id: string;
  name: string;
  wage: number;
  employees: string[]; // Employee IDs
  created_at: string;
}

export interface Travel {
  id: string;
  name: string;
  date?: string; // ISO Date YYYY-MM-DD
  land: string;
  driver: string; // Employee ID
  driverTip: number;
  plateNumber: string;
  destination: string;
  ticket?: string;
  ticketOwner?: string;
  tons: number;
  bags?: number;
  sugarcane_price?: number;
  molasses?: number;
  molasses_price?: number;
  groupId: string;
  pstc?: string;
  attendance: {
    employeeId: string;
    present: boolean;
  }[];
  expenses?: {
    id?: string;
    name: string;
    amount: number;
  }[];
  // Calculated fields for reports
  totalIncome?: number;
  totalExpenses?: number;
  netIncome?: number;
  reminder?: string;
  additionalPotMoney?: number;
  wage?: number;
}

export interface Work {
  id: string;
  type: string;
  wage: number;
  landId?: string;
  notes?: string;
  attendance: {
    employeeId: string; // References WorkEmployee
    status?: 'full' | 'half'; // Defaults to 'full' for legacy records
  }[];
  date: string;
  createdAt: string;
}

export interface WorkEmployee {
  id: string;
  name: string;
  type: 'regular' | 'irregular' | 'resign';
}

export interface Driver {
  id: string;
  employeeId: string;
  wage?: number;
}

export interface OtherExpense {
  id: string;
  name: string;
  description: string;
  amount: number;
  date: string;
}

export interface Debt {
  id: string;
  employeeId: string;
  amount: number;
  description: string;
  paid: boolean;
  date: string;
  type?: 'debt' | 'payment';
}

export interface LandExpense {
  id: string;
  landId: string;
  name: string;
  description: string;
  amount: number;
  date: string;
}

export interface Land {
  id: string;
  name: string;
  isRent?: boolean;
  rentDuration?: number;
  rentCost?: number;
  rentYears?: string;
  size?: string; // Hectares (String)
}

export interface Plate {
  id: string;
  name: string;
}

export interface TicketOwner {
  id: string;
  name: string;
}

export interface SmartAlertSettings {
  loansEnabled: boolean;
  loanDaysBefore: number;
  budgetsEnabled: boolean;
  budgetThresholdPercent: number;
  storeEnabled: boolean;
  storeLowStockThreshold: number;
  travelRemindersEnabled: boolean;
  customRemindersEnabled: boolean;
}

export interface CustomReminder {
  id: string;
  title: string;
  message?: string;
  dueDate: string; // YYYY-MM-DD
  daysBefore: number;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  createdAt: string;
}

export interface Destination {
  id: string;
  name: string;
  color: string;
}

export interface PaymentCycle {
  cycleId: string;
  payments: LoanPayment[];
  totalPaidThisCycle: number;
  cycleStart: string;
  cycleEnd?: string;
}

export interface Loan {
  id: string;
  description: string;
  loanDate: string;
  dueDate: string;
  totalAmount: number;
  remainingBalance: number;
  totalPaidCurrent: number;
  totalPaidLifetime: number;
  paid: boolean;
  payments?: LoanPayment[];
  renewals?: LoanRenewal[];
  paymentHistory?: PaymentCycle[];
  createdAt: string;
  updatedAt: string;
  isArchived?: boolean;
  usages?: LoanUsage[];
}

export interface LoanPayment {
  id: string;
  loanId: string;
  amount: number;
  paymentDate: string;
  otherExpenseId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoanRenewal {
  id: string;
  loanId: string;
  previousDueDate: string;
  newDueDate: string;
  renewedAt: string;
  previousRemainingBalance?: number;
  newRemainingBalance?: number;
  termLengthMonths?: number;
}

export interface LoanUsage {
  id: string;
  loanId: string;
  description: string;
  amount: number;
  usageDate: string;
  createdAt: string;
  updatedAt: string;
  otherExpenseId?: string;
}

export interface SugarcaneEntry {
  id: number;
  price: number;
  bags: number;
}

export interface MolassesEntry {
  id: number;
  price: number;
  kilos: number;
}

export interface CalculatorComputation {
  id: string;
  receiptTitle: string;
  signatureName: string;
  sugarcaneEntries: SugarcaneEntry[];
  molassesEntries: MolassesEntry[];
  totalSugarcane: number;
  totalMolasses: number;
  grandTotal: number;
  createdAt: string; // ISO Date
}

// --- Permissions ---

export interface UserFarmAccess {
  id: string;
  userId: string; // Firebase Auth UID
  email?: string; // For display purposes
  farmId: string; // Farm ID, or 'ROOT' for global admin
  role: 'admin' | 'viewer' | 'store_owner';
  createdAt: string;
}

export interface PermissionContext {
  isAdmin: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canCreate: boolean;
  canView: boolean;
  accessibleFarmIds: string[];
  role: 'admin' | 'viewer' | 'store_owner' | 'none';
}

// --- Store Types ---

export interface StoreItem {
  id: string;
  name: string;
  description?: string;
  price: number;
  stock?: number; // Optional tracking (stored in main unit, e.g. boxes)
  category?: string;
  allowPieceSale?: boolean;
  unitName?: string; // e.g. 'box', 'pack' (default 'box')
  piecesPerUnit?: number; // e.g. 20 pieces per box
  piecePrice?: number; // e.g. ₱10 per piece
}

export interface StorePurchase {
  id: string;
  employeeId: string;
  employeeName: string;
  buyerType?: 'employee' | 'owner' | 'work' | 'other';
  items: {
    itemId: string;
    name: string;
    quantity: number;
    priceAtPurchase: number;
    unitType?: 'unit' | 'piece';
    unitLabel?: string;
    stockDeducted?: number; // Amount deducted from StoreItem.stock (in main units)
  }[];
  totalAmount: number;
  isPaid: boolean;
  date: string; // ISO string
  createdAt: any; // Firestore timestamp
}

export interface StoreReceipt {
  id: string;
  receiptNumber: string;
  date: string;
  employeeIds: string[];
  employeeNames: string[]; // Snapshot for display
  totalAmount: number;
  transactionIds: string[];
  itemsSnapshot: {
    name: string;
    quantity: number;
    amount: number;
  }[];
  createdAt: string;
}

// --- Budgeting Types ---

export interface Budget {
  id: string;
  name?: string;
  amount: number;
  startDate: string; // ISO Date YYYY-MM-DD
  endDate: string; // ISO Date YYYY-MM-DD
  createdAt: string;
  isClosed?: boolean;
  surplus?: number;
}

export interface BudgetUsage {
  id: string;
  budgetId: string;
  description: string;
  amount: number;
  usageDate: string; // ISO Date YYYY-MM-DD
  createdAt: string;
}

// --- Audit Trail Types ---

export type AuditAction =
  | 'create'
  | 'update'
  | 'delete'
  | 'restore'
  | 'reset'
  | 'migrate'
  | 'access'
  | 'auth';

export interface AuditChange {
  from?: any;
  to?: any;
}

export interface AuditLog {
  id: string;
  action: AuditAction;
  entity: string;
  collection: string;
  recordId?: string;
  summary: string;
  userId: string;
  userEmail: string;
  farmId: string | null;
  timestamp: string; // ISO DateTime string
  changes?: Record<string, AuditChange>;
  metadata?: Record<string, any>;
}