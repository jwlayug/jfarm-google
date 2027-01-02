import React, { useState, useMemo } from 'react';
import {
   Filter, FileText, ChevronLeft, ChevronRight,
   AlertCircle, CheckCircle, Search, LayoutDashboard, Calendar as CalendarIcon, Sprout, MapPin, Workflow
} from 'lucide-react';
import {
   AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
   PieChart, Pie, Cell, BarChart, Bar, LineChart, Line, Brush, LabelList, ReferenceDot
} from 'recharts';
import { Travel } from '../../types';

// --- Interfaces ---
interface WelcomeSectionProps {
   periodFilter: string;
   onPeriodChange: (period: string) => void;
   availableYears: string[];
   activeTab: 'overview' | 'calendar' | 'land' | 'workflow';
   onTabChange: (tab: 'overview' | 'calendar' | 'land' | 'workflow') => void;
   activeFarmName?: string;
   tripCount?: number;
}

interface StatCardProps {
   label: string;
   value: string;
   subValue?: string;
   valueClass?: string;
   data?: number[];
   color: string;
   icon: any;
   iconBgClass?: string;
}

interface RevenueChartProps {
   data: { name: string; income: number; expense: number; profit: number; driverNames?: string; tons?: number; bags?: number }[];
}

interface EmployeePerformanceProps {
   data: { name: string; totalWage: number; daysWorked: number; unpaidDebt: number }[];
}

interface PieChartProps {
   data: { name: string; value: number; color: string }[];
   totalValue: number;
   title: string;
}

interface RecentTravelsTableProps {
   travels: Travel[];
   getLandName: (id: string) => string;
   getPlateName: (id: string) => string;
   getDriverName: (id: string) => string;
   onView: (travel: Travel) => void;
}

interface DebtStatusProps {
   paidCount: number;
   unpaidCount: number;
   totalUnpaid: number;
}

interface GroupProductivityProps {
   data: { name: string; value: number }[];
}

interface DailyTonnageProps {
   data: { name: string; tons: number }[];
}

export const WelcomeSection: React.FC<WelcomeSectionProps> = ({
   periodFilter,
   onPeriodChange,
   availableYears,
   activeTab,
   onTabChange,
   activeFarmName,
   tripCount
}) => (
   <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-[#F3F6F0] px-5 py-4 rounded-2xl border border-sage-300/70">
      <div className="min-w-0">
         <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Dashboard</h1>
            {activeFarmName && (
               <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-100/80 border border-emerald-300/60 text-emerald-800 text-[11px] font-semibold">
                  <Sprout size={11} className="text-emerald-700" />
                  {activeFarmName}
               </span>
            )}
            {typeof tripCount === 'number' && (
               <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-sage-200/70 text-sage-700 text-[11px] font-semibold tabular-nums">
                  {tripCount} {tripCount === 1 ? 'trip' : 'trips'}
               </span>
            )}
         </div>
         <p className="text-sage-500 text-xs sm:text-sm mt-0.5">
            Track farm operations, logistics, and finances at a glance.
         </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
         {/* Segmented Tabs */}
         <div className="bg-sage-200/70 p-1 rounded-xl border border-sage-300/60 inline-flex">
            <button
               type="button"
               onClick={() => onTabChange('overview')}
               className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'overview'
                     ? 'bg-white text-sage-900 shadow-xs'
                     : 'text-sage-600 hover:text-sage-900'
               }`}
            >
               <LayoutDashboard size={14} />
               Overview
            </button>
            <button
               type="button"
               onClick={() => onTabChange('calendar')}
               className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'calendar'
                     ? 'bg-white text-sage-900 shadow-xs'
                     : 'text-sage-600 hover:text-sage-900'
               }`}
            >
               <CalendarIcon size={14} />
               Calendar
            </button>
            <button
               type="button"
               onClick={() => onTabChange('land')}
               className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'land'
                     ? 'bg-white text-sage-900 shadow-xs'
                     : 'text-sage-600 hover:text-sage-900'
               }`}
            >
               <MapPin size={14} />
               Land
            </button>
            <button
               type="button"
               onClick={() => onTabChange('workflow')}
               className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  activeTab === 'workflow'
                     ? 'bg-white text-sage-900 shadow-xs'
                     : 'text-sage-600 hover:text-sage-900'
               }`}
            >
               <Workflow size={14} />
               System Workflow
            </button>
         </div>

         {/* Period Filter */}
         {(activeTab === 'overview' || activeTab === 'land') && (
            <div className="inline-flex items-center gap-2 bg-white border border-sage-300/70 rounded-xl px-3 py-1.5 shadow-2xs">
               <Filter size={13} className="text-sage-500" />
               <select
                  value={periodFilter}
                  onChange={(e) => onPeriodChange(e.target.value)}
                  className="text-xs font-semibold text-sage-800 bg-transparent focus:outline-none pr-1 cursor-pointer"
                  aria-label="Filter dashboard period"
               >
                  <option value="all">All Time</option>
                  <option value="this_month">This Month</option>
                  <option value="last_30">Last 30 Days</option>
                  {availableYears.map((yr) => (
                     <option key={yr} value={`year:${yr}`}>
                        Year {yr}
                     </option>
                  ))}
               </select>
            </div>
         )}
      </div>
   </div>
);

