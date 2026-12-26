import React, { useMemo, useState } from 'react';
import {
  Users, DollarSign, CreditCard, Loader2, ShieldAlert,
  TrendingUp, Calendar as CalendarIcon, LayoutDashboard, Weight
} from 'lucide-react';
import { useFarmData } from '../context/FarmContext';
import { AnalyticsEngine } from '../utils/AnalyticsEngine';
import { Travel } from '../types';
import TravelDetailsModal from '../components/modals/TravelDetailsModal';

import {
  WelcomeSection,
  StatCard,
  RevenueChart,
  EmployeePerformanceChart,
  DistributionChart,
  DebtStatusCard,
  RecentTravelsTable,
  ExpenseStructureChart,
  GroupProductivityChart,
  DailyTonnageChart
} from '../features/dashboard/DashboardWidgets';
import CalendarPage from './Calendar';

function getTravelDateMs(t: Travel): number {
  const nameTime = new Date(t.name).getTime();
  if (!isNaN(nameTime)) return nameTime;
  if (t.date) {
    const dateTime = new Date(t.date).getTime();
    if (!isNaN(dateTime)) return dateTime;
  }
  return 0;
}

function matchesPeriodFilter(ms: number, periodFilter: string): boolean {
  if (periodFilter === 'all') return true;
  if (ms <= 0) return false;

  const now = new Date();
  const d = new Date(ms);

  if (periodFilter === 'this_month') {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (periodFilter === 'last_30') {
    return ms >= now.getTime() - 30 * 24 * 60 * 60 * 1000;
  }
  if (periodFilter.startsWith('year:')) {
    return d.getFullYear() === Number(periodFilter.slice(5));
  }
  return true;
}

const Dashboard: React.FC = () => {
  const {
    travels, employees, debts, lands, groups, plates, destinations, drivers, expenses,
    isLoading, permissions
  } = useFarmData();

  // --- Modal & Tab State ---
  const [viewingTravel, setViewingTravel] = useState<Travel | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'overview' | 'calendar'>('overview');
  const [periodFilter, setPeriodFilter] = useState<string>('all');

  // Extract distinct years from travels for the Year filter
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    travels.forEach(t => {
      const ms = getTravelDateMs(t);
      if (ms > 0) {
        years.add(new Date(ms).getFullYear().toString());
      }
    });
    return Array.from(years).sort((a, b) => Number(b) - Number(a));
  }, [travels]);

  // Apply period filter to travels and expenses
  const filteredTravels = useMemo(() => {
    if (periodFilter === 'all') return travels;
    return travels.filter(t => matchesPeriodFilter(getTravelDateMs(t), periodFilter));
  }, [travels, periodFilter]);

  const filteredExpenses = useMemo(() => {
    if (periodFilter === 'all') return expenses;
    return expenses.filter(exp => {
      const ms = exp.date ? new Date(exp.date).getTime() : 0;
      return matchesPeriodFilter(isNaN(ms) ? 0 : ms, periodFilter);
    });
  }, [expenses, periodFilter]);

  // --- ANALYTICS (Processed via AnalyticsEngine) ---
  const globalStats = useMemo(() =>
    AnalyticsEngine.getGlobalStats(filteredTravels, groups, employees, debts, drivers),
    [filteredTravels, groups, employees, debts, drivers]
  );

  const revenueChartData = useMemo(() =>
    AnalyticsEngine.getDailyRevenueData(filteredTravels, groups, drivers, employees, destinations, lands),
    [filteredTravels, groups, drivers, employees, destinations, lands]
  );

  const tonnageChartData = useMemo(() =>
    AnalyticsEngine.getDailyTonnageData(filteredTravels),
    [filteredTravels]
  );

  const landChartData = useMemo(() =>
    AnalyticsEngine.getLandDistribution(filteredTravels, lands),
    [filteredTravels, lands]
  );

  const destinationChartData = useMemo(() =>
    AnalyticsEngine.getDestinationDistribution(filteredTravels, destinations),
    [filteredTravels, destinations]
  );

  const expenseData = useMemo(() =>
    AnalyticsEngine.getExpenseBreakdown(filteredTravels, groups, filteredExpenses, drivers),
    [filteredTravels, groups, filteredExpenses, drivers]
  );

  const groupPerformanceData = useMemo(() =>
    AnalyticsEngine.getGroupPerformance(filteredTravels, groups),
    [filteredTravels, groups]
  );

  const employeePerformance = useMemo(() => {
    return AnalyticsEngine.getEmployeeEarningsReport(employees, filteredTravels, groups, debts, drivers)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(emp => ({
        name: emp.name,
        totalWage: emp.totalWage,
        daysWorked: emp.daysWorked,
        unpaidDebt: emp.unpaidDebt
      }));
  }, [employees, filteredTravels, groups, debts, drivers]);

  const debtStats = useMemo(() => ({
    paid: debts.filter(d => d.paid).length,
    unpaid: debts.filter(d => !d.paid).length
  }), [debts]);

  const sortedTravels = useMemo(() =>
    [...filteredTravels].sort((a, b) => getTravelDateMs(b) - getTravelDateMs(a)),
    [filteredTravels]
  );

  const revenueSparkline = useMemo(() =>
    revenueChartData.slice(-12).map(d => d.income),
    [revenueChartData]
  );

  const profitMarginPct = globalStats.totalRevenue > 0
    ? (globalStats.netIncome / globalStats.totalRevenue) * 100
    : 0;

  // Helpers
  const getLandName = (id: string) => lands.find(l => l.id === id)?.name || id;
  const getPlateName = (id: string) => plates.find(p => p.id === id)?.name || id;
  const getDestName = (id: string) => destinations.find(d => d.id === id)?.name || id;
  const getDriverName = (id: string) => employees.find(e => e.id === id)?.name || id;

  const handleViewTravel = (travel: Travel) => {
    setViewingTravel(travel);
    setIsModalOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex h-screen items-center justify-center text-sage-500">
        <Loader2 size={40} className="animate-spin" />
      </div>
    );
  }

  const activeGroup = viewingTravel ? groups.find(g => g.id === viewingTravel.groupId) || null : null;

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      <WelcomeSection
        periodFilter={periodFilter}
        onPeriodChange={setPeriodFilter}
        availableYears={availableYears}
      />

      {!permissions.canEdit && (
        <div className="bg-amber-50 border border-amber-200/80 text-amber-800 px-4 py-3 rounded-2xl flex items-center gap-3">
          <ShieldAlert size={18} className="shrink-0" />
          <div>
            <p className="font-semibold text-xs">Read-Only Access</p>
            <p className="text-[11px]">You are viewing this farm as a <strong>Viewer</strong>. You cannot make changes or add records.</p>
          </div>
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="bg-sage-100/70 p-1 rounded-xl border border-sage-200/50 inline-flex">
        <button
          onClick={() => setActiveTab('overview')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'overview'
              ? 'bg-white text-sage-900 shadow-sm'
              : 'text-sage-500 hover:text-sage-800'
          }`}
        >
          <LayoutDashboard size={15} />
          Overview
        </button>
        <button
          onClick={() => setActiveTab('calendar')}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
            activeTab === 'calendar'
              ? 'bg-white text-sage-900 shadow-sm'
              : 'text-sage-500 hover:text-sage-800'
          }`}
        >
          <CalendarIcon size={15} />
          Calendar
        </button>
      </div>

      {activeTab === 'calendar' ? (
        <div className="h-[calc(100vh-180px)]">
          <CalendarPage />
        </div>
      ) : (
        <div className="space-y-5">
          {/* 1. Hero KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <StatCard
              label="Total Revenue"
              value={`₱${globalStats.totalRevenue.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
              color="#778873"
              icon={DollarSign}
              iconBgClass="bg-sage-50 text-sage-600"
              data={revenueSparkline}
            />
            <StatCard
              label="Net Income"
              value={`₱${globalStats.netIncome.toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
              valueClass={globalStats.netIncome >= 0 ? 'text-emerald-700' : 'text-rose-600'}
              subValue={`Margin: ${profitMarginPct.toFixed(1)}%`}
              color="#047857"
              icon={TrendingUp}
              iconBgClass={globalStats.netIncome >= 0 ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500'}
            />
            <StatCard
              label="Total Tonnage"
              value={`${globalStats.totalTons.toFixed(2)} t`}
              subValue={`${filteredTravels.length} ${filteredTravels.length === 1 ? 'trip' : 'trips'}`}
              color="#778873"
              icon={Weight}
              iconBgClass="bg-sage-50 text-sage-600"
            />
            <StatCard
              label="Unpaid Debt"
              value={`₱${globalStats.unpaidDebts.toLocaleString()}`}
              valueClass={globalStats.unpaidDebts > 0 ? 'text-rose-600' : 'text-sage-900'}
              subValue={`${debtStats.unpaid} active · ${debtStats.paid} paid`}
              color="#e11d48"
              icon={CreditCard}
              iconBgClass={globalStats.unpaidDebts > 0 ? 'bg-rose-50 text-rose-500' : 'bg-sage-50 text-sage-500'}
            />
            <StatCard
              label="Employees"
              value={globalStats.totalEmployees.toString()}
              subValue={`${globalStats.activeGroups} active groups`}
              color="#778873"
              icon={Users}
              iconBgClass="bg-sage-50 text-sage-600"
            />
          </div>

          {/* 2. Primary Analytics Row */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            <div className="xl:col-span-8 flex flex-col">
              <RevenueChart data={revenueChartData} />
            </div>
            <div className="xl:col-span-4 flex flex-col gap-5">
              <DailyTonnageChart data={tonnageChartData} />
              <DebtStatusCard
                paidCount={debtStats.paid}
                unpaidCount={debtStats.unpaid}
                totalUnpaid={globalStats.unpaidDebts}
              />
            </div>
          </div>

          {/* 3. Distribution & Structure Row */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            <DistributionChart
              data={destinationChartData}
              totalValue={filteredTravels.length}
              title="Travels by Destination"
            />
            <DistributionChart
              data={landChartData}
              totalValue={filteredTravels.length}
              title="Travels by Land"
            />
            <GroupProductivityChart data={groupPerformanceData} />
            <ExpenseStructureChart data={expenseData} />
          </div>

          {/* 4. Employee Financials */}
          <EmployeePerformanceChart data={employeePerformance} />

          {/* 5. Recent Travel Records */}
          <RecentTravelsTable
            travels={sortedTravels}
            getLandName={getLandName}
            getPlateName={getPlateName}
            getDriverName={getDriverName}
            onView={handleViewTravel}
          />
        </div>
      )}

      {/* Detail Modal */}
      <TravelDetailsModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        travel={viewingTravel}
        group={activeGroup}
        employees={employees}
        lands={lands}
        plates={plates}
        destinations={destinations}
        drivers={drivers}
      />
    </div>
  );
};

export default Dashboard;
