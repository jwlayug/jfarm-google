import React, { useState, useEffect, Suspense, lazy } from 'react';
import { onAppAuthStateChanged, AppUser } from './lib/authAdapter';
import { Loader2 } from 'lucide-react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Login from './components/Login';
import Assistant from './components/Assistant';
import { FarmProvider, useFarmData } from './context/FarmContext';
import { playSound } from './utils/soundEffects';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Employees = lazy(() => import('./pages/Employees'));
const Groups = lazy(() => import('./pages/Groups'));
const Drivers = lazy(() => import('./pages/Drivers'));
const Debts = lazy(() => import('./pages/Debts'));
const Lands = lazy(() => import('./pages/Lands'));
const Logistics = lazy(() => import('./pages/Logistics'));
const Expenses = lazy(() => import('./pages/Expenses'));
const Loans = lazy(() => import('./pages/Loans'));
const Summaries = lazy(() => import('./pages/Summaries'));
const Settings = lazy(() => import('./pages/Settings'));
const Budgeting = lazy(() => import('./pages/Budgeting'));
const Calculator = lazy(() => import('./pages/Calculator'));
const Combine = lazy(() => import('./pages/Combine'));
const CalendarPage = lazy(() => import('./pages/Calendar'));
const Work = lazy(() => import('./pages/Work'));
const SmartAlerts = lazy(() => import('./pages/SmartAlerts'));
const Store = lazy(() => import('./pages/Store'));
const Audit = lazy(() => import('./pages/Audit'));
const WordConverter = lazy(() => import('./pages/WordConverter'));

const PageFallback = () => (
  <div className="flex items-center justify-center h-64 text-sage-500">
    <Loader2 size={28} className="animate-spin" />
  </div>
);

// Inner App Component to use Context
const MainApp = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { permissions, isLoading, error } = useFarmData();

  if (isLoading) {
    return (
      <div className="h-screen w-screen bg-sage-50 flex items-center justify-center text-sage-600">
        <Loader2 size={48} className="animate-spin" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="h-screen w-screen bg-sage-50 flex flex-col items-center justify-center text-sage-800 p-4">
        <div className="text-center max-w-md">
          <h2 className="text-2xl font-bold mb-2">Something went wrong</h2>
          <p className="text-sage-600 mb-6">
            We couldn't load your farm data. Please check your connection.
          </p>

          <div className="bg-white p-4 rounded-lg border border-sage-200 shadow-sm mb-6 text-left overflow-auto max-h-48">
            <p className="text-xs text-red-500 font-mono">Error: {error.message}</p>
          </div>

          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2 bg-sage-600 text-white rounded-lg hover:bg-sage-700 transition-colors font-medium"
          >
            Reload Application
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-sage-50 overflow-hidden">
      <Sidebar
        isOpen={sidebarOpen}
        setIsOpen={setSidebarOpen}
      />
      <main className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <Header setSidebarOpen={setSidebarOpen} />
        <div className="flex-1 overflow-y-auto bg-sage-50 p-4 lg:p-8 no-scrollbar">
          <Suspense fallback={<PageFallback />}>
            <Routes>
            <Route path="/" element={permissions.role === 'store_owner' ? <Navigate to="/store" replace /> : <Dashboard />} />
            <Route path="/employees" element={<Employees />} />
            <Route path="/groups" element={<Groups />} />
            <Route path="/drivers" element={<Drivers />} />

            {/* Protected Routes */}
            <Route path="/debts" element={<AdminRoute><Debts /></AdminRoute>} />

            <Route path="/lands" element={<Lands />} />
            <Route path="/logistics" element={<Logistics />} />
            <Route path="/plates" element={<Navigate to="/logistics?tab=plates" replace />} />
            <Route path="/ticket-owners" element={<Navigate to="/logistics?tab=ticket-owners" replace />} />
            <Route path="/destinations" element={<Navigate to="/logistics?tab=destinations" replace />} />

            {/* Protected Routes */}
            <Route path="/expenses" element={<AdminRoute><Expenses /></AdminRoute>} />
            <Route path="/loans" element={<AdminRoute><Loans /></AdminRoute>} />
            <Route path="/budgeting" element={<AdminRoute><Budgeting /></AdminRoute>} />

            <Route path="/work" element={<AdminRoute><Work /></AdminRoute>} />
            <Route path="/smart-alerts" element={<StoreRoute><SmartAlerts /></StoreRoute>} />
            <Route path="/audit" element={<AdminRoute><Audit /></AdminRoute>} />
            <Route path="/store" element={<StoreRoute><Store /></StoreRoute>} />
            <Route path="/calculator" element={<AdminRoute><Calculator /></AdminRoute>} />

            <Route path="/summaries" element={<Summaries />} />
            <Route path="/calendar" element={<CalendarPage />} />
            <Route path="/settings" element={<Settings />} />

            {/* Admin Only Combine Route? Or General? Let's make it admin for now as it uses raw data dumps */}
            <Route path="/combine" element={<AdminRoute><Combine /></AdminRoute>} />
            <Route path="/word-converter" element={<AdminRoute><WordConverter /></AdminRoute>} />

            {/* Fallback Route */}
            <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
          <div className="h-8"></div>
        </div>
        <Assistant />
      </main>
    </div>
  );
};

// Admin Route Guard
const AdminRoute = ({ children }: { children: React.ReactElement }) => {
  const { permissions } = useFarmData();
  if (!permissions.canEdit) {
    return <Navigate to="/" replace />;
  }
  return children;
};

// Store Route Guard (Admin OR Store Owner)
const StoreRoute = ({ children }: { children: React.ReactElement }) => {
  const { permissions } = useFarmData();
  if (!permissions.canEdit && permissions.role !== 'store_owner') {
    return <Navigate to="/" replace />;
  }
  return children;
};

export default function App() {
  const [user, setUser] = useState<AppUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('[data-no-click-sound="true"]')) return;

      const interactive = target.closest(
        'button, a, [role="button"], [role="tab"], summary, select, input[type="checkbox"], input[type="radio"]'
      ) as HTMLElement | null;
      if (!interactive) return;
      if ((interactive as HTMLButtonElement).disabled) return;

      if (
        interactive.tagName === 'SELECT' ||
        (interactive instanceof HTMLInputElement &&
          (interactive.type === 'checkbox' || interactive.type === 'radio'))
      ) {
        playSound('toggle');
      } else {
        playSound('click');
      }
    };

    document.addEventListener('click', handleGlobalClick, true);
    return () => document.removeEventListener('click', handleGlobalClick, true);
  }, []);

  useEffect(() => {
    const unsubscribe = onAppAuthStateChanged((currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (authLoading) {
    return (
      <div className="h-screen w-screen bg-sage-50 flex items-center justify-center text-sage-600">
        <Loader2 size={48} className="animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Login />;
  }

  return (
    <BrowserRouter>
      <FarmProvider>
        <MainApp />
      </FarmProvider>
    </BrowserRouter>
  );
}