export const StatCard: React.FC<StatCardProps> = ({
   label,
   value,
   subValue,
   valueClass = 'text-sage-900',
   data,
   color,
   icon: Icon,
   iconBgClass = 'bg-sage-50 text-sage-600'
}) => (
   <div className="bg-white p-4 rounded-2xl border border-sage-200/70 hover:border-sage-300/80 transition-colors flex flex-col justify-between">
      <div className="flex justify-between items-start gap-2 mb-2">
         <p className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 truncate">
            {label}
         </p>
         <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${iconBgClass}`}>
            <Icon size={14} />
         </div>
      </div>

      <div>
         <p className={`text-xl font-bold tracking-tight tabular-nums truncate ${valueClass}`}>
            {value}
         </p>
         {subValue && (
            <p className="text-[11px] text-sage-500 font-medium mt-1 truncate tabular-nums">
               {subValue}
            </p>
         )}
      </div>

      {data && data.length > 1 && (
         <div className="h-8 w-full mt-2.5">
            <ResponsiveContainer width="100%" height="100%">
               <LineChart data={data.map((val, i) => ({ val, i }))}>
                  <Line
                     type="monotone"
                     dataKey="val"
                     stroke={color}
                     strokeWidth={2}
                     dot={false}
                  />
               </LineChart>
            </ResponsiveContainer>
         </div>
      )}
   </div>
);

export const DailyTonnageChart: React.FC<DailyTonnageProps> = ({ data }) => (
   <div className="bg-white rounded-2xl border border-sage-200/70 p-5">
      <div className="flex items-baseline justify-between mb-3">
         <h3 className="text-sm font-bold text-sage-900">Daily Production</h3>
         <span className="text-[11px] text-sage-400">Tons per day</span>
      </div>
      <div className="h-36 w-full">
         {data.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
               <AreaChart data={data}>
                  <defs>
                     <linearGradient id="colorTons" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#778873" stopOpacity={0.25} />
                        <stop offset="95%" stopColor="#778873" stopOpacity={0} />
                     </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                  <XAxis dataKey="name" hide />
                  <Tooltip
                     contentStyle={{ borderRadius: '12px', border: '1px solid #E5E7EB', boxShadow: '0 4px 12px rgba(0,0,0,0.06)', fontSize: '12px' }}
                     formatter={(value: number) => [`${value} tons`, 'Production']}
                  />
                  <Area type="monotone" dataKey="tons" stroke="#778873" strokeWidth={2} fillOpacity={1} fill="url(#colorTons)" />
               </AreaChart>
            </ResponsiveContainer>
         ) : (
            <div className="h-full flex items-center justify-center text-xs text-sage-400">
               No production data for this period.
            </div>
         )}
      </div>
   </div>
);

export const RevenueChart: React.FC<RevenueChartProps> = ({ data }) => {
   const [view, setView] = useState<'daily' | 'cumulative'>('daily');

   const chartData = useMemo(() => {
      if (view === 'daily') return data;

      let accIncome = 0;
      let accExpense = 0;
      let accTons = 0;
      let accBags = 0;

      return data.map(d => {
         accIncome += d.income;
         accExpense += d.expense;
         accTons += (d.tons || 0);
         accBags += (d.bags || 0);
         const accProfit = accIncome - accExpense;

         return {
            ...d,
            income: accIncome,
            expense: accExpense,
            profit: accProfit,
            tons: accTons,
            bags: accBags
         };
      });
   }, [data, view]);

   return (
      <div className="bg-white rounded-2xl border border-sage-200/70 p-5 flex-1 min-h-[390px] flex flex-col">
         <div className="flex flex-wrap justify-between items-start gap-3 mb-5">
            <div>
               <h3 className="text-base font-bold text-sage-900">Financial Analytics</h3>
               <p className="text-xs text-sage-400 mt-0.5">
                  Income vs Expenses ({view === 'daily' ? 'Daily' : 'Cumulative'})
               </p>
            </div>
            <div className="inline-flex bg-sage-100/70 p-1 rounded-xl border border-sage-200/50">
               <button
                  onClick={() => setView('daily')}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                     view === 'daily' ? 'bg-white text-sage-900 shadow-sm' : 'text-sage-500 hover:text-sage-800'
                  }`}
               >
                  Daily
               </button>
               <button
                  onClick={() => setView('cumulative')}
                  className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all ${
                     view === 'cumulative' ? 'bg-white text-sage-900 shadow-sm' : 'text-sage-500 hover:text-sage-800'
                  }`}
               >
                  Cumulative
               </button>
            </div>
         </div>

         <div className="flex-1 w-full min-h-[300px]">
            {chartData.length > 0 ? (
               <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                     <defs>
                        <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                           <stop offset="5%" stopColor="#778873" stopOpacity={0.25} />
                           <stop offset="95%" stopColor="#778873" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                           <stop offset="5%" stopColor="#e11d48" stopOpacity={0.14} />
                           <stop offset="95%" stopColor="#e11d48" stopOpacity={0} />
                        </linearGradient>
                     </defs>
                     <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" strokeOpacity={0.5} />
                     <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9CA3AF', fontSize: 10 }} dy={8} interval="preserveStartEnd" />
                     <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#9CA3AF', fontSize: 11 }}
                        tickFormatter={(value) => value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}
                     />
                     <Tooltip
                        content={({ active, payload, label }) => {
                           if (active && payload && payload.length) {
                              const d = payload[0].payload;
                              const income = d.income || 0;
                              const expensePct = income > 0 ? ((d.expense / income) * 100) : 0;
                              const profitPct = income > 0 ? ((d.profit / income) * 100) : 0;

                              return (
                                 <div className="bg-white p-3 border border-sage-200 shadow-lg rounded-xl text-xs">
                                    <p className="font-bold text-sage-900 mb-2">{label} {view === 'cumulative' && '(Cumulative)'}</p>
                                    <div className="space-y-1 mb-2.5 tabular-nums">
                                       <p className="flex justify-between gap-4 text-sage-600">
                                          <span>Tons / Bags:</span>
                                          <span className="font-medium text-sage-900">{d.tons?.toFixed(2) || 0} → {d.bags?.toFixed(2) || 0}</span>
                                       </p>
                                       <p className="flex justify-between gap-4 text-sage-700 font-medium">
                                          <span>Income:</span>
                                          <span className="font-mono">₱{income.toLocaleString()}</span>
                                       </p>
                                       <p className="flex justify-between gap-4 text-rose-600 font-medium">
                                          <span>Expenses:</span>
                                          <span className="font-mono">₱{d.expense.toLocaleString()} ({expensePct.toFixed(1)}%)</span>
                                       </p>
                                       <div className="border-t border-sage-100 my-1"></div>
                                       <p className="flex justify-between gap-4 text-sage-900 font-bold">
                                          <span>Profit:</span>
                                          <span className="font-mono">₱{d.profit.toLocaleString()} ({profitPct.toFixed(1)}%)</span>
                                       </p>
                                    </div>
                                    {d.driverNames && view === 'daily' && (
                                       <div className="bg-sage-50 p-2 rounded-lg border border-sage-100">
                                          <p className="text-[10px] text-sage-400 uppercase font-semibold mb-0.5">Drivers</p>
                                          <p className="text-sage-800 font-medium leading-tight">{d.driverNames}</p>
                                       </div>
                                    )}
                                 </div>
                              );
                           }
                           return null;
                        }}
                     />
                     <Area
                        type="monotone"
                        dataKey="income"
                        name="Income"
                        stroke="#556B2F"
                        strokeWidth={2.5}
                        fillOpacity={1}
                        fill="url(#colorIncome)"
                     />
                     <Area
                        type="monotone"
                        dataKey="expense"
                        name="Expense"
                        stroke="#e11d48"
                        strokeWidth={2}
                        strokeDasharray="4 4"
                        fillOpacity={1}
                        fill="url(#colorExpense)"
                     />
                     <Brush
                        dataKey="name"
                        height={24}
                        stroke="#778873"
                        fill="#F8FAF5"
                        travellerWidth={8}
                     />
                     {view === 'cumulative' && chartData.length > 0 && (() => {
                        const finalData = chartData[chartData.length - 1];
                        const totalInc = finalData.income || 1;
                        const totalExp = finalData.expense || 0;
                        const profitPct = totalInc > 0 ? ((totalInc - totalExp) / totalInc) * 100 : 0;
                        const expensePct = totalInc > 0 ? (totalExp / totalInc) * 100 : 0;
                        const index = Math.floor(chartData.length * 0.75);
                        const point = chartData[index];
                        if (!point) return null;

                        const yExpense = point.expense / 2;
                        const yProfit = point.expense + (point.income - point.expense) / 2;

                        return (
                           <>
                              <ReferenceDot
                                 x={point.name}
                                 y={yProfit}
                                 r={0}
                                 label={{ value: `${profitPct.toFixed(0)}%`, position: 'center', fill: '#374151', fontSize: 13, fontWeight: 'bold' }}
                              />
                              <ReferenceDot
                                 x={point.name}
                                 y={yExpense}
                                 r={0}
                                 label={{ value: `${expensePct.toFixed(0)}%`, position: 'center', fill: '#374151', fontSize: 13, fontWeight: 'bold' }}
                              />
                           </>
                        );
                     })()}
                  </AreaChart>
               </ResponsiveContainer>
            ) : (
               <div className="h-full flex items-center justify-center text-sm text-sage-400">
                  No financial data for this period.
               </div>
            )}
         </div>

         <div className="flex justify-center gap-6 mt-3">
            <div className="flex items-center gap-2 text-xs text-sage-500">
               <span className="w-2.5 h-2.5 rounded-full bg-[#556B2F]"></span> Income
            </div>
            <div className="flex items-center gap-2 text-xs text-sage-500">
               <span className="w-2.5 h-2.5 rounded-full bg-rose-600"></span> Expenses
            </div>
         </div>
      </div>
   );
};

export const EmployeePerformanceChart: React.FC<EmployeePerformanceProps> = ({ data }) => {
   const [sortBy, setSortBy] = useState<'earnings' | 'debt' | 'name'>('earnings');
   const [showAll, setShowAll] = useState(false);

   const visibleData = useMemo(() => {
      const sorted = [...data].sort((a, b) => {
         if (sortBy === 'earnings') return b.totalWage - a.totalWage;
         if (sortBy === 'debt') return b.unpaidDebt - a.unpaidDebt;
         return a.name.localeCompare(b.name);
      });
      return showAll ? sorted : sorted.slice(0, 10);
   }, [data, sortBy, showAll]);

   const chartHeight = Math.max(visibleData.length * 44, 240);

   return (
      <div className="bg-white rounded-2xl border border-sage-200/70 p-5 flex flex-col">
         <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
               <h3 className="text-base font-bold text-sage-900">Employee Financials</h3>
               <p className="text-xs text-sage-400 mt-0.5">
                  Earnings vs Unpaid Debt {!showAll && data.length > 10 ? `(Top 10 of ${data.length})` : `(${data.length})`}
               </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
               <div className="flex items-center gap-3 text-xs text-sage-500">
                  <span className="inline-flex items-center gap-1.5">
                     <span className="w-2.5 h-2.5 bg-[#778873] rounded-sm"></span> Earnings
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                     <span className="w-2.5 h-2.5 bg-rose-400 rounded-sm"></span> Debt
                  </span>
               </div>

               <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as 'earnings' | 'debt' | 'name')}
                  className="bg-sage-50 border border-sage-200/80 rounded-xl px-2.5 py-1 text-xs font-medium text-sage-700 focus:outline-none"
               >
                  <option value="earnings">Highest Earnings</option>
                  <option value="debt">Highest Debt</option>
                  <option value="name">Name (A–Z)</option>
               </select>

               {data.length > 10 && (
                  <button
                     onClick={() => setShowAll(prev => !prev)}
                     className="px-2.5 py-1 rounded-xl border border-sage-200/80 bg-white hover:bg-sage-50 text-xs font-medium text-sage-700 transition-colors"
                  >
                     {showAll ? 'Show Top 10' : `Show All (${data.length})`}
                  </button>
               )}
            </div>
         </div>

         {visibleData.length > 0 ? (
            <div style={{ height: `${chartHeight}px`, width: '100%' }}>
               <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={visibleData} layout="vertical" margin={{ top: 4, right: 24, left: 16, bottom: 4 }}>
                     <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#F3F4F6" />
                     <XAxis type="number" hide />
                     <YAxis
                        dataKey="name"
                        type="category"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: '#4B5563', fontSize: 11, fontWeight: 600 }}
                        width={105}
                        interval={0}
                     />
                     <Tooltip
                        cursor={{ fill: '#F1F3E0', opacity: 0.45 }}
                        contentStyle={{ borderRadius: '12px', border: '1px solid #E5E7EB', boxShadow: '0 4px 12px rgba(0,0,0,0.06)', fontSize: '12px' }}
                        formatter={(value: number, name: string) => [
                           `₱${value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 1 })}`,
                           name
                        ]}
                     />
                     <Bar dataKey="totalWage" name="Earnings" stackId="a" fill="#778873" radius={[0, 0, 0, 0]} barSize={24}>
                        <LabelList
                           dataKey="totalWage"
                           position="center"
                           fill="white"
                           fontSize={10}
                           fontWeight="bold"
                           formatter={(val: number) => val > 0 ? `₱${val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : ''}
                        />
                     </Bar>
                     <Bar dataKey="unpaidDebt" name="Debt" stackId="a" fill="#FB7185" radius={[0, 4, 4, 0]} barSize={24}>
                        <LabelList
                           dataKey="unpaidDebt"
                           position="center"
                           fill="white"
                           fontSize={10}
                           fontWeight="bold"
                           formatter={(val: number) => val > 0 ? `₱${val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}` : ''}
                        />
                     </Bar>
                  </BarChart>
               </ResponsiveContainer>
            </div>
         ) : (
            <div className="py-12 text-center text-xs text-sage-400">
               No employee financial data for this period.
            </div>
         )}
      </div>
   );
};

