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
    await addDoc(collection(db, COLLECTION_NAME), {
        ...access,
        createdAt: new Date().toISOString()
    });
  } catch (error) {
      console.error("Error granting access:", error);
      throw error;
  }
};

export const revokeAccess = async (accessId: string) => {
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, accessId));
  } catch (error) {
      console.error("Error revoking access:", error);
      throw error;
  }
};

export const updateAccessRole = async (accessId: string, role: 'admin' | 'viewer') => {
    try {
        await updateDoc(doc(db, COLLECTION_NAME, accessId), { role });
    } catch (error) {
        console.error("Error updating access role:", error);
        throw error;
    }
};