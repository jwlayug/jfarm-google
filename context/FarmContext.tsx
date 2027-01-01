import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { orderBy, limit } from 'firebase/firestore';
import { FirestoreService } from '../lib/FirestoreService';
import { getFarms, addFarm, deleteFarm } from '../services/farmService';
import { getUserAccess } from '../services/permissionService';
import { onAppAuthStateChanged } from '../lib/authAdapter';
import {
  Employee, Group, Travel, Land, Plate, TicketOwner,
  Destination, Driver, Debt, OtherExpense, Loan, Farm, CalculatorComputation,
  PermissionContext, UserFarmAccess, Work, WorkEmployee, LandExpense, StoreItem, StorePurchase, StoreReceipt,
  Budget, BudgetUsage, AuditLog, CustomReminder
} from '../types';

interface FarmContextType {
  farms: Farm[];
  activeFarmId: string | null;
  setActiveFarmId: (id: string | null) => void;
  createFarm: (name: string) => Promise<void>;
  removeFarm: (id: string) => Promise<void>;

  employees: Employee[];
  groups: Group[];
  travels: Travel[];
  lands: Land[];
  plates: Plate[];
  ticketOwners: TicketOwner[];
  destinations: Destination[];
  drivers: Driver[];
  debts: Debt[];
  expenses: OtherExpense[];
  landExpenses: LandExpense[];
  loans: Loan[];
  computations: CalculatorComputation[];
  works: Work[];
  workEmployees: WorkEmployee[];
  storeItems: StoreItem[];
  storePurchases: StorePurchase[];
  storeReceipts: StoreReceipt[];
  budgets: Budget[];
  budgetUsages: BudgetUsage[];
  customReminders: CustomReminder[];
  auditLogs: AuditLog[];

  // Permissions
  permissions: PermissionContext;

  // Status
  isLoading: boolean;
  error: Error | null;

  // Exposed Services for Mutations (Dynamic based on active farm)
  services: {
    employees: FirestoreService<Employee>;
    groups: FirestoreService<Group>;
    travels: FirestoreService<Travel>;
    lands: FirestoreService<Land>;
    plates: FirestoreService<Plate>;
    ticketOwners: FirestoreService<TicketOwner>;
    destinations: FirestoreService<Destination>;
    drivers: FirestoreService<Driver>;
    debts: FirestoreService<Debt>;
    expenses: FirestoreService<OtherExpense>;
    landExpenses: FirestoreService<LandExpense>;
    loans: FirestoreService<Loan>;
    computations: FirestoreService<CalculatorComputation>;
    works: FirestoreService<Work>;
    workEmployees: FirestoreService<WorkEmployee>;
    storeItems: FirestoreService<StoreItem>;
    storePurchases: FirestoreService<StorePurchase>;
    storeReceipts: FirestoreService<StoreReceipt>;
    budgets: FirestoreService<Budget>;
    budgetUsages: FirestoreService<BudgetUsage>;
    customReminders: FirestoreService<CustomReminder>;
  }
}

const FarmContext = createContext<FarmContextType | undefined>(undefined);

const DEFAULT_PERMISSIONS: PermissionContext = {
  isAdmin: false,
  canEdit: false,
  canDelete: false,
  canCreate: false,
  canView: false,
  accessibleFarmIds: [],
  role: 'none'
};