export const DistributionChart: React.FC<PieChartProps> = ({ data, totalValue, title }) => (
   <div className="bg-white rounded-2xl border border-sage-200/70 p-5 flex flex-col justify-between">
      <h3 className="text-sm font-bold text-sage-900 mb-2">{title}</h3>
      <div className="h-44 relative">
         {data.length > 0 ? (
            <>
               <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                     <Pie
                        data={data}
                        innerRadius={50}
                        outerRadius={70}
                        paddingAngle={4}
                        dataKey="value"
                     >
                        {data.map((entry, index) => (
                           <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                        ))}
                     </Pie>
                     <Tooltip formatter={(val: number) => val.toLocaleString()} />
                  </PieChart>
               </ResponsiveContainer>
               <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-sage-400 text-[10px] uppercase tracking-wider font-semibold">Total</span>
                  <span className="text-xl font-bold text-sage-900 tabular-nums">{totalValue}</span>
               </div>
            </>
         ) : (
            <div className="h-full flex items-center justify-center text-xs text-sage-400">No data</div>
         )}
      </div>
      <div className="flex flex-wrap justify-center gap-x-3 gap-y-1.5 mt-2">
         {data.slice(0, 6).map(source => (
            <div key={source.name} className="inline-flex items-center gap-1 text-[11px]">
               <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: source.color }}></span>
               <span className="text-sage-600 truncate max-w-[85px]">{source.name}</span>
               <span className="font-semibold text-sage-900 tabular-nums">{source.value}</span>
            </div>
         ))}
      </div>
   </div>
);

