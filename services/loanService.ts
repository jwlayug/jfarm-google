
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  query,
  orderBy,
  where
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Loan, LoanPayment, LoanUsage } from '../types';
import { logAuditEvent } from './auditService';

const COLLECTION_NAME = 'loans';
const EXPENSES_COLLECTION = 'expenses';

// Helper to get collection reference based on farm context
const getCollectionRef = (colName: string, farmId?: string | null) => {
  if (farmId) {
    return collection(db, 'farms', farmId, colName);
  }
  return collection(db, colName);
};

// Helper to get doc reference based on farm context
const getDocRef = (colName: string, id: string, farmId?: string | null) => {
  if (farmId) {
    return doc(db, 'farms', farmId, colName, id);
  }
  return doc(db, colName, id);
};

// --- CREATE ---
export const addLoan = async (loanData: Omit<Loan, 'id' | 'payments' | 'usages' | 'createdAt' | 'updatedAt'>, farmId?: string | null): Promise<Loan> => {
  try {
    const now = new Date().toISOString();
    const newLoan: Omit<Loan, 'id'> = {
      ...loanData,
      remainingBalance: loanData.totalAmount,
      totalPaidCurrent: 0,
      totalPaidLifetime: 0,
      paid: false,
      payments: [],
      usages: [],
      createdAt: now,
      updatedAt: now
    };

    const docRef = await addDoc(getCollectionRef(COLLECTION_NAME, farmId), newLoan);
    void logAuditEvent({
      action: 'create',
      collection: COLLECTION_NAME,
      entity: 'Loans',
      recordId: docRef.id,
      summary: `Added Loan "${loanData.description}" (₱${loanData.totalAmount.toLocaleString()})`,
      farmId: farmId ?? null,
      metadata: newLoan as Record<string, any>,
    });
    return { id: docRef.id, ...newLoan };
  } catch (error) {
    console.error("Error adding loan: ", error);
    throw error;
  }
};

// --- READ ---
export const getLoans = async (farmId?: string | null): Promise<Loan[]> => {
  try {
    // Removed orderBy constraint to ensure all loans show up
    const q = query(getCollectionRef(COLLECTION_NAME, farmId));
    const querySnapshot = await getDocs(q);

    const loans: Loan[] = [];
    querySnapshot.forEach((doc) => {
      loans.push({ id: doc.id, ...doc.data() } as Loan);
    });

    // Sort client-side
    return loans.sort((a, b) => {
      // Primary Sort: Active First (False < True)
      if (a.paid !== b.paid) {
        return (a.paid === b.paid) ? 0 : a.paid ? 1 : -1;
      }
      // Secondary Sort: Due Date Ascending
      const dateA = a.dueDate ? new Date(a.dueDate).getTime() : 0;
      const dateB = b.dueDate ? new Date(b.dueDate).getTime() : 0;
      return dateA - dateB;
    });
  } catch (error) {
    console.error("Error fetching loans: ", error);
    throw error;
  }
};

// --- UPDATE LOAN DETAILS ---
export const updateLoan = async (id: string, data: Partial<Loan>, farmId?: string | null): Promise<void> => {
  try {
    const loanRef = getDocRef(COLLECTION_NAME, id, farmId);
    const now = new Date().toISOString();

    await updateDoc(loanRef, { ...data, updatedAt: now });
    void logAuditEvent({
      action: 'update',
      collection: COLLECTION_NAME,
      entity: 'Loans',
      recordId: id,
      summary: `Updated Loan${data.description ? ` "${data.description}"` : ''}`,
      farmId: farmId ?? null,
      metadata: data as Record<string, any>,
    });
  } catch (error) {
    console.error("Error updating loan: ", error);
    throw error;
  }
};

