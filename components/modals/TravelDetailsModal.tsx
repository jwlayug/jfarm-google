import React, { useState, useEffect } from 'react';
import { X, Map, User, Truck, TrendingUp, TrendingDown, DollarSign, Navigation, FileText, UserCheck, UserX } from 'lucide-react';
import { Travel, Group, Employee, Land, Plate, Destination, Driver } from '../../types';

interface TravelDetailsModalProps {
   isOpen: boolean;
   onClose: () => void;
   travel: Travel | null;
   group: Group | null;
   employees: Employee[];
   lands: Land[];
   plates: Plate[];
   destinations: Destination[];
   drivers: Driver[];
}

const TravelDetailsModal: React.FC<TravelDetailsModalProps> = ({
   isOpen,
   onClose,
   travel,
   group,
   employees,
   lands,
   plates,
   destinations,
   drivers
}) => {
   const [attendanceTab, setAttendanceTab] = useState<'attended' | 'absent'>('attended');

   useEffect(() => {
      if (isOpen) {
         setAttendanceTab('attended');
      }
   }, [isOpen, travel?.id]);

   if (!isOpen || !travel) return null;

   // --- Helpers ---
   const formatCurrency = (val: number) => '₱' + val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
   const getEmployeeName = (id: string) => employees.find(e => e.id === id)?.name || id;
   const getLandName = (id: string) => lands.find(l => l.id === id)?.name || id;
   const getPlateName = (id: string) => plates.find(p => p.id === id)?.name || id;
   const getDestName = (id: string) => destinations.find(d => d.id === id)?.name || id;

   // --- Financial Computations ---
   const sugarIncome = (travel.sugarcane_price || 0) * (travel.bags || 0);
   const molassesIncome = (travel.molasses_price || 0) * (travel.molasses || 0);
   const totalIncome = sugarIncome + molassesIncome;

   const groupWageRate = group?.wage || 0;
   const wageExpense = (travel.tons || 0) * groupWageRate;
   const driverTip = travel.driverTip || 0;

   // Driver Wage Calculation
   const driverRec = drivers.find(d => d.employeeId === travel.driver);
   const driverBaseWage = driverRec?.wage || 0;
   // Calculate wage left (Base - Tip), ensuring it doesn't go below zero if tip > base
   const driverWageLeft = Math.max(0, driverBaseWage - driverTip);

   const otherExpenses = travel.expenses?.reduce((sum, e) => sum + e.amount, 0) || 0;

   // Total Expenses = Wages + Driver Tip + Driver Wage Left + Other + Additional Pot
   const additionalPotMoney = travel.additionalPotMoney || 0;
   const totalExpenses = wageExpense + driverTip + driverWageLeft + otherExpenses + additionalPotMoney;

   const netIncome = totalIncome - totalExpenses;

   // Attendance (Attended & Absent)
   const presentIds = new Set((travel.attendance || []).filter(a => a.present).map(a => a.employeeId));
   const absentIdSet = new Set<string>(
      (travel.attendance || []).filter(a => !a.present).map(a => a.employeeId)
   );
   (group?.employees || []).forEach(empId => {
      if (!presentIds.has(empId)) {
         absentIdSet.add(empId);
      }
   });

   const resolveMembers = (ids: Iterable<string>) =>
      Array.from(ids)
         .map(id => employees.find(e => e.id === id))
         .filter(Boolean)
         .sort((a, b) => (a as Employee).name.localeCompare((b as Employee).name)) as Employee[];

   const staffMembers = resolveMembers(presentIds);
   const absentMembers = resolveMembers(absentIdSet);

   return (
      <div className="fixed inset-0 bg-sage-950/45 z-[60] flex items-center justify-center p-4 backdrop-blur-xs">
         <div className="bg-white rounded-2xl shadow-2xl border border-sage-200/80 w-full max-w-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">

            {/* Header */}
            <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center shrink-0">
               <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center">
                     <FileText size={18} />
                  </div>
                  <div>
                     <h2 className="text-white font-bold text-lg tracking-tight">
                        Travel Details
                     </h2>
                     <p className="text-sage-200 text-xs">
                        {travel.date} • {travel.name}
                     </p>
                  </div>
               </div>
               <button onClick={onClose} className="p-1.5 rounded-xl text-sage-200 hover:text-white hover:bg-white/15 transition-colors">
                  <X size={20} />
               </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">

               {/* Net Income Summary Card */}
               <div className={`p-5 rounded-xl border shadow-sm flex justify-between items-center
              ${netIncome >= 0 ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}
           `}>
                  <div>
                     <p className={`text-xs font-bold uppercase mb-1 ${netIncome >= 0 ? 'text-green-600' : 'text-red-500'}`}>
                        Net Profit
                     </p>
                     <p className={`text-3xl font-bold ${netIncome >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                        {formatCurrency(netIncome)}
                     </p>
                  </div>
                  <div className={`p-3 rounded-full ${netIncome >= 0 ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-500'}`}>
                     <DollarSign size={24} />
                  </div>
               </div>

               {/* Logistics Section */}
               <section>
                  <h3 className="text-sm font-bold text-sage-700 mb-3 flex items-center gap-2 border-b border-sage-100 pb-2">
                     <Truck size={16} /> Logistics
                  </h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                     <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-400 uppercase font-bold mb-1">Source & Destination</p>
                        <div className="font-medium text-gray-800 flex items-center gap-2">
                           <Map size={14} className="text-sage-500" /> {getLandName(travel.land)}
                        </div>
                        <div className="font-medium text-gray-800 flex items-center gap-2 mt-1">
                           <Navigation size={14} className="text-sage-500" /> {getDestName(travel.destination)}
                        </div>
                     </div>
                     <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-400 uppercase font-bold mb-1">Transport</p>
                        <div className="font-medium text-gray-800">{getPlateName(travel.plateNumber)}</div>
                        <div className="font-medium text-gray-800 flex items-center gap-2 mt-1">
                           <User size={14} className="text-sage-500" /> {getEmployeeName(travel.driver)}
                        </div>
                     </div>
                     <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-400 uppercase font-bold mb-1">Weight & Ticket</p>
                        <p className="font-medium text-gray-800">{travel.tons} tons</p>
                        <p className="text-gray-500 text-xs">{travel.ticket || 'No Ticket #'}</p>
                        {travel.ticketOwner && <p className="text-gray-500 text-xs">Owner: {travel.ticketOwner}</p>}
                     </div>
                     <div className="bg-gray-50 p-3 rounded-lg">
                        <p className="text-xs text-gray-400 uppercase font-bold mb-1">Group</p>
                        <p className="font-medium text-gray-800">{group?.name || 'Unknown Group'}</p>
                        <p className="text-gray-500 text-xs">
                           {staffMembers.length} present · {absentMembers.length} absent
                        </p>
                     </div>
                  </div>
               </section>

               {/* Financials Section */}
               <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Income */}
                  <section className="bg-white border border-sage-100 rounded-xl overflow-hidden">
                     <div className="bg-green-50 px-4 py-3 border-b border-green-100 flex items-center gap-2 text-green-800 font-bold text-sm">
                        <TrendingUp size={16} /> Income
                     </div>
                     <div className="p-4 space-y-3 text-sm">
                        <div className="flex justify-between">
                           <span className="text-gray-600">Sugarcane ({travel.bags} bags)</span>
                           <span className="font-medium text-green-700">{formatCurrency(sugarIncome)}</span>
                        </div>
                        {travel.sugarcane_price !== undefined && (
                           <div className="flex justify-between pl-4 text-xs">
                              <span className="text-gray-500">Price per bag</span>
                              <span className="text-gray-600">{formatCurrency(travel.sugarcane_price)}</span>
                           </div>
                        )}
                        <div className="flex justify-between">
                           <span className="text-gray-600">Molasses ({travel.molasses})</span>
                           <span className="font-medium text-green-700">{formatCurrency(molassesIncome)}</span>
                        </div>
                        <div className="border-t border-green-100 pt-2 flex justify-between font-bold text-green-900">
                           <span>Total</span>
                           <span>{formatCurrency(totalIncome)}</span>
                        </div>
                     </div>
                  </section>

                  {/* Expenses */}
                  <section className="bg-white border border-sage-100 rounded-xl overflow-hidden">
                     <div className="bg-red-50 px-4 py-3 border-b border-red-100 flex items-center gap-2 text-red-800 font-bold text-sm">
                        <TrendingDown size={16} /> Expenses
                     </div>
                     <div className="p-4 space-y-3 text-sm">
                        <div className="flex justify-between">
                           <span className="text-gray-600">Wages ({travel.tons}t × {formatCurrency(groupWageRate)})</span>
                           <span className="font-medium text-red-700">-{formatCurrency(wageExpense)}</span>
                        </div>
                        {travel.additionalPotMoney != null && (
                           <div className="flex justify-between pl-4 text-xs">
                              <span className="text-gray-500">Additional Pot Money</span>
                              <span className="text-red-600">-{formatCurrency(travel.additionalPotMoney)}</span>
                           </div>
                        )}
                        <div className="flex justify-between">
                           <span className="text-gray-600">Driver Tip</span>
                           <span className="font-medium text-red-700">-{formatCurrency(driverTip)}</span>
                        </div>
                        <div className="flex justify-between">
                           <span className="text-gray-600">Driver Wage Left</span>
                           <span className="font-medium text-sage-700">{formatCurrency(driverWageLeft)}</span>
                        </div>
                        {travel.expenses && travel.expenses.map((exp, i) => (
                           <div key={i} className="flex justify-between">
                              <span className="text-gray-600">{exp.name}</span>
                              <span className="font-medium text-red-700">-{formatCurrency(exp.amount)}</span>
                           </div>
                        ))}
                        <div className="border-t border-red-100 pt-2 flex justify-between font-bold text-red-900">
                           <span>Total</span>
                           <span>-{formatCurrency(totalExpenses)}</span>
                        </div>
                     </div>
                  </section>
               </div>

               {/* Attendance Tabs (Attended / Absent) */}
               <section>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                     <h3 className="text-sm font-bold text-sage-700 flex items-center gap-2">
                        <User size={16} /> Attendance ({staffMembers.length + absentMembers.length})
                     </h3>

                     <div className="inline-flex rounded-xl bg-sage-100/80 p-1 border border-sage-200/70" role="tablist" aria-label="Attendance status">
                        <button
                           type="button"
                           role="tab"
                           aria-selected={attendanceTab === 'attended'}
                           onClick={() => setAttendanceTab('attended')}
                           className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                              attendanceTab === 'attended'
                                 ? 'bg-white text-emerald-700 shadow-sm'
                                 : 'text-sage-600 hover:text-sage-900'
                           }`}
                        >
                           <UserCheck size={13} />
                           Attended ({staffMembers.length})
                        </button>
                        <button
                           type="button"
                           role="tab"
                           aria-selected={attendanceTab === 'absent'}
                           onClick={() => setAttendanceTab('absent')}
                           className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                              attendanceTab === 'absent'
                                 ? 'bg-white text-rose-600 shadow-sm'
                                 : 'text-sage-600 hover:text-sage-900'
                           }`}
                        >
                           <UserX size={13} />
                           Absent ({absentMembers.length})
                        </button>
                     </div>
                  </div>

                  <div
                     role="tabpanel"
                     className={`p-4 rounded-xl border ${
                        attendanceTab === 'attended'
                           ? 'bg-sage-50 border-sage-100'
                           : 'bg-rose-50/40 border-rose-100'
                     }`}
                  >
                     {attendanceTab === 'attended' ? (
                        <div className="flex flex-wrap gap-2">
                           {staffMembers.length > 0 ? staffMembers.map(emp => (
                              <span key={emp.id} className="bg-white border border-emerald-200 text-emerald-800 px-3 py-1 rounded-full text-xs font-medium shadow-sm">
                                 {emp.name}
                              </span>
                           )) : (
                              <span className="text-gray-400 text-sm italic">No staff recorded present.</span>
                           )}
                        </div>
                     ) : (
                        <div className="flex flex-wrap gap-2">
                           {absentMembers.length > 0 ? absentMembers.map(emp => (
                              <span key={emp.id} className="bg-white border border-rose-200 text-rose-700 px-3 py-1 rounded-full text-xs font-medium shadow-sm">
                                 {emp.name}
                              </span>
                           )) : (
                              <span className="text-gray-500 text-sm italic">All group members attended this travel.</span>
                           )}
                        </div>
                     )}
                  </div>
               </section>
            </div>

            <div className="bg-sage-50/80 px-6 py-4 border-t border-sage-100 flex justify-end shrink-0">
               <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-semibold text-sage-700 bg-white border border-sage-200 rounded-xl hover:bg-sage-100 transition-colors"
               >
                  Close
               </button>
            </div>
         </div>
      </div>
   );
};

export default TravelDetailsModal;