export const ExpenseStructureChart: React.FC<{ data: { name: string, value: number, color: string }[] }> = ({ data }) => {
   const total = data.reduce((a, b) => a + b.value, 0);

   return (
      <div className="bg-white rounded-2xl border border-sage-200/70 p-5 flex flex-col justify-between">
         <h3 className="text-sm font-bold text-sage-900 mb-2">Expense Structure</h3>
         <div className="h-44 relative">
            {data.length > 0 ? (
               <>
                  <ResponsiveContainer width="100%" height="100%">
                     <PieChart>
                        <Pie
                           data={data}
                           innerRadius={48}
                           outerRadius={68}
                           paddingAngle={3}
                           dataKey="value"
                        >
                           {data.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} strokeWidth={0} />
                           ))}
                        </Pie>
                        <Tooltip formatter={(val: number) => `₱${val.toLocaleString()}`} />
                     </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                     <span className="text-[10px] text-sage-400 uppercase font-semibold">Total</span>
                     <span className="text-sm font-bold text-sage-900 tabular-nums">₱{(total / 1000).toFixed(1)}k</span>
                  </div>
               </>
            ) : (
               <div className="h-full flex items-center justify-center text-xs text-sage-400">No expenses</div>
            )}
         </div>
         <div className="space-y-1.5 mt-2">
            {data.map(item => (
               <div key={item.name} className="flex justify-between items-center text-xs">
                  <div className="flex items-center gap-2">
                     <span className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }}></span>
                     <span className="text-sage-600">{item.name}</span>
                  </div>
                  <span className="font-mono font-semibold text-sage-800 tabular-nums">₱{item.value.toLocaleString()}</span>
               </div>
            ))}
         </div>
      </div>
   );
};