// --- ADD PAYMENT ---
export const addLoanPayment = async (loanId: string, payment: Omit<LoanPayment, 'id' | 'createdAt' | 'updatedAt'>, farmId?: string | null): Promise<void> => {
  try {
    const loanRef = getDocRef(COLLECTION_NAME, loanId, farmId);
    const loanSnap = await getDoc(loanRef);

    if (loanSnap.exists()) {
      const loanData = loanSnap.data() as Loan;
      const now = new Date().toISOString();

      // Create a linked Expense record in the correct scope (Farm or Root)
      let expenseId: string | undefined;
      try {
        const expenseRef = await addDoc(getCollectionRef(EXPENSES_COLLECTION, farmId), {
          name: 'Loan Payment',
          description: `Payment for loan: ${loanData.description}`,
          amount: payment.amount,
          date: payment.paymentDate,
          category: 'Loan Repayment',
          relatedLoanId: loanId, // Link for cascade delete
          created_at: now
        });
        expenseId = expenseRef.id;
      } catch (e) {
        console.error("Failed to create linked expense record", e);
      }

      const newPayment: LoanPayment = {
        id: Date.now().toString(),
        ...payment,
        otherExpenseId: expenseId,
        createdAt: now,
        updatedAt: now
      };

      const updatedPayments = [...(loanData.payments || []), newPayment];
      const newTotalPaidCurrent = (loanData.totalPaidCurrent || 0) + payment.amount;
      const newTotalPaidLifetime = (loanData.totalPaidLifetime || 0) + payment.amount;
      const newRemainingBalance = (loanData.totalAmount) - newTotalPaidCurrent;
      const isPaid = newRemainingBalance <= 0;

      await updateDoc(loanRef, {
        payments: updatedPayments,
        totalPaidCurrent: newTotalPaidCurrent,
        totalPaidLifetime: newTotalPaidLifetime,
        remainingBalance: Math.max(0, newRemainingBalance),
        paid: isPaid,
        updatedAt: now
      });
      void logAuditEvent({
        action: 'update',
        collection: COLLECTION_NAME,
        entity: 'Loans',
        recordId: loanId,
        summary: `Added Loan Payment ₱${payment.amount.toLocaleString()} for "${loanData.description}"`,
        farmId: farmId ?? null,
        metadata: { paymentAmount: payment.amount, paymentDate: payment.paymentDate },
      });
    }
  } catch (error) {
    console.error("Error adding payment: ", error);
    throw error;
  }
};

// --- ADD USAGE ---
export const addLoanUsage = async (loanId: string, usage: Omit<LoanUsage, 'id' | 'createdAt' | 'updatedAt'>, farmId?: string | null): Promise<void> => {
  try {
    const loanRef = getDocRef(COLLECTION_NAME, loanId, farmId);
    const loanSnap = await getDoc(loanRef);

    if (loanSnap.exists()) {
      const loanData = loanSnap.data() as Loan;
      const now = new Date().toISOString();

      // Create a linked Expense record for the usage
      let expenseId: string | undefined;
      try {
        const expenseRef = await addDoc(getCollectionRef(EXPENSES_COLLECTION, farmId), {
          name: 'Loan Usage',
          description: `${usage.description} - Loan: ${loanData.description}`,
          amount: usage.amount,
          date: usage.usageDate,
          category: 'Loan Usage',
          relatedLoanId: loanId, // Link for cascade delete
          created_at: now
        });
        expenseId = expenseRef.id;
      } catch (e) {
        console.error("Failed to create linked expense record for usage", e);
      }

      const newUsage: LoanUsage = {
        id: Date.now().toString(),
        ...usage,
        otherExpenseId: expenseId, // Store reference to the expense
        createdAt: now,
        updatedAt: now
      };

      const updatedUsages = [...(loanData.usages || []), newUsage];

      await updateDoc(loanRef, {
        usages: updatedUsages,
        updatedAt: now
      });
      void logAuditEvent({
        action: 'update',
        collection: COLLECTION_NAME,
        entity: 'Loans',
        recordId: loanId,
        summary: `Added Loan Usage "${usage.description}" (₱${usage.amount.toLocaleString()}) on "${loanData.description}"`,
        farmId: farmId ?? null,
        metadata: { usageAmount: usage.amount, usageDate: usage.usageDate },
      });
    }
  } catch (error) {
    console.error("Error adding usage: ", error);
    throw error;
  }
};

