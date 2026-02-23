import {
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    query,
    orderBy
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Budget, BudgetUsage } from '../types';

export const getBudgets = async (farmId: string): Promise<Budget[]> => {
    try {
        const q = query(
            collection(db, `farms/${farmId}/budgets`),
            orderBy('createdAt', 'desc')
        );
        const querySnapshot = await getDocs(q);
        const budgets: Budget[] = [];
        querySnapshot.forEach((doc) => {
            budgets.push({ id: doc.id, ...doc.data() } as Budget);
        });
        return budgets;
    } catch (error) {
        console.error("Error fetching budgets: ", error);
        throw error;
    }
};

export const addBudget = async (farmId: string, budget: Omit<Budget, 'id'>): Promise<Budget> => {
    try {
        const docRef = await addDoc(collection(db, `farms/${farmId}/budgets`), budget);
        return { id: docRef.id, ...budget };
    } catch (error) {
        console.error("Error adding budget: ", error);
        throw error;
    }
};

export const updateBudget = async (farmId: string, id: string, data: Partial<Budget>): Promise<void> => {
    try {
        const docRef = doc(db, `farms/${farmId}/budgets`, id);
        await updateDoc(docRef, data);
    } catch (error) {
        console.error("Error updating budget: ", error);
        throw error;
    }
};

export const deleteBudget = async (farmId: string, id: string): Promise<void> => {
    try {
        await deleteDoc(doc(db, `farms/${farmId}/budgets`, id));
    } catch (error) {
        console.error("Error deleting budget: ", error);
        throw error;
    }
};

export const addBudgetUsage = async (farmId: string, usage: Omit<BudgetUsage, 'id'>): Promise<BudgetUsage> => {
    try {
        const docRef = await addDoc(collection(db, `farms/${farmId}/budgetUsages`), usage);
        return { id: docRef.id, ...usage };
    } catch (error) {
        console.error("Error adding budget usage: ", error);
        throw error;
    }
};

export const updateBudgetUsage = async (farmId: string, id: string, data: Partial<BudgetUsage>): Promise<void> => {
    try {
        const docRef = doc(db, `farms/${farmId}/budgetUsages`, id);
        await updateDoc(docRef, data);
    } catch (error) {
        console.error("Error updating budget usage: ", error);
        throw error;
    }
};

export const deleteBudgetUsage = async (farmId: string, id: string): Promise<void> => {
    try {
        await deleteDoc(doc(db, `farms/${farmId}/budgetUsages`, id));
    } catch (error) {
        console.error("Error deleting budget usage: ", error);
        throw error;
    }
};