export const GroupProductivityChart: React.FC<GroupProductivityProps> = ({ data }) => (
   <div className="bg-white rounded-2xl border border-sage-200/70 p-5 flex flex-col justify-between">
      <h3 className="text-sm font-bold text-sage-900 mb-2">Top Groups (Tons)</h3>
      <div className="h-48 w-full">
         {data.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
               <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#F3F4F6" />
                  <XAxis type="number" hide />
                  <YAxis
                     dataKey="name"
                     type="category"
                     axisLine={false}
                     tickLine={false}
                     tick={{ fill: '#6B7280', fontSize: 10, fontWeight: 600 }}
                     width={75}
                  />
                  <Tooltip
                     cursor={{ fill: '#F1F3E0', opacity: 0.45 }}
                     contentStyle={{ borderRadius: '12px', border: '1px solid #E5E7EB', boxShadow: '0 4px 12px rgba(0,0,0,0.06)', fontSize: '12px' }}
                     formatter={(value: number) => [`${value.toFixed(2)} tons`, 'Tonnage']}
                  />
                  <Bar dataKey="value" fill="#778873" radius={[0, 4, 4, 0]} barSize={14} />
               </BarChart>
            </ResponsiveContainer>
         ) : (
            <div className="h-full flex items-center justify-center text-xs text-sage-400">No group data</div>
         )}
      </div>
   </div>
);