// --- DELETE USAGE ---
export const deleteLoanUsage = async (loanId: string, usageId: string, farmId?: string | null): Promise<void> => {
  try {
    const loanRef = getDocRef(COLLECTION_NAME, loanId, farmId);
    const loanSnap = await getDoc(loanRef);

    if (loanSnap.exists()) {
      const loanData = loanSnap.data() as Loan;
      const now = new Date().toISOString();

      // Find the usage to delete
      const usageToDelete = (loanData.usages || []).find(u => u.id === usageId);

      if (usageToDelete) {
        // 1. Delete linked expense if it exists
        if (usageToDelete.otherExpenseId) {
          try {
            // We need to find the expense by ID. The ID is stored in otherExpenseId.
            // However, getDocRef for expenses expects an ID, but we might be in a farm context or root context.
            // We need to be careful. The helper getDocRef handles farmId context.
            // Let's assume otherExpenseId is the document ID in the 'expenses' collection (within farm or root).
            const expenseRef = getDocRef(EXPENSES_COLLECTION, usageToDelete.otherExpenseId, farmId);
            await deleteDoc(expenseRef);
          } catch (e) {
            console.warn("Failed to delete linked expense for usage", e);
          }
        }

        // 2. Remove from usages array
        const updatedUsages = (loanData.usages || []).filter(u => u.id !== usageId);

        // 3. Update loan doc
        await updateDoc(loanRef, {
          usages: updatedUsages,
          updatedAt: now
        });
        void logAuditEvent({
          action: 'delete',
          collection: COLLECTION_NAME,
          entity: 'Loans',
          recordId: loanId,
          summary: `Deleted Loan Usage "${usageToDelete.description}" (₱${usageToDelete.amount.toLocaleString()}) from "${loanData.description}"`,
          farmId: farmId ?? null,
        });
      }
    }
  } catch (error) {
    console.error("Error deleting loan usage: ", error);
    throw error;
  }
};

// --- DELETE PAYMENT ---
export const deleteLoanPayment = async (loanId: string, paymentId: string, farmId?: string | null): Promise<void> => {
  try {
    const loanRef = getDocRef(COLLECTION_NAME, loanId, farmId);
    const loanSnap = await getDoc(loanRef);

    if (loanSnap.exists()) {
      const loanData = loanSnap.data() as Loan;
      const now = new Date().toISOString();

      // Find the payment to delete
      const paymentToDelete = (loanData.payments || []).find(p => p.id === paymentId);

      if (paymentToDelete) {
        // 1. Delete linked expense if it exists
        if (paymentToDelete.otherExpenseId) {
          try {
            const expenseRef = getDocRef(EXPENSES_COLLECTION, paymentToDelete.otherExpenseId, farmId);
            await deleteDoc(expenseRef);
          } catch (e) {
            console.warn("Failed to delete linked expense for payment", e);
          }
        }

        // 2. Remove from payments array
        const updatedPayments = (loanData.payments || []).filter(p => p.id !== paymentId);

        // 3. Update totals
        const newTotalPaidCurrent = (loanData.totalPaidCurrent || 0) - paymentToDelete.amount;
        const newTotalPaidLifetime = (loanData.totalPaidLifetime || 0) - paymentToDelete.amount;
        const newRemainingBalance = (loanData.totalAmount) - newTotalPaidCurrent;
        const isPaid = newRemainingBalance <= 0;

        // 4. Update loan doc
        await updateDoc(loanRef, {
          payments: updatedPayments,
          totalPaidCurrent: Math.max(0, newTotalPaidCurrent),
          totalPaidLifetime: Math.max(0, newTotalPaidLifetime),
          remainingBalance: Math.max(0, newRemainingBalance),
          paid: isPaid,
          updatedAt: now
        });
        void logAuditEvent({
          action: 'delete',
          collection: COLLECTION_NAME,
          entity: 'Loans',
          recordId: loanId,
          summary: `Deleted Loan Payment ₱${paymentToDelete.amount.toLocaleString()} from "${loanData.description}"`,
          farmId: farmId ?? null,
        });
      }
    }
  } catch (error) {
    console.error("Error deleting loan payment: ", error);
    throw error;
  }
};

