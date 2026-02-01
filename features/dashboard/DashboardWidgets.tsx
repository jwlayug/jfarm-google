
import React, { useState } from 'react';
import { ArrowUp, ArrowDown, MoreVertical, ExternalLink, Filter, Download, FileText, ChevronUp, ChevronDown, ChevronLeft, ChevronRight, TrendingUp, TrendingDown, AlertCircle, CheckCircle } from 'lucide-react';
import {
   AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
   PieChart, Pie, Cell, BarChart, Bar, LineChart, Line, Brush, LabelList, ReferenceDot
} from 'recharts';
import { Travel, Debt, Employee, Land } from '../../types';

// --- Interfaces ---
interface StatCardProps {
   label: string;
   value: string;
   trend?: number;
   trendUp?: boolean;
   data?: number[];
   color: string;
   icon: any;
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

interface RecentTravelsListProps {
   travels: Travel[];
   getLandName: (id: string) => string;
   getDestName: (id: string) => string;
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

export const WelcomeSection: React.FC = () => (
   <div className="flex flex-col md:flex-row justify-between items-end md:items-center mb-8 gap-4">
      <div>
         <h1 className="text-2xl font-bold text-sage-800">Dashboard Overview</h1>
         <p className="text-sage-500 text-sm mt-1">Track your farm operations, logistics, and finances.</p>
      </div>
      <div className="flex gap-3">
         <button className="flex items-center gap-2 bg-sage-400 hover:bg-sage-500 text-white px-4 py-2 rounded-lg text-sm font-medium shadow-sm transition-colors">
            <Filter size={16} /> Filter Year
         </button>
      </div>
   </div>
);

export const TargetCard: React.FC<{ totalTons: number }> = ({ totalTons }) => (
   <div className="bg-gradient-to-br from-sage-400 to-sage-600 rounded-xl p-6 text-white shadow-lg relative overflow-hidden">
      <div className="absolute top-0 right-0 w-32 h-32 bg-white opacity-10 rounded-full -mr-10 -mt-10"></div>
      <div className="relative z-10">
         <h3 className="font-semibold text-lg mb-2">Total Tonnage</h3>
         <p className="text-sage-100 text-sm mb-6 leading-relaxed">Total weight transported across all registered travels so far.</p>
         <div className="text-4xl font-bold">{totalTons.toFixed(2).toLocaleString()} tons</div>
      </div>
   </div>
);

export const RecentTravelsList: React.FC<RecentTravelsListProps> = ({ travels, getLandName, getDestName }) => {
   const [page, setPage] = useState(1);
   const itemsPerPage = 2; // Reduced to 2 for compactness
   const totalPages = Math.ceil(travels.length / itemsPerPage);

   const currentData = travels.slice((page - 1) * itemsPerPage, page * itemsPerPage);

   const handlePrev = () => setPage(p => Math.max(1, p - 1));
   const handleNext = () => setPage(p => Math.min(totalPages, p + 1));

   return (
      <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-5 flex flex-col">
         <div className="flex justify-between items-center mb-3">
            <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3">Recent Travels</h3>
            {travels.length > itemsPerPage && (
               <div className="flex gap-1">
                  <button
                     onClick={handlePrev}
                     disabled={page === 1}
                     className="p-1 hover:bg-sage-100 rounded disabled:opacity-30 text-sage-600 transition-colors"
                  >
                     <ChevronLeft size={16} />
                  </button>
                  <button
                     onClick={handleNext}
                     disabled={page === totalPages}
                     className="p-1 hover:bg-sage-100 rounded disabled:opacity-30 text-sage-600 transition-colors"
                  >
                     <ChevronRight size={16} />
                  </button>
               </div>
            )}
         </div>
         <div className="flex flex-col gap-3">
            {currentData.map(travel => (
               <div key={travel.id} className="flex items-center gap-3 pb-3 border-b border-sage-50 last:border-0 last:pb-0">
                  <div className="w-8 h-8 rounded-full bg-sage-100 flex items-center justify-center text-sage-600 font-bold text-[10px]">
                     {travel.ticket ? 'T' : 'L'}
                  </div>
                  <div className="flex-1 min-w-0">
                     <div className="text-sm font-semibold text-sage-800 truncate">{travel.name}</div>
                     <div className="text-xs text-gray-400 truncate">{getLandName(travel.land)} ➝ {getDestName(travel.destination)}</div>
                  </div>
                  <div className="font-bold text-sage-600 text-xs">{travel.tons}t</div>
               </div>
            ))}
            {travels.length === 0 && <p className="text-sm text-gray-400 italic">No travels recorded yet.</p>}
         </div>
      </div>
   );
};

export const DailyTonnageChart: React.FC<DailyTonnageProps> = ({ data }) => (
   <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-5">
      <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3 mb-2">Daily Production</h3>
      <div className="h-40 w-full">
         <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
               <defs>
                  <linearGradient id="colorTons" x1="0" y1="0" x2="0" y2="1">
                     <stop offset="5%" stopColor="#778873" stopOpacity={0.3} />
                     <stop offset="95%" stopColor="#778873" stopOpacity={0} />
                  </linearGradient>
               </defs>
               <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
               <XAxis dataKey="name" hide />
               <Tooltip
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                  formatter={(value: number) => [`${value} tons`, 'Production']}
               />
               <Area type="monotone" dataKey="tons" stroke="#778873" strokeWidth={2} fillOpacity={1} fill="url(#colorTons)" />
            </AreaChart>
         </ResponsiveContainer>
      </div>
   </div>
);

export const StatCard: React.FC<StatCardProps> = ({ label, value, trend, trendUp, data, color, icon: Icon }) => (
   <div className="bg-white p-5 rounded-xl shadow-sm border border-sage-100 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start mb-4">
         <div className={`p-3 rounded-full bg-opacity-20`} style={{ backgroundColor: `${color}33` }}>
            <Icon size={24} style={{ color: color }} />
         </div>
         {trend !== undefined && (
            <div className="flex flex-col items-end">
               <span className={`text-xs font-bold flex items-center gap-1 ${trendUp ? 'text-green-500' : 'text-red-500'}`}>
                  {trendUp ? <ArrowUp size={12} /> : <ArrowDown size={12} />}
                  {trend}%
               </span>
               <span className="text-xs text-gray-400">vs last month</span>
            </div>
         )}
      </div>
      <div>
         <h3 className="text-gray-500 text-sm font-medium">{label}</h3>
         <h2 className="text-2xl font-bold text-sage-800 mt-1">{value}</h2>
      </div>
      {data && (
         <div className="h-10 w-full mt-3">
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

export const RevenueChart: React.FC<RevenueChartProps> = ({ data }) => {
   const [view, setView] = useState<'daily' | 'cumulative'>('daily');

   const chartData = React.useMemo(() => {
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
         // Recalculate profit based on accumulated income and expense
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
      <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-6 flex-1 min-h-[400px] flex flex-col">
         <div className="flex justify-between items-start mb-6">
            <div>
               <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3 text-lg">Financial Analytics</h3>
               <p className="text-xs text-gray-400 mt-1 pl-4">Income vs Expenses ({view === 'daily' ? 'Daily' : 'Cumulative'})</p>
            </div>
            <div className="flex bg-sage-50 p-1 rounded-lg">
               <button
                  onClick={() => setView('daily')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${view === 'daily' ? 'bg-white text-sage-800 shadow-sm' : 'text-sage-500 hover:text-sage-700'}`}
               >
                  Daily
               </button>
               <button
                  onClick={() => setView('cumulative')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all ${view === 'cumulative' ? 'bg-white text-sage-800 shadow-sm' : 'text-sage-500 hover:text-sage-700'}`}
               >
                  Cumulative
               </button>
            </div>
         </div>
         <div className="flex-1 w-full min-h-[320px]">
            <ResponsiveContainer width="100%" height="100%">
               <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                     <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#778873" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#778873" stopOpacity={0} />
                     </linearGradient>
                     <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                     </linearGradient>
                     <filter id="shadowIncome" height="200%">
                        <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#778873" floodOpacity="0.3" />
                     </filter>
                     <filter id="shadowExpense" height="200%">
                        <feDropShadow dx="0" dy="5" stdDeviation="5" floodColor="#ef4444" floodOpacity="0.3" />
                     </filter>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" strokeOpacity={0.5} />
                  <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#9CA3AF', fontSize: 10 }} dy={10} interval="preserveStartEnd" />
                  <YAxis
                     axisLine={false}
                     tickLine={false}
                     tick={{ fill: '#9CA3AF', fontSize: 12 }}
                     tickFormatter={(value) => view === 'cumulative' && value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}
                  />
                  <Tooltip
                     content={({ active, payload, label }) => {
                        if (active && payload && payload.length) {
                           const data = payload[0].payload;

                           // Calculate Percentages
                           const income = data.income || 0;
                           const expensePct = income > 0 ? ((data.expense / income) * 100) : 0;
                           const profitPct = income > 0 ? ((data.profit / income) * 100) : 0;

                           return (
                              <div className="bg-white p-3 border border-sage-100 shadow-xl rounded-xl text-xs backdrop-blur-sm bg-opacity-95">
                                 <p className="font-bold text-gray-700 mb-2">{label} {view === 'cumulative' && '(Cumulative)'}</p>
                                 <div className="space-y-1 mb-3">
                                    <p className="flex justify-between gap-4 text-sage-700 font-medium">
                                       <span>Tons-Bags:</span>
                                       <span>{data.tons?.toFixed(2) || 0}-{data.bags?.toFixed(2) || 0}</span>
                                    </p>
                                    <p className="flex justify-between gap-4 text-sage-700 font-medium">
                                       <span>Income:</span>
                                       <span>₱{income.toLocaleString()}</span>
                                    </p>
                                    <p className="flex justify-between gap-4 text-red-500 font-medium">
                                       <span>Expenses:</span>
                                       <span className="flex items-center gap-1">
                                          <span>₱{data.expense.toLocaleString()}</span>
                                          <span className="text-[10px] opacity-75">({expensePct.toFixed(1)}%)</span>
                                       </span>
                                    </p>
                                    <div className="border-t border-dashed border-gray-200 my-1"></div>
                                    <p className="flex justify-between gap-4 text-gray-800 font-bold">
                                       <span>Profit:</span>
                                       <span className="flex items-center gap-1">
                                          <span>₱{data.profit.toLocaleString()}</span>
                                          <span className="text-[10px] opacity-75">({profitPct.toFixed(1)}%)</span>
                                       </span>
                                    </p>
                                 </div>
                                 {data.driverNames && view === 'daily' && (
                                    <div className="bg-sage-50 p-2 rounded-lg border border-sage-100">
                                       <p className="text-[10px] text-sage-500 uppercase font-bold mb-1">Driver</p>
                                       <p className="text-sage-800 font-medium leading-tight">{data.driverNames}</p>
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
                     stroke="#778873"
                     strokeWidth={3}
                     fillOpacity={1}
                     fill="url(#colorIncome)"
                     filter="url(#shadowIncome)"
                  />
                  <Area
                     type="monotone"
                     dataKey="expense"
                     name="Expense"
                     stroke="#ef4444"
                     strokeWidth={2}
                     strokeDasharray="4 4"
                     fillOpacity={1}
                     fill="url(#colorExpense)"
                     filter="url(#shadowExpense)"
                  />
                  <Brush
                     dataKey="name"
                     height={30}
                     stroke="#778873"
                     fill="#F1F3E0"
                     fillOpacity={0.5}
                     travellerWidth={10}
                  />
                  {view === 'cumulative' && chartData.length > 0 && (() => {
                     // Calculate final totals for percentages
                     const finalData = chartData[chartData.length - 1];
                     const totalIncome = finalData.income || 1;
                     const totalExpense = finalData.expense || 0;
                     const profitPct = totalIncome > 0 ? ((totalIncome - totalExpense) / totalIncome) * 100 : 0;
                     const expensePct = totalIncome > 0 ? (totalExpense / totalIncome) * 100 : 0;

                     // Determine position (approx 75% across)
                     const index = Math.floor(chartData.length * 0.75);
                     const point = chartData[index];

                     if (!point) return null;

                     // Calculate Y positions at that specific point to center labels in the bands
                     const yExpense = point.expense / 2;
                     const yProfit = point.expense + (point.income - point.expense) / 2;

                     return (
                        <>
                           <ReferenceDot
                              x={point.name}
                              y={yProfit}
                              r={0}
                              label={{
                                 value: `${profitPct.toFixed(0)}%`,
                                 position: 'center',
                                 fill: '#374151', // gray-700
                                 fontSize: 14,
                                 fontWeight: 'bold',
                              }}
                           />
                           <ReferenceDot
                              x={point.name}
                              y={yExpense}
                              r={0}
                              label={{
                                 value: `${expensePct.toFixed(0)}%`,
                                 position: 'center',
                                 fill: '#374151', // gray-700
                                 fontSize: 14,
                                 fontWeight: 'bold',
                              }}
                           />
                        </>
                     );
                  })()}
               </AreaChart>
            </ResponsiveContainer>
         </div>
         <div className="flex justify-center gap-6 mt-4">
            <div className="flex items-center gap-2 text-xs text-gray-500">
               <span className="w-3 h-3 rounded-full bg-[#778873]"></span> Income
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-500">
               <span className="w-3 h-3 rounded-full bg-red-500"></span> Expenses
            </div>
         </div>
      </div>
   );
};

export const EmployeePerformanceChart: React.FC<EmployeePerformanceProps> = ({ data }) => {
   // Dynamic height based on data length, minimum 300px
   const chartHeight = Math.max(data.length * 60, 300);

   return (
      <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-6 flex-1 flex flex-col">
         <div className="flex justify-between items-center mb-4 shrink-0">
            <div>
               <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3 text-lg">Employee Financials</h3>
               <p className="text-xs text-gray-400 mt-1 pl-4">Earnings (Green) vs Debt (Red)</p>
            </div>
            {/* Legend */}
            <div className="flex gap-3 text-xs">
               <div className="flex items-center gap-1"><div className="w-3 h-3 bg-[#778873] rounded-sm"></div> Earnings</div>
               <div className="flex items-center gap-1"><div className="w-3 h-3 bg-red-400 rounded-sm"></div> Debt</div>
            </div>
         </div>

         <div style={{ height: `${chartHeight}px`, width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
               <BarChart data={data} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#F3F4F6" />
                  <XAxis type="number" hide />
                  <YAxis
                     dataKey="name"
                     type="category"
                     axisLine={false}
                     tickLine={false}
                     tick={{ fill: '#4B5563', fontSize: 11, fontWeight: 600 }}
                     width={100}
                     interval={0} // Show all ticks
                  />
                  <Tooltip
                     cursor={{ fill: '#F1F3E0', opacity: 0.5 }}
                     contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                     formatter={(value: number, name: string) => {
                        if (name === 'Earnings') return [`₱${value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 1 })}`, 'Earnings'];
                        if (name === 'Debt') return [`₱${value.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 1 })}`, 'Debt'];
                        return [value, name];
                     }}
                  />
                  <Bar dataKey="totalWage" name="Earnings" stackId="a" fill="#778873" radius={[0, 0, 0, 0]} barSize={30}>
                     <LabelList
                        dataKey="totalWage"
                        position="center"
                        fill="white"
                        fontSize={10}
                        fontWeight="bold"
                        formatter={(val: number) => val > 0 ? `₱${val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 1 })}` : ''}
                     />
                  </Bar>
                  <Bar dataKey="unpaidDebt" name="Debt" stackId="a" fill="#F87171" radius={[0, 4, 4, 0]} barSize={30}>
                     <LabelList
                        dataKey="unpaidDebt"
                        position="center"
                        fill="white"
                        fontSize={10}
                        fontWeight="bold"
                        formatter={(val: number) => val > 0 ? `₱${val.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 1 })}` : ''}
                     />
                  </Bar>
               </BarChart>
            </ResponsiveContainer>
         </div>
      </div>
   );
};

export const DistributionChart: React.FC<PieChartProps> = ({ data, totalValue, title }) => (
   <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-5">
      <div className="flex justify-between items-center mb-2">
         <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3">{title}</h3>
         <MoreVertical size={16} className="text-gray-400 cursor-pointer" />
      </div>
      <div className="h-56 relative">
         <ResponsiveContainer width="100%" height="100%">
            <PieChart>
               <Pie
                  data={data}
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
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
            <span className="text-gray-400 text-xs">Total</span>
            <span className="text-2xl font-bold text-sage-800">{totalValue}</span>
         </div>
      </div>
      <div className="flex flex-wrap justify-center gap-4 text-center mt-2">
         {data.map(source => (
            <div key={source.name} className="flex flex-col items-center">
               <div className="flex items-center gap-1">
                  <span className="text-xs font-bold" style={{ color: source.color }}>{source.value}</span>
                  <span className="text-[10px] text-gray-400 uppercase truncate max-w-[80px]">{source.name}</span>
               </div>
            </div>
         ))}
      </div>
   </div>
);

export const ExpenseStructureChart: React.FC<{ data: { name: string, value: number, color: string }[] }> = ({ data }) => (
   <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-5 mt-6">
      <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3 mb-4">Expenses</h3>
      <div className="h-48 relative">
         <ResponsiveContainer width="100%" height="100%">
            <PieChart>
               <Pie
                  data={data}
                  innerRadius={40}
                  outerRadius={65}
                  paddingAngle={2}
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
            <span className="text-[10px] text-gray-400">Total</span>
            <span className="text-sm font-bold text-sage-800">₱{(data.reduce((a, b) => a + b.value, 0) / 1000).toFixed(1)}k</span>
         </div>
      </div>
      <div className="space-y-2 mt-2">
         {data.map(item => (
            <div key={item.name} className="flex justify-between items-center text-xs">
               <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: item.color }}></div>
                  <span className="text-gray-600">{item.name}</span>
               </div>
               <span className="font-bold text-sage-700">₱{item.value.toLocaleString()}</span>
            </div>
         ))}
      </div>
   </div>
);

export const GroupProductivityChart: React.FC<GroupProductivityProps> = ({ data }) => (
   <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-5 mt-6">
      <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3 mb-2">Top Groups (Tons)</h3>
      <div className="h-48 w-full">
         <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
               <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#F3F4F6" />
               <XAxis type="number" hide />
               <YAxis
                  dataKey="name"
                  type="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: '#6B7280', fontSize: 10, fontWeight: 600 }}
                  width={70}
               />
               <Tooltip
                  cursor={{ fill: '#F1F3E0', opacity: 0.5 }}
                  contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
               />
               <Bar dataKey="value" fill="#778873" radius={[0, 4, 4, 0]} barSize={15} />
            </BarChart>
         </ResponsiveContainer>
      </div>
   </div>
);

export const DebtStatusCard: React.FC<DebtStatusProps> = ({ paidCount, unpaidCount, totalUnpaid }) => (
   <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-5">
      <div className="flex justify-between items-center mb-6">
         <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3">Debt Overview</h3>
      </div>
      <div className="flex items-end gap-2 mb-2">
         <h2 className="text-2xl font-bold text-sage-800">₱{totalUnpaid.toLocaleString()}</h2>
         <span className="text-xs text-red-500 font-medium mb-1">Outstanding</span>
      </div>
      <div className="w-full bg-gray-100 h-1.5 rounded-full overflow-hidden flex mb-6">
         <div className="bg-red-400" style={{ width: `${(unpaidCount / (paidCount + unpaidCount || 1)) * 100}%` }}></div>
         <div className="bg-green-400" style={{ width: `${(paidCount / (paidCount + unpaidCount || 1)) * 100}%` }}></div>
      </div>
      <div className="space-y-3">
         <div className="flex justify-between items-center text-sm">
            <div className="flex items-center gap-2 text-gray-600"><CheckCircle size={14} className="text-green-500" /> Fully Paid Debts</div>
            <span className="font-medium text-gray-400">{paidCount}</span>
         </div>
         <div className="flex justify-between items-center text-sm">
            <div className="flex items-center gap-2 text-gray-600"><AlertCircle size={14} className="text-red-400" /> Outstanding Debts</div>
            <span className="font-medium text-gray-400">{unpaidCount}</span>
         </div>
      </div>
   </div>
);

export const RecentActivities: React.FC = () => (
   <div className="bg-white rounded-xl shadow-sm border border-sage-100 p-5 flex flex-col">
      <div className="flex justify-between items-center mb-3">
         <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3">System Activity</h3>
      </div>
      <div className="relative pl-4 border-l border-dashed border-gray-300 space-y-4">
         <div className="relative">
            <span className="absolute -left-[21px] top-1 w-3 h-3 rounded-full border-2 border-white shadow-sm bg-green-400"></span>
            <div>
               <p className="text-xs text-gray-800 font-medium leading-snug">System Operational</p>
               <p className="text-[10px] text-gray-400 mt-1">Dashboard updated with latest data.</p>
            </div>
         </div>
      </div>
   </div>
);

export const RecentTravelsTable: React.FC<RecentTravelsTableProps> = ({ travels, getLandName, getPlateName, getDriverName, onView }) => {
   const [currentPage, setCurrentPage] = useState(1);
   const [entriesPerPage, setEntriesPerPage] = useState(5);
   const [searchQuery, setSearchQuery] = useState('');

   const filteredData = travels.filter(row =>
      row.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      getLandName(row.land).toLowerCase().includes(searchQuery.toLowerCase())
   );

   const totalPages = Math.ceil(filteredData.length / entriesPerPage);
   const indexOfLastItem = currentPage * entriesPerPage;
   const indexOfFirstItem = indexOfLastItem - entriesPerPage;
   const currentItems = filteredData.slice(indexOfFirstItem, indexOfLastItem);

   const handlePageChange = (page: number) => {
      if (page >= 1 && page <= totalPages) {
         setCurrentPage(page);
      }
   };

   return (
      <div className="bg-white rounded-xl shadow-sm border border-sage-100">
         {/* Header Controls */}
         <div className="p-4 border-b border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <h3 className="font-bold text-sage-700 border-l-4 border-sage-400 pl-3">Recent Travel Records</h3>
            <div className="flex items-center gap-4">
               <div className="flex items-center gap-2 text-sm text-sage-600">
                  <span>Show</span>
                  <select
                     value={entriesPerPage}
                     onChange={(e) => { setEntriesPerPage(Number(e.target.value)); setCurrentPage(1); }}
                     className="bg-sage-50 border border-sage-200 rounded px-2 py-1 focus:outline-none focus:border-sage-400 text-sage-700 text-xs"
                  >
                     <option value={5}>5</option>
                     <option value={10}>10</option>
                     <option value={25}>25</option>
                  </select>
               </div>
               <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400 font-medium text-xs">Search:</span>
                  <input
                     type="text"
                     value={searchQuery}
                     onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                     className="pl-16 pr-4 py-1.5 border border-sage-200 rounded-lg text-sm focus:outline-none focus:border-sage-400 w-full sm:w-48"
                  />
               </div>
            </div>
         </div>

         <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
               <thead>
                  <tr className="bg-sage-50 border-b border-sage-200 text-xs font-bold text-sage-600 uppercase tracking-wider">
                     {/* <th className="px-6 py-4">Date</th> */}
                     <th className="px-6 py-4">Travel Name</th>
                     <th className="px-6 py-4">Land / Route</th>
                     <th className="px-6 py-4">Driver</th>
                     <th className="px-6 py-4 text-right">Tons</th>
                     <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
               </thead>
               <tbody className="divide-y divide-sage-100">
                  {currentItems.length > 0 ? currentItems.map((row) => (
                     <tr key={row.id} className="hover:bg-sage-50 transition-colors">
                        {/* <td className="px-6 py-4 text-gray-600 text-sm">{row.date || 'N/A'}</td> */}
                        <td className="px-6 py-4">
                           <div className="font-medium text-sage-800 text-sm">{row.name}</div>
                           {row.ticket && <div className="text-xs text-sage-800 bg-blue-50 inline-block px-1 rounded">{row.ticket}</div>}
                        </td>
                        <td className="px-6 py-4 text-gray-600 text-sm">
                           {getLandName(row.land)}
                           <div className="text-xs text-gray-400">{getPlateName(row.plateNumber)}</div>
                        </td>
                        <td className="px-6 py-4 text-gray-600 text-sm">{getDriverName(row.driver)}</td>
                        <td className="px-6 py-4 text-right font-mono text-sage-700">{row.tons}</td>
                        <td className="px-6 py-4 text-right">
                           <button
                              onClick={() => onView(row)}
                              className="p-1.5 rounded-md bg-green-50 text-green-600 hover:bg-green-100 cursor-pointer transition-colors"
                              title="View Details"
                           >
                              <FileText size={14} />
                           </button>
                        </td>
                     </tr>
                  )) : (
                     <tr><td colSpan={6} className="p-8 text-center text-gray-400">No records found.</td></tr>
                  )}
               </tbody>
            </table>
         </div>

         {/* Footer Pagination */}
         <div className="p-4 border-t border-sage-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-sm text-sage-500">
            <div>Showing {filteredData.length > 0 ? indexOfFirstItem + 1 : 0} to {Math.min(indexOfLastItem, filteredData.length)} of {filteredData.length} entries</div>
            <div className="flex gap-1">
               <button
                  onClick={() => handlePageChange(currentPage - 1)}
                  disabled={currentPage === 1}
                  className="px-3 py-1 border border-sage-200 rounded hover:bg-sage-50 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
               >
                  Previous
               </button>

               {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                  <button
                     key={page}
                     onClick={() => handlePageChange(page)}
                     className={`px-3 py-1 border rounded text-xs ${currentPage === page ? 'bg-sage-600 text-white border-sage-600' : 'border-sage-200 hover:bg-sage-50'}`}
                  >
                     {page}
                  </button>
               ))}

               <button
                  onClick={() => handlePageChange(currentPage + 1)}
                  disabled={currentPage === totalPages || totalPages === 0}
                  className="px-3 py-1 border border-sage-200 rounded hover:bg-sage-50 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
               >
                  Next
               </button>
            </div>
         </div>
      </div>
   );
};