export const DebtStatusCard: React.FC<DebtStatusProps> = ({ paidCount, unpaidCount, totalUnpaid }) => {
   const total = paidCount + unpaidCount;
   const unpaidPct = total > 0 ? (unpaidCount / total) * 100 : 0;
   const paidPct = total > 0 ? (paidCount / total) * 100 : 0;

   return (
      <div className="bg-white rounded-2xl border border-sage-200/70 p-5 flex flex-col justify-between">
         <div>
            <h3 className="text-sm font-bold text-sage-900 mb-3">Debt Overview</h3>
            <div className="flex items-baseline gap-2 mb-3">
               <span className="text-2xl font-bold text-sage-900 font-mono tabular-nums">
                  ₱{totalUnpaid.toLocaleString()}
               </span>
               <span className="text-xs text-rose-500 font-medium">Outstanding</span>
            </div>
            <div className="w-full bg-sage-100 h-2 rounded-full overflow-hidden flex mb-4">
               <div className="bg-rose-400" style={{ width: `${unpaidPct}%` }}></div>
               <div className="bg-emerald-500" style={{ width: `${paidPct}%` }}></div>
            </div>
         </div>
         <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center">
               <span className="flex items-center gap-2 text-sage-600">
                  <CheckCircle size={13} className="text-emerald-600" /> Fully Paid Debts
               </span>
               <span className="font-semibold text-sage-800 tabular-nums">{paidCount}</span>
            </div>
            <div className="flex justify-between items-center">
               <span className="flex items-center gap-2 text-sage-600">
                  <AlertCircle size={13} className="text-rose-500" /> Outstanding Debts
               </span>
               <span className="font-semibold text-sage-800 tabular-nums">{unpaidCount}</span>
            </div>
         </div>
      </div>
   );
};