// --- DELETE ---
export const deleteLoan = async (id: string, farmId?: string | null): Promise<void> => {
  try {
    // 1. Delete all related expenses (Payments & Renewals & Usages)
    try {
      // Query the correct expenses collection (Active Farm or Root)
      const expensesQuery = query(getCollectionRef(EXPENSES_COLLECTION, farmId), where('relatedLoanId', '==', id));
      const expensesSnap = await getDocs(expensesQuery);

      const deletePromises = expensesSnap.docs.map(docSnap => deleteDoc(docSnap.ref));
      if (deletePromises.length > 0) {
        await Promise.all(deletePromises);
      }
    } catch (expError) {
      console.warn("Service Warning: Failed to clean up related expenses. Check Firestore Indexes.", expError);
    }

    // 2. Delete the loan document itself
    await deleteDoc(getDocRef(COLLECTION_NAME, id, farmId));
    void logAuditEvent({
      action: 'delete',
      collection: COLLECTION_NAME,
      entity: 'Loans',
      recordId: id,
      summary: `Deleted Loan (${id})`,
      farmId: farmId ?? null,
    });
  } catch (error) {
    console.error("Service Error: Error deleting loan: ", error);
    throw error;
  }
};

// --- RENEW (Reset Cycle) ---
export const renewLoan = async (id: string, newDueDate: string, renewalPaymentAmount: number, farmId?: string | null): Promise<void> => {
  try {
    const loanRef = getDocRef(COLLECTION_NAME, id, farmId);
    const loanSnap = await getDoc(loanRef);

    if (loanSnap.exists()) {
      const loanData = loanSnap.data() as Loan;
      const now = new Date().toISOString();
      let expenseId: string | undefined;

      // Record renewal payment as an expense if amount > 0
      if (renewalPaymentAmount > 0) {
        try {
          const expRef = await addDoc(getCollectionRef(EXPENSES_COLLECTION, farmId), {
            name: 'Loan Renewal Payment',
            description: `Renewal payment for loan: ${loanData.description}`,
            amount: renewalPaymentAmount,
            date: new Date().toISOString().split('T')[0],
            category: 'Loan Renewal',
            relatedLoanId: id, // Link for cascade delete
            created_at: now
          });
          expenseId = expRef.id;
        } catch (e) {
          console.error("Failed to create renewal expense record", e);
        }
      }

      // 1. Usage (Reduces Available Usage - acts as a deduction from proceeds)
      // We reset usages array, and add the renewal deduction if applicable.
      const newUsages: LoanUsage[] = [];
      if (renewalPaymentAmount > 0) {
        newUsages.push({
          id: Date.now().toString(),
          loanId: id,
          description: 'Renewal Deduction',
          amount: renewalPaymentAmount,
          usageDate: new Date().toISOString().split('T')[0],
          createdAt: now,
          updatedAt: now,
          otherExpenseId: expenseId
        });
      }

      // 2. Payment (Cleared - Full reset of loan balance)
      // We do NOT add the renewal amount here because the user requested not to deduct it from remaining balance.
      const newPayments: LoanPayment[] = [];

      // Reset remaining balance to the original full amount
      const newBalance = loanData.totalAmount;

      await updateDoc(loanRef, {
        remainingBalance: newBalance, // Full reset
        totalPaidCurrent: 0, // Reset paid amount
        dueDate: newDueDate,
        paid: false,
        payments: newPayments, // Clear payments
        usages: newUsages, // Reset usages, but add the renewal deduction if any
        updatedAt: now
      });
      void logAuditEvent({
        action: 'update',
        collection: COLLECTION_NAME,
        entity: 'Loans',
        recordId: id,
        summary: `Renewed Loan "${loanData.description}" (Due: ${newDueDate})`,
        farmId: farmId ?? null,
        metadata: { newDueDate, renewalPaymentAmount },
      });
    }
  } catch (error) {
    console.error("Error renewing loan", error);
    throw error;
  }
}
