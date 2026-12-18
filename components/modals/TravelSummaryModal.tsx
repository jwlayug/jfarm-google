import React, { useState, useEffect } from 'react';
import { X, Briefcase, TrendingUp, TrendingDown, Users, ArrowLeft, CheckCircle2, XCircle, ChevronRight } from 'lucide-react';
import { Travel, Group, Employee, Driver } from '../../types';

interface TravelSummaryModalProps {
   isOpen: boolean;
   onClose: () => void;
   travels: Travel[];
   group: Group | null;
   employees: Employee[];
   drivers: Driver[];
}

const TravelSummaryModal: React.FC<TravelSummaryModalProps> = ({
   isOpen,
   onClose,
   travels,
   group,
   employees,
   drivers
}) => {
   const [activeTab, setActiveTab] = useState<'employee' | 'travel'>('employee');
   const [selectedEmployeeId, setSelectedEmployeeId] = useState<string | null>(null);
   const [selectedTravelId, setSelectedTravelId] = useState<string | null>(null);

   useEffect(() => {
      if (!isOpen) {
         setSelectedEmployeeId(null);
         setSelectedTravelId(null);
      }
   }, [isOpen]);

   // Helper: Get Employee Name
   const getEmployeeName = (id: string) => employees.find(e => e.id === id)?.name || id;
   // Helper: Format Currency
   const formatCurrency = (val: number) => '₱' + val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

   if (!isOpen || !group) return null;

   // --- AGGREGATION LOGIC ---

   // 1. Employee Aggregates
   const employeeEarnings: Record<string, number> = {};
   const employeeTravelCount: Record<string, number> = {};

   // Initialize all group employees with 0
   group.employees.forEach(empId => {
      const emp = employees.find(e => e.id === empId);
      if (emp?.type === 'Staff') {
         employeeEarnings[empId] = 0;
         employeeTravelCount[empId] = 0;
      }
   });

   // 2. Travel Aggregates & Helper Function
   const getTravelMetrics = (travel: Travel) => {
      // Income
      const sugarIncome = (travel.sugarcane_price || 0) * (travel.bags || 0);
      const molassesIncome = (travel.molasses_price || 0) * (travel.molasses || 0);
      const totalIncome = sugarIncome + molassesIncome;

      // Wages
      const tons = travel.tons || 0;
      const groupWage = group.wage || 0;
      const totalWagePot = tons * groupWage;

      // Staff Wage Calc
      const presentAttendance = (travel.attendance || []).filter(a => a.present);
      const staffAttendance = presentAttendance.filter(a => {
         const emp = employees.find(e => e.id === a.employeeId);
         return emp?.type === 'Staff';
      });
      const staffCount = staffAttendance.length;
      const wagePerStaff = staffCount > 0 ? totalWagePot / staffCount : 0;

      // Expenses
      const otherExp = travel.expenses?.reduce((sum, exp) => sum + exp.amount, 0) || 0;

      // Driver Calculations
      const driverTip = travel.driverTip || 0;

      // Find Driver Base Wage
      const driverRec = drivers.find(d => d.employeeId === travel.driver);
      const driverBaseWage = driverRec?.wage || 0;

      // Driver Wage Left (Base - Tip)
      const driverWageLeft = Math.max(0, driverBaseWage - driverTip);

      // Total Expenses includes Driver Wage Left
      const totalExpenses = totalWagePot + driverTip + driverWageLeft + otherExp;

      const netIncome = totalIncome - totalExpenses;

      return {
         totalIncome,
         sugarIncome,
         molassesIncome,
         totalExpenses,
         totalWagePot,
         driverTip,
         driverWageLeft,
         otherExp,
         netIncome,
         staffCount,
         wagePerStaff,
         staffAttendance
      };
   };

   let totalIncome = 0;
   let totalExpenses = 0;
   let totalSugarcaneIncome = 0;
   let totalMolassesIncome = 0;
   let totalWagesPaid = 0;
   let totalDriverTips = 0;
   let totalDriverWageLeft = 0;
   let totalOtherExpenses = 0;

   travels.forEach(travel => {
      const metrics = getTravelMetrics(travel);

      totalSugarcaneIncome += metrics.sugarIncome;
      totalMolassesIncome += metrics.molassesIncome;
      totalIncome += metrics.totalIncome;

      totalWagesPaid += metrics.totalWagePot;
      totalDriverTips += metrics.driverTip;
      totalDriverWageLeft += metrics.driverWageLeft;
      totalOtherExpenses += metrics.otherExp;
      totalExpenses += metrics.totalExpenses;

      // Distribute wages to map for employee tab
      metrics.staffAttendance.forEach(att => {
         if (employeeEarnings[att.employeeId] !== undefined) {
            employeeEarnings[att.employeeId] += metrics.wagePerStaff;
            employeeTravelCount[att.employeeId] += 1;
         } else {
            employeeEarnings[att.employeeId] = metrics.wagePerStaff;
            employeeTravelCount[att.employeeId] = 1;
         }
      });
   });

   const netIncome = totalIncome - totalExpenses;

   // Convert Employee Map to Array for display
   const employeeList = Object.entries(employeeEarnings)
      .map(([id, amount]) => ({
         id,
         name: getEmployeeName(id),
         amount,
         count: employeeTravelCount[id]
      }))
      .sort((a, b) => b.amount - a.amount);

   // --- RENDER FUNCTIONS ---

   const renderEmployeeDetail = () => {
      if (!selectedEmployeeId) return null;

      const empName = getEmployeeName(selectedEmployeeId);
      const empTotal = employeeEarnings[selectedEmployeeId] || 0;

      return (
         <div className="space-y-4 h-full flex flex-col">
            <div className="flex items-center gap-3 pb-4 border-b border-sage-100 shrink-0">
               <button
                  onClick={() => setSelectedEmployeeId(null)}
                  className="p-2 hover:bg-sage-100 rounded-xl text-sage-500 hover:text-sage-800 transition-colors"
               >
                  <ArrowLeft size={18} />
               </button>
               <div className="min-w-0">
                  <h3 className="text-base font-bold text-sage-900 truncate">{empName}</h3>
                  <p className="text-xs text-sage-400">Attendance History</p>
               </div>
               <div className="ml-auto text-right shrink-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sage-400">Total Earned</p>
                  <p className="text-lg font-bold text-emerald-700 font-mono tabular-nums">{formatCurrency(empTotal)}</p>
               </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
               {travels.map((travel, idx) => {
                  const metrics = getTravelMetrics(travel);
                  const isPresent = travel.attendance?.find(a => a.employeeId === selectedEmployeeId)?.present || false;
                  const wageEarned = isPresent ? metrics.wagePerStaff : 0;

                  return (
                     <div
                        key={travel.id}
                        className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors ${
                           isPresent ? 'bg-white border-sage-200/70' : 'bg-sage-50/50 border-sage-100 opacity-70'
                        }`}
                     >
                        <div className="flex items-center gap-3 min-w-0">
                           <span className="text-xs text-sage-400 font-mono w-5 tabular-nums">{idx + 1}</span>
                           <div className="min-w-0">
                              <div className="font-semibold text-sm text-sage-900 truncate">{travel.name}</div>
                              <div className="text-[11px] text-sage-400 flex items-center gap-2 mt-0.5 tabular-nums">
                                 {travel.ticket && <span className="font-mono">#{travel.ticket}</span>}
                                 <span>{travel.tons} tons</span>
                              </div>
                           </div>
                        </div>

                        <div className="flex items-center gap-3 shrink-0">
                           {isPresent ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                                 <CheckCircle2 size={11} /> Present
                              </span>
                           ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-500 bg-rose-50 px-2.5 py-0.5 rounded-full">
                                 <XCircle size={11} /> Absent
                              </span>
                           )}

                           <div className="w-24 text-right font-mono text-sm font-semibold text-sage-800 tabular-nums">
                              {isPresent ? formatCurrency(wageEarned) : '—'}
                           </div>
                        </div>
                     </div>
                  );
               })}
            </div>
         </div>
      );
   };

   const renderTravelDetail = () => {
      if (!selectedTravelId) return null;
      const travel = travels.find(t => t.id === selectedTravelId);
      if (!travel) return null;

      const metrics = getTravelMetrics(travel);

      return (
         <div className="space-y-5 h-full flex flex-col">
            <div className="flex items-center gap-3 pb-4 border-b border-sage-100 shrink-0">
               <button
                  onClick={() => setSelectedTravelId(null)}
                  className="p-2 hover:bg-sage-100 rounded-xl text-sage-500 hover:text-sage-800 transition-colors"
               >
                  <ArrowLeft size={18} />
               </button>
               <div className="min-w-0">
                  <h3 className="text-base font-bold text-sage-900 truncate">{travel.name}</h3>
                  <p className="text-xs text-sage-400 truncate tabular-nums">
                     {travel.ticket ? `Ticket #${travel.ticket}` : 'No Ticket'}
                     {travel.ticketOwner ? ` · Owner: ${travel.ticketOwner}` : ''}
                     {` · ${travel.tons} tons`}
                  </p>
               </div>
               <div className="ml-auto text-right shrink-0">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-sage-400">Net Income</p>
                  <p className={`text-lg font-bold font-mono tabular-nums ${metrics.netIncome >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                     {formatCurrency(metrics.netIncome)}
                  </p>
               </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-1">
               {/* Income Breakdown */}
               <div className="bg-white p-4 rounded-2xl border border-sage-200/70">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-sage-500 mb-3 flex items-center gap-2">
                     <TrendingUp size={14} className="text-emerald-600" /> Income Computation
                  </h4>
                  <div className="space-y-2 text-xs">
                     <div className="flex justify-between items-center py-1">
                        <span className="text-sage-600">Sugarcane ({travel.bags} bags × {formatCurrency(travel.sugarcane_price || 0)})</span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">{formatCurrency(metrics.sugarIncome)}</span>
                     </div>
                     <div className="flex justify-between items-center py-1">
                        <span className="text-sage-600">Molasses ({travel.molasses} × {formatCurrency(travel.molasses_price || 0)})</span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">{formatCurrency(metrics.molassesIncome)}</span>
                     </div>
                     <div className="border-t border-sage-100 pt-2.5 flex justify-between items-center font-bold text-sm text-sage-900">
                        <span>Total Income</span>
                        <span className="font-mono text-emerald-700 tabular-nums">{formatCurrency(metrics.totalIncome)}</span>
                     </div>
                  </div>
               </div>

               {/* Expenses Breakdown */}
               <div className="bg-white p-4 rounded-2xl border border-sage-200/70">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-sage-500 mb-3 flex items-center gap-2">
                     <TrendingDown size={14} className="text-rose-500" /> Expense Computation
                  </h4>
                  <div className="space-y-2 text-xs">
                     <div className="flex justify-between items-center py-1">
                        <div>
                           <span className="text-sage-700 font-medium">Staff Wages</span>
                           <span className="block text-[11px] text-sage-400 tabular-nums">{travel.tons} tons × {formatCurrency(group.wage)} rate</span>
                        </div>
                        <span className="font-mono font-semibold text-rose-600 tabular-nums">{formatCurrency(metrics.totalWagePot)}</span>
                     </div>
                     <div className="flex justify-between items-center py-1">
                        <span className="text-sage-600">Driver Tip</span>
                        <span className="font-mono font-semibold text-rose-600 tabular-nums">{formatCurrency(metrics.driverTip)}</span>
                     </div>
                     <div className="flex justify-between items-center py-1">
                        <span className="text-sage-600">Driver Wage Left</span>
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">{formatCurrency(metrics.driverWageLeft)}</span>
                     </div>
                     {travel.expenses && travel.expenses.length > 0 && travel.expenses.map((exp, i) => (
                        <div key={i} className="flex justify-between items-center py-1">
                           <span className="text-sage-600">{exp.name}</span>
                           <span className="font-mono font-semibold text-rose-600 tabular-nums">{formatCurrency(exp.amount)}</span>
                        </div>
                     ))}
                     <div className="border-t border-sage-100 pt-2.5 flex justify-between items-center font-bold text-sm text-sage-900">
                        <span>Total Expenses</span>
                        <span className="font-mono text-rose-600 tabular-nums">-{formatCurrency(metrics.totalExpenses)}</span>
                     </div>
                  </div>
               </div>

               {/* Wage Distribution Info */}
               <div className="bg-white p-4 rounded-2xl border border-sage-200/70 space-y-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-sage-500 flex items-center gap-2">
                     <Users size={14} className="text-sage-600" /> Wage Breakdown
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                     <div className="bg-sage-50/70 p-3 rounded-xl border border-sage-100 text-center">
                        <p className="text-[10px] font-semibold text-sage-400 uppercase tracking-wider mb-0.5">Active Staff</p>
                        <p className="font-bold text-sage-900 text-base tabular-nums">{metrics.staffCount}</p>
                     </div>
                     <div className="bg-sage-50/70 p-3 rounded-xl border border-sage-100 text-center">
                        <p className="text-[10px] font-semibold text-sage-400 uppercase tracking-wider mb-0.5">Wage Per Person</p>
                        <p className="font-bold text-sage-900 text-base font-mono tabular-nums">{formatCurrency(metrics.wagePerStaff)}</p>
                     </div>
                  </div>

                  <div className="rounded-xl border border-sage-100 overflow-hidden">
                     <div className="bg-sage-50/70 px-3 py-2 text-[11px] font-semibold text-sage-500 uppercase tracking-wider border-b border-sage-100">
                        Present Staff
                     </div>
                     <div className="divide-y divide-sage-100/80 max-h-36 overflow-y-auto">
                        {metrics.staffAttendance.map(att => (
                           <div key={att.employeeId} className="flex justify-between items-center px-3 py-2 text-xs">
                              <span className="text-sage-800 font-medium">{getEmployeeName(att.employeeId)}</span>
                              <span className="text-emerald-700 font-mono font-semibold tabular-nums">{formatCurrency(metrics.wagePerStaff)}</span>
                           </div>
                        ))}
                        {metrics.staffAttendance.length === 0 && (
                           <div className="p-3 text-center text-sage-400 text-xs">No staff present</div>
                        )}
                     </div>
                  </div>
               </div>
            </div>
         </div>
      );
   };

   return (
      <div className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4 backdrop-blur-sm">
         <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col h-[85vh] border border-sage-100">

            {/* Header */}
            <div className="px-6 py-4 border-b border-sage-100 bg-sage-50/40 flex justify-between items-center shrink-0">
               <div className="min-w-0">
                  <h2 className="text-sage-900 font-bold text-lg tracking-tight">Group Summary</h2>
                  <p className="text-sage-500 text-xs mt-0.5 truncate">
                     {group.name} · {travels.length} {travels.length === 1 ? 'travel' : 'travels'} recorded
                  </p>
               </div>
               <button
                  onClick={onClose}
                  className="p-2 rounded-xl text-sage-400 hover:text-sage-700 hover:bg-sage-100 transition-colors"
               >
                  <X size={18} />
               </button>
            </div>

            {/* Tabs (Hide if viewing detail) */}
            {!selectedEmployeeId && !selectedTravelId && (
               <div className="px-6 py-3 border-b border-sage-100 bg-white shrink-0">
                  <div className="inline-flex w-full bg-sage-100/70 p-1 rounded-xl border border-sage-200/50">
                     <button
                        onClick={() => setActiveTab('employee')}
                        className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all ${
                           activeTab === 'employee'
                              ? 'bg-white text-sage-900 shadow-sm'
                              : 'text-sage-500 hover:text-sage-800'
                        }`}
                     >
                        <Users size={14} /> Employee Summary
                     </button>
                     <button
                        onClick={() => setActiveTab('travel')}
                        className={`flex-1 py-1.5 text-xs font-semibold rounded-lg flex items-center justify-center gap-2 transition-all ${
                           activeTab === 'travel'
                              ? 'bg-white text-sage-900 shadow-sm'
                              : 'text-sage-500 hover:text-sage-800'
                        }`}
                     >
                        <Briefcase size={14} /> Travel Summary
                     </button>
                  </div>
               </div>
            )}

            {/* Content */}
            <div className="p-6 overflow-y-auto flex-1 bg-sage-50/30">

               {/* TAB: Employee Summary */}
               {activeTab === 'employee' && (
                  selectedEmployeeId ? renderEmployeeDetail() : (
                     <div className="space-y-5">
                        <div className="bg-white p-5 rounded-2xl border border-sage-200/70 flex justify-between items-center">
                           <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 mb-1">Total Wages Distributed</p>
                              <p className="text-2xl font-bold text-sage-900 font-mono tabular-nums">{formatCurrency(totalWagesPaid)}</p>
                           </div>
                           <div className="text-right">
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 mb-1">Active Staff</p>
                              <p className="text-xl font-bold text-sage-700 tabular-nums">{employeeList.length}</p>
                           </div>
                        </div>

                        <div className="space-y-2.5">
                           <div className="flex justify-between items-center px-1">
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-sage-400">Staff Earnings Breakdown</h3>
                              <span className="text-[11px] text-sage-400">Click row for details</span>
                           </div>

                           <div className="bg-white rounded-2xl border border-sage-200/70 divide-y divide-sage-100/80 overflow-hidden">
                              {employeeList.length > 0 ? employeeList.map(emp => (
                                 <div
                                    key={emp.id}
                                    onClick={() => setSelectedEmployeeId(emp.id)}
                                    className="flex justify-between items-center px-4 py-3 hover:bg-sage-50/60 transition-colors cursor-pointer group"
                                 >
                                    <div className="flex items-center gap-3 min-w-0">
                                       <div className="w-8 h-8 rounded-full bg-sage-100 flex items-center justify-center text-sage-700 font-bold text-xs shrink-0">
                                          {emp.name.charAt(0)}
                                       </div>
                                       <div className="min-w-0">
                                          <p className="text-sm font-semibold text-sage-900 truncate">{emp.name}</p>
                                          <p className="text-[11px] text-sage-400 tabular-nums">
                                             Present in {emp.count} / {travels.length} travels
                                          </p>
                                       </div>
                                    </div>
                                    <div className="flex items-center gap-2.5 shrink-0">
                                       <span className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                                          {formatCurrency(emp.amount)}
                                       </span>
                                       <ChevronRight size={15} className="text-sage-300 group-hover:text-sage-600 transition-colors" />
                                    </div>
                                 </div>
                              )) : (
                                 <p className="text-xs text-sage-400 italic text-center py-8">No staff earnings recorded.</p>
                              )}
                           </div>
                        </div>
                     </div>
                  )
               )}

               {/* TAB: Travel Summary */}
               {activeTab === 'travel' && (
                  selectedTravelId ? renderTravelDetail() : (
                     <div className="space-y-5">
                        {/* Net Income Card */}
                        <div className="bg-white p-5 rounded-2xl border border-sage-200/70 text-center">
                           <p className="text-[11px] font-semibold uppercase tracking-wider text-sage-400 mb-1">Total Net Income</p>
                           <p className={`text-3xl font-bold font-mono tabular-nums ${netIncome >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                              {formatCurrency(netIncome)}
                           </p>
                           <p className="text-xs text-sage-400 mt-1 tabular-nums">Across {travels.length} travels</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                           {/* Income Section */}
                           <div className="bg-white p-4 rounded-2xl border border-sage-200/70">
                              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sage-500 mb-3.5">
                                 <TrendingUp size={14} className="text-emerald-600" /> Income Sources
                              </h3>
                              <div className="space-y-2.5 text-xs">
                                 <div className="flex justify-between items-center">
                                    <span className="text-sage-600">Sugarcane Sales</span>
                                    <span className="font-mono font-semibold text-sage-800 tabular-nums">{formatCurrency(totalSugarcaneIncome)}</span>
                                 </div>
                                 <div className="flex justify-between items-center">
                                    <span className="text-sage-600">Molasses Sales</span>
                                    <span className="font-mono font-semibold text-sage-800 tabular-nums">{formatCurrency(totalMolassesIncome)}</span>
                                 </div>
                                 <div className="h-px bg-sage-100 my-1"></div>
                                 <div className="flex justify-between items-center font-bold text-sm text-sage-900">
                                    <span>Total Income</span>
                                    <span className="font-mono text-emerald-700 tabular-nums">{formatCurrency(totalIncome)}</span>
                                 </div>
                              </div>
                           </div>

                           {/* Expense Section */}
                           <div className="bg-white p-4 rounded-2xl border border-sage-200/70">
                              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sage-500 mb-3.5">
                                 <TrendingDown size={14} className="text-rose-500" /> Expense Breakdown
                              </h3>
                              <div className="space-y-2.5 text-xs">
                                 <div className="flex justify-between items-center">
                                    <span className="text-sage-600">Staff Wages</span>
                                    <span className="font-mono font-semibold text-rose-600 tabular-nums">-{formatCurrency(totalWagesPaid)}</span>
                                 </div>
                                 <div className="flex justify-between items-center">
                                    <span className="text-sage-600">Driver Tips</span>
                                    <span className="font-mono font-semibold text-rose-600 tabular-nums">-{formatCurrency(totalDriverTips)}</span>
                                 </div>
                                 <div className="flex justify-between items-center">
                                    <span className="text-sage-600">Driver Wage Left</span>
                                    <span className="font-mono font-semibold text-emerald-700 tabular-nums">{formatCurrency(totalDriverWageLeft)}</span>
                                 </div>
                                 <div className="flex justify-between items-center">
                                    <span className="text-sage-600">Other Expenses</span>
                                    <span className="font-mono font-semibold text-rose-600 tabular-nums">-{formatCurrency(totalOtherExpenses)}</span>
                                 </div>
                                 <div className="h-px bg-sage-100 my-1"></div>
                                 <div className="flex justify-between items-center font-bold text-sm text-sage-900">
                                    <span>Total Expenses</span>
                                    <span className="font-mono text-rose-600 tabular-nums">-{formatCurrency(totalExpenses)}</span>
                                 </div>
                              </div>
                           </div>
                        </div>

                        {/* Travel List */}
                        <div className="space-y-2.5">
                           <div className="flex justify-between items-center px-1">
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-sage-400">Travel Log Breakdown</h3>
                              <span className="text-[11px] text-sage-400">Click row for computation</span>
                           </div>
                           <div className="bg-white rounded-2xl border border-sage-200/70 divide-y divide-sage-100/80 overflow-hidden">
                              {travels.map((travel, idx) => {
                                 const metrics = getTravelMetrics(travel);
                                 return (
                                    <div
                                       key={travel.id}
                                       onClick={() => setSelectedTravelId(travel.id)}
                                       className="px-4 py-3 hover:bg-sage-50/60 transition-colors cursor-pointer flex justify-between items-center gap-3 group"
                                    >
                                       <div className="flex items-center gap-3 min-w-0">
                                          <span className="text-xs font-mono text-sage-400 w-6 tabular-nums">#{idx + 1}</span>
                                          <div className="min-w-0">
                                             <p className="text-sm font-semibold text-sage-900 truncate">{travel.name}</p>
                                             <p className="text-[11px] text-sage-400 truncate tabular-nums">
                                                {travel.ticket ? `Ticket #${travel.ticket} · ` : ''}
                                                {travel.ticketOwner ? `Owner: ${travel.ticketOwner} · ` : ''}
                                                {travel.tons} tons
                                             </p>
                                          </div>
                                       </div>
                                       <div className="flex items-center gap-2.5 shrink-0">
                                          <span className={`text-sm font-mono font-semibold tabular-nums ${metrics.netIncome >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>
                                             {formatCurrency(metrics.netIncome)}
                                          </span>
                                          <ChevronRight size={15} className="text-sage-300 group-hover:text-sage-600 transition-colors" />
                                       </div>
                                    </div>
                                 );
                              })}
                           </div>
                        </div>
                     </div>
                  )
               )}

            </div>
         </div>
      </div>
   );
};

export default TravelSummaryModal;