export const RecentTravelsTable: React.FC<RecentTravelsTableProps> = ({
   travels,
   getLandName,
   getPlateName,
   getDriverName,
   onView
}) => {
   const [currentPage, setCurrentPage] = useState(1);
   const [entriesPerPage, setEntriesPerPage] = useState(5);
   const [searchQuery, setSearchQuery] = useState('');

   const filteredData = travels.filter(row => {
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
         row.name.toLowerCase().includes(q) ||
         getLandName(row.land).toLowerCase().includes(q) ||
         getDriverName(row.driver).toLowerCase().includes(q) ||
         (row.ticket && row.ticket.toLowerCase().includes(q))
      );
   });

   const totalPages = Math.max(1, Math.ceil(filteredData.length / entriesPerPage));
   const safePage = Math.min(currentPage, totalPages);
   const indexOfLastItem = safePage * entriesPerPage;
   const indexOfFirstItem = indexOfLastItem - entriesPerPage;
   const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem);

   const handlePageChange = (page: number) => {
      if (page >= 1 && page <= totalPages) {
         setCurrentPage(page);
      }
   };

   return (
      <div className="bg-white rounded-2xl border border-sage-200/70 overflow-hidden">
         {/* Header Controls */}
         <div className="px-5 py-4 border-b border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
               <h3 className="text-base font-bold text-sage-900">Recent Travel Records</h3>
               <p className="text-xs text-sage-400">Click any trip to inspect full financials and attendance.</p>
            </div>
            <div className="flex items-center gap-2.5">
               <select
                  value={entriesPerPage}
                  onChange={(e) => { setEntriesPerPage(Number(e.target.value)); setCurrentPage(1); }}
                  className="bg-white border border-sage-200/80 rounded-xl px-2.5 py-1.5 focus:outline-none focus:border-sage-400 text-sage-700 text-xs font-medium"
               >
                  <option value={5}>5 / page</option>
                  <option value={10}>10 / page</option>
                  <option value={25}>25 / page</option>
               </select>
               <div className="relative flex-1 sm:w-52">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
                  <input
                     type="text"
                     value={searchQuery}
                     placeholder="Search travel, land..."
                     onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                     className="pl-8 pr-3 py-1.5 bg-sage-50/60 border border-sage-200/80 rounded-xl text-xs focus:bg-white focus:outline-none focus:border-sage-400 w-full"
                  />
               </div>
            </div>
         </div>

         <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[640px]">
               <thead>
                  <tr className="bg-sage-50/70 border-b border-sage-100 text-[11px] font-semibold text-sage-500 uppercase tracking-wider">
                     <th className="px-6 py-3.5">Travel</th>
                     <th className="px-6 py-3.5">Land / Plate</th>
                     <th className="px-6 py-3.5">Driver</th>
                     <th className="px-6 py-3.5 text-right">Tons</th>
                     <th className="px-6 py-3.5 text-right">Details</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-sage-100/80">
                  {currentItems.length > 0 ? currentItems.map((row) => (
                     <tr
                        key={row.id}
                        onClick={() => onView(row)}
                        className="hover:bg-sage-50/60 transition-colors cursor-pointer"
                     >
                        <td className="px-6 py-3.5">
                           <div className="font-semibold text-sage-900 text-sm">{row.name}</div>
                           {row.ticket && (
                              <span className="text-[11px] text-sage-600 bg-sage-50 border border-sage-200/80 inline-block px-1.5 py-0.5 rounded font-mono mt-0.5">
                                 #{row.ticket}
                              </span>
                           )}
                        </td>
                        <td className="px-6 py-3.5 text-xs text-sage-700">
                           <div className="font-medium">{getLandName(row.land)}</div>
                           <div className="text-[11px] text-sage-400 font-mono">{getPlateName(row.plateNumber)}</div>
                        </td>
                        <td className="px-6 py-3.5 text-xs text-sage-700">{getDriverName(row.driver)}</td>
                        <td className="px-6 py-3.5 text-right font-mono text-sm font-semibold text-sage-800 tabular-nums">
                           {row.tons}
                        </td>
                        <td className="px-6 py-3.5 text-right">
                           <button
                              type="button"
                              onClick={(e) => {
                                 e.stopPropagation();
                                 onView(row);
                              }}
                              className="p-1.5 rounded-lg bg-sage-50 text-sage-700 hover:bg-sage-100 transition-colors inline-flex items-center justify-center"
                              title="View Details"
                           >
                              <FileText size={14} />
                           </button>
                        </td>
                     </tr>
                  )) : (
                     <tr>
                        <td colSpan={5} className="p-10 text-center text-sm text-sage-400">
                           No matching travel records found.
                        </td>
                     </tr>
                  )}
               </tbody>
            </table>
         </div>

         {/* Footer Pagination */}
         <div className="px-5 py-3.5 border-t border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-sage-500 bg-sage-50/30">
            <div className="tabular-nums">
               Showing {filteredData.length > 0 ? indexOfFirstItem + 1 : 0}–{Math.min(indexOfLastItem, filteredData.length)} of {filteredData.length}
            </div>
            <div className="flex items-center gap-1.5">
               <button
                  onClick={() => handlePageChange(safePage - 1)}
                  disabled={safePage <= 1}
                  className="px-3 py-1.5 bg-white border border-sage-200/80 rounded-lg hover:bg-sage-50 text-xs font-medium text-sage-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
               >
                  <ChevronLeft size={14} /> Prev
               </button>
               <span className="px-2 tabular-nums text-sage-400">
                  {filteredData.length > 0 ? `${safePage} / ${totalPages}` : '0 / 0'}
               </span>
               <button
                  onClick={() => handlePageChange(safePage + 1)}
                  disabled={safePage >= totalPages || filteredData.length === 0}
                  className="px-3 py-1.5 bg-white border border-sage-200/80 rounded-lg hover:bg-sage-50 text-xs font-medium text-sage-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1"
               >
                  Next <ChevronRight size={14} />
               </button>
            </div>
         </div>
      </div>
   );
};