export const FarmProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // --- Farm State ---
  const [farms, setFarms] = useState<Farm[]>([]);
  const [activeFarmId, setActiveFarmId] = useState<string | null>(() => localStorage.getItem('activeFarmId'));
  const [userAccess, setUserAccess] = useState<UserFarmAccess[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isAccessLoaded, setIsAccessLoaded] = useState(false);

  // --- Data State ---
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [travels, setTravels] = useState<Travel[]>([]);
  const [lands, setLands] = useState<Land[]>([]);
  const [plates, setPlates] = useState<Plate[]>([]);
  const [ticketOwners, setTicketOwners] = useState<TicketOwner[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [drivers, setDrivers] = useState<Driver[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [expenses, setExpenses] = useState<OtherExpense[]>([]);
  const [landExpenses, setLandExpenses] = useState<LandExpense[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [computations, setComputations] = useState<CalculatorComputation[]>([]);
  const [works, setWorks] = useState<Work[]>([]);
  const [workEmployees, setWorkEmployees] = useState<WorkEmployee[]>([]);
  const [storeItems, setStoreItems] = useState<StoreItem[]>([]);
  const [storePurchases, setStorePurchases] = useState<StorePurchase[]>([]);
  const [storeReceipts, setStoreReceipts] = useState<StoreReceipt[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [budgetUsages, setBudgetUsages] = useState<BudgetUsage[]>([]);
  const [customReminders, setCustomReminders] = useState<CustomReminder[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [loadingState, setLoadingState] = useState({
    farms: true,
    employees: true, groups: true, travels: true, lands: true,
    plates: true, ticketOwners: true, destinations: true, drivers: true, debts: true,
    expenses: true, loans: true, computations: true,
    works: true, workEmployees: true, landExpenses: true,
    storeItems: true, storePurchases: true, storeReceipts: true,
    budgets: true, budgetUsages: true, customReminders: true
  });
  const [error, setError] = useState<Error | null>(null);

  // Helper to update loading state
  const loaded = (key: keyof typeof loadingState) => {
    setLoadingState(prev => ({ ...prev, [key]: false }));
  };

  // --- 0. Auth State & Permissions ---
  useEffect(() => {
    const unsubscribe = onAppAuthStateChanged(async (user) => {
      if (user) {
        setIsAccessLoaded(false);
        setCurrentUserId(user.uid);
        try {
          const accessRecords = await getUserAccess(user.uid);
          setUserAccess(accessRecords);
        } catch (e) {
          console.error("Failed to fetch permissions", e);
          setError(e as Error);
        } finally {
          setIsAccessLoaded(true);
        }
      } else {
        setCurrentUserId(null);
        setUserAccess([]);
        setIsAccessLoaded(true);
      }
    });
    return () => unsubscribe();
  }, []);

  // Calculate Permissions based on activeFarmId and userAccess
  const permissions = useMemo<PermissionContext>(() => {
    if (!currentUserId) return DEFAULT_PERMISSIONS;

    // Check if global admin
    const rootAccess = userAccess.find(a => a.farmId === 'ROOT' && a.role === 'admin');
    if (rootAccess) {
      return {
        isAdmin: true,
        canEdit: true,
        canDelete: true,
        canCreate: true,
        canView: true,
        accessibleFarmIds: ['ALL'],
        role: 'admin'
      };
    }

    const accessibleFarmIds = userAccess.map(a => a.farmId);

    // Check specific farm access
    if (activeFarmId) {
      const farmAccess = userAccess.find(a => a.farmId === activeFarmId);
      if (farmAccess) {
        const isEditor = farmAccess.role === 'admin'; // Admin on a farm = can edit
        const isStoreOwner = farmAccess.role === 'store_owner';
        return {
          isAdmin: false,
          canEdit: isEditor,
          canDelete: isEditor,
          canCreate: isEditor,
          canView: true, // Store owners need to view data
          accessibleFarmIds,
          role: farmAccess.role
        };
      }
    }

    return {
      ...DEFAULT_PERMISSIONS,
      accessibleFarmIds
    };
  }, [activeFarmId, userAccess, currentUserId]);

  // --- 1. Fetch Farms on Load ---
  useEffect(() => {
    if (!isAccessLoaded) return;

    const initFarms = async () => {
      try {
        const fetchedFarms = await getFarms();

        // Filter farms based on permissions
        let visibleFarms = fetchedFarms;
        if (!permissions.isAdmin && !permissions.accessibleFarmIds.includes('ALL')) {
          visibleFarms = fetchedFarms.filter(f => permissions.accessibleFarmIds.includes(f.id));
        }

        setFarms(visibleFarms);

        // If we have an active ID in local storage but it's not in the visible list, reset
        if (activeFarmId && !visibleFarms.find(f => f.id === activeFarmId)) {
          if (visibleFarms.length > 0) {
            setActiveFarmId(visibleFarms[0].id);
            localStorage.setItem('activeFarmId', visibleFarms[0].id);
          } else {
            setActiveFarmId(null);
            localStorage.removeItem('activeFarmId');
          }
        } else if (!activeFarmId && visibleFarms.length > 0) {
          // Default to first visible farm if none selected
          setActiveFarmId(visibleFarms[0].id);
          localStorage.setItem('activeFarmId', visibleFarms[0].id);
        }

        loaded('farms');
      } catch (e) {
        console.error("Failed to fetch farms", e);
        setError(e as Error);
        loaded('farms');
      }
    };

    initFarms();
  }, [isAccessLoaded, permissions.isAdmin, permissions.accessibleFarmIds.join(',')]);
  // Re-run when permission structure changes

  // Handler to switch farms
  const handleSetActiveFarm = (id: string | null) => {
    setEmployees([]);
    setGroups([]);
    setTravels([]);
    setLands([]);
    setPlates([]);
    setTicketOwners([]);
    setDestinations([]);
    setDrivers([]);
    setDebts([]);
    setExpenses([]);
    setLandExpenses([]);
    setLoans([]);
    setComputations([]);
    setWorks([]);
    setWorkEmployees([]);
    setStoreItems([]);
    setStorePurchases([]);
    setStoreReceipts([]);
    setBudgets([]);
    setBudgetUsages([]);
    setCustomReminders([]);
    setAuditLogs([]);

    setActiveFarmId(id);
    if (id) localStorage.setItem('activeFarmId', id);
    else localStorage.removeItem('activeFarmId');

    setLoadingState(prev => ({
      ...prev,
      employees: true, groups: true, travels: true, lands: true,
      plates: true, ticketOwners: true, destinations: true, drivers: true, debts: true,
      expenses: true, loans: true, computations: true,
      works: true, workEmployees: true, landExpenses: true,
      storeItems: true, storePurchases: true, storeReceipts: true,
      budgets: true, budgetUsages: true, customReminders: true
    }));
  };

  const handleCreateFarm = async (name: string) => {
    if (!permissions.canCreate) {
      throw new Error("Permission denied");
    }
    const newFarm = await addFarm(name);
    // In a real app, we might need to auto-grant access to the creator here if not Global Admin
    setFarms(prev => [...prev, newFarm]);
    handleSetActiveFarm(newFarm.id);
  };

  const handleRemoveFarm = async (id: string) => {
    if (!permissions.isAdmin) {
      throw new Error("Permission denied");
    }
    await deleteFarm(id);
    const updatedFarms = farms.filter(f => f.id !== id);
    setFarms(updatedFarms);

    if (activeFarmId === id) {
      if (updatedFarms.length > 0) {
        handleSetActiveFarm(updatedFarms[0].id);
      } else {
        handleSetActiveFarm(null);
      }
    }
  };

  // --- 2. Dynamic Services ---
  const services = useMemo(() => {
    const getPath = (col: string) => activeFarmId ? `farms/${activeFarmId}/${col}` : col;
    const opts = { farmId: activeFarmId };

    return {
      employees: new FirestoreService<Employee>(getPath('employees'), opts),
      groups: new FirestoreService<Group>(getPath('groups'), opts),
      travels: new FirestoreService<Travel>(getPath('travels'), opts),
      lands: new FirestoreService<Land>(getPath('lands'), opts),
      plates: new FirestoreService<Plate>(getPath('plates'), opts),
      ticketOwners: new FirestoreService<TicketOwner>(getPath('ticketOwners'), opts),
      destinations: new FirestoreService<Destination>(getPath('destinations'), opts),
      drivers: new FirestoreService<Driver>(getPath('drivers'), opts),
      debts: new FirestoreService<Debt>(getPath('debts'), opts),
      expenses: new FirestoreService<OtherExpense>(getPath('expenses'), opts),
      landExpenses: new FirestoreService<LandExpense>(getPath('landExpenses'), opts),
      loans: new FirestoreService<Loan>(getPath('loans'), opts),
      computations: new FirestoreService<CalculatorComputation>(getPath('computations'), opts),
      works: new FirestoreService<Work>(getPath('works'), opts),
      workEmployees: new FirestoreService<WorkEmployee>(getPath('workEmployees'), opts),
      storeItems: new FirestoreService<StoreItem>(getPath('storeItems'), opts),
      storePurchases: new FirestoreService<StorePurchase>(getPath('storePurchases'), opts),
      storeReceipts: new FirestoreService<StoreReceipt>(getPath('storeReceipts'), opts),
      budgets: new FirestoreService<Budget>(getPath('budgets'), opts),
      budgetUsages: new FirestoreService<BudgetUsage>(getPath('budgetUsages'), opts),
      customReminders: new FirestoreService<CustomReminder>(getPath('customReminders'), opts),
      auditLogs: new FirestoreService<AuditLog>(getPath('auditLogs'), { farmId: activeFarmId, enableAudit: false }),
    };
  }, [activeFarmId]);

  // --- 3. Data Subscriptions ---
  useEffect(() => {
    // Only subscribe if we have access
    if (!permissions.canView) {
      // Clear data if permission revoked while viewing
      setEmployees([]); setGroups([]); setTravels([]); setLands([]); setPlates([]); setTicketOwners([]);
      setDestinations([]); setDrivers([]); setDebts([]); setExpenses([]); setLoans([]); setComputations([]);
      setWorks([]); setWorkEmployees([]); setLandExpenses([]);
      setStoreItems([]); setStorePurchases([]); setStoreReceipts([]);
      setBudgets([]); setBudgetUsages([]); setCustomReminders([]); setAuditLogs([]);
      setLoadingState(prev => ({
        ...prev,
        employees: false, groups: false, travels: false, lands: false,
        plates: false, ticketOwners: false, destinations: false, drivers: false, debts: false,
        expenses: false, loans: false, computations: false,
        works: false, workEmployees: false, landExpenses: false,
        storeItems: false, storePurchases: false, storeReceipts: false,
        budgets: false, budgetUsages: false, customReminders: false
      }));

      return;
    }

    const unsubEmp = services.employees.subscribe(
      data => { setEmployees(data); loaded('employees'); },
      (err) => { setError(err); loaded('employees'); },
      [orderBy('name')]
    );
    const unsubGrp = services.groups.subscribe(
      data => { setGroups(data); loaded('groups'); },
      (err) => { setError(err); loaded('groups'); },
      [orderBy('created_at', 'desc')]
    );
    const unsubTrv = services.travels.subscribe(
      data => { setTravels(data); loaded('travels'); },
      (err) => { setError(err); loaded('travels'); }
    );
    const unsubLnd = services.lands.subscribe(
      data => { setLands(data); loaded('lands'); },
      (err) => { setError(err); loaded('lands'); },
      [orderBy('name')]
    );
    const unsubPlt = services.plates.subscribe(
      data => { setPlates(data); loaded('plates'); },
      (err) => { setError(err); loaded('plates'); },
      [orderBy('name')]
    );
    const unsubTicketOwners = services.ticketOwners.subscribe(
      data => { setTicketOwners(data); loaded('ticketOwners'); },
      (err) => { setError(err); loaded('ticketOwners'); },
      [orderBy('name')]
    );
    const unsubDst = services.destinations.subscribe(
      data => { setDestinations(data); loaded('destinations'); },
      (err) => { setError(err); loaded('destinations'); },
      [orderBy('name')]
    );
    const unsubDrv = services.drivers.subscribe(
      data => { setDrivers(data); loaded('drivers'); },
      (err) => { setError(err); loaded('drivers'); }
    );
    const unsubDbt = services.debts.subscribe(
      data => { setDebts(data); loaded('debts'); },
      (err) => { setError(err); loaded('debts'); }
    );
    const unsubExp = services.expenses.subscribe(
      data => { setExpenses(data); loaded('expenses'); },
      (err) => { setError(err); loaded('expenses'); },
      [orderBy('date', 'desc')]
    );
    const unsubLandExp = services.landExpenses.subscribe(
      data => { setLandExpenses(data); loaded('landExpenses'); },
      (err) => { setError(err); loaded('landExpenses'); },
      [orderBy('date', 'desc')]
    );
    const unsubComp = services.computations.subscribe(
      data => { setComputations(data); loaded('computations'); },
      (err) => { setError(err); loaded('computations'); },
      [orderBy('createdAt', 'desc')]
    );
    const unsubStoreItems = services.storeItems.subscribe(
      data => { setStoreItems(data); loaded('storeItems'); },
      (err) => { setError(err); loaded('storeItems'); },
      [orderBy('name')]
    );
    const unsubStorePurchases = services.storePurchases.subscribe(
      data => { setStorePurchases(data); loaded('storePurchases'); },
      (err) => { setError(err); loaded('storePurchases'); },
      [orderBy('date', 'desc')]
    );
    const unsubStoreReceipts = services.storeReceipts.subscribe(
      data => { setStoreReceipts(data); loaded('storeReceipts'); },
      (err) => { setError(err); loaded('storeReceipts'); },
      [orderBy('date', 'desc')]
    );
    const unsubWorks = services.works.subscribe(
      data => { setWorks(data); loaded('works'); },
      (err) => { setError(err); loaded('works'); },
      [orderBy('date', 'desc')]
    );
    const unsubWorkEmps = services.workEmployees.subscribe(
      data => { setWorkEmployees(data); loaded('workEmployees'); },
      (err) => { setError(err); loaded('workEmployees'); },
      [orderBy('name')]
    );
    const unsubBudgets = services.budgets.subscribe(
      data => { setBudgets(data); loaded('budgets'); },
      (err) => { setError(err); loaded('budgets'); },
      [orderBy('createdAt', 'desc')]
    );
    const unsubBudgetUsages = services.budgetUsages.subscribe(
      data => { setBudgetUsages(data); loaded('budgetUsages'); },
      (err) => { setError(err); loaded('budgetUsages'); },
      [orderBy('createdAt', 'desc')]
    );
    const unsubCustomReminders = services.customReminders.subscribe(
      data => { setCustomReminders(data); loaded('customReminders'); },
      (err) => { setError(err); loaded('customReminders'); },
      [orderBy('dueDate', 'asc')]
    );

    const unsubAuditLogs = services.auditLogs.subscribe(
      data => setAuditLogs(data),
      err => console.warn('Audit log subscription error:', err),
      [orderBy('timestamp', 'desc'), limit(500)]
    );

    const unsubLn = services.loans.subscribe(
      data => {
        const sortedLoans = data.sort((a, b) => {
          // Primary Sort: Active First (False < True)
          if (a.paid !== b.paid) {
            return (a.paid === b.paid) ? 0 : a.paid ? 1 : -1;
          }
          // Secondary Sort: Due Date Ascending
          const dateA = a.dueDate ? new Date(a.dueDate).getTime() : 0;
          const dateB = b.dueDate ? new Date(b.dueDate).getTime() : 0;
          return dateA - dateB;
        });
        setLoans(sortedLoans);
        loaded('loans');
      },
      (err) => { setError(err); loaded('loans'); }
    );

    return () => {
      unsubEmp(); unsubGrp(); unsubTrv(); unsubLnd();
      unsubPlt(); unsubTicketOwners(); unsubDst(); unsubDrv(); unsubDbt();
      unsubExp(); unsubLn(); unsubComp();
      unsubWorks(); unsubWorkEmps(); unsubLandExp();
      unsubStoreItems(); unsubStorePurchases(); unsubStoreReceipts();
      unsubBudgets(); unsubBudgetUsages(); unsubCustomReminders(); unsubAuditLogs();
    };
  }, [services, permissions.canView]);

  const isLoading =
    !isAccessLoaded ||
    loadingState.farms ||
    loadingState.employees ||
    loadingState.groups ||
    loadingState.travels ||
    loadingState.lands;

  const value = useMemo(() => ({
    farms, activeFarmId, setActiveFarmId: handleSetActiveFarm, createFarm: handleCreateFarm, removeFarm: handleRemoveFarm,
    employees, groups, travels, lands, plates, ticketOwners, destinations, drivers, debts, expenses, loans, computations, works, workEmployees,
    landExpenses, storeItems, storePurchases, storeReceipts,
    budgets, budgetUsages, customReminders, auditLogs,
    isLoading,
    error,
    services,
    permissions
  }), [
    farms, activeFarmId,
    employees, groups, travels, lands, plates, ticketOwners, destinations, drivers, debts, expenses, loans, computations, works, workEmployees,
    landExpenses, storeItems, storePurchases, storeReceipts,
    budgets, budgetUsages, customReminders, auditLogs,
    isLoading, error, services, permissions
  ]);

  return (
    <FarmContext.Provider value={value}>
      {children}
    </FarmContext.Provider>
  );
};

export const useFarmData = () => {
  const context = useContext(FarmContext);
  if (context === undefined) {
    throw new Error('useFarmData must be used within a FarmProvider');
  }
  return context;
};