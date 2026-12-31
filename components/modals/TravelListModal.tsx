import React, { useState, useMemo, useEffect } from 'react';
import {
  X, Edit2, Trash2, Truck, BarChart3, FileText, Search,
  Plus, ChevronDown, Users, Wallet, Calendar
} from 'lucide-react';
import { Travel, Group, Land, Plate, Destination, Employee } from '../../types';
import { useFarmData } from '../../context/FarmContext';
import TravelSummaryModal from './TravelSummaryModal';
import DeleteConfirmationModal from './DeleteConfirmationModal';
import { getLocalDateISOString } from '../../utils/dateUtils';

interface TravelListModalProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group | null;
  onEditTravel: (travel: Travel) => void;
  onAddTravel?: (group: Group) => void;
  isChildModalOpen?: boolean;
  lands: Land[];
  plates: Plate[];
  destinations: Destination[];
  employees: Employee[];
}

type DateFilterPreset = 'all' | 'today' | 'week';

const TravelListModal: React.FC<TravelListModalProps> = ({
  isOpen,
  onClose,
  group,
  onEditTravel,
  onAddTravel,
  isChildModalOpen = false,
  lands,
  plates,
  destinations,
  employees
}) => {
  // Use context data ensures we see data from the ACTIVE FARM
  const { travels: allTravels, services, drivers, permissions } = useFarmData();

  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState<DateFilterPreset>('all');

  // Delete State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Esc key closes TravelListModal only if no nested modal is currently open
  useEffect(() => {
    if (!isOpen || isSummaryOpen || isDeleteModalOpen || isChildModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSummaryOpen, isDeleteModalOpen, isChildModalOpen, onClose]);

  // Filter and Sort travels for this group from the global context state
  const travels = useMemo(() => {
    if (!group) return [];
    return allTravels
      .filter(t => t.groupId === group.id)
      .sort((a, b) => {
        const dateA = a.date ? new Date(a.date).getTime() : 0;
        const dateB = b.date ? new Date(b.date).getTime() : 0;
        return dateB - dateA;
      });
  }, [allTravels, group]);

  const getLandName = (id: string) => lands.find(l => l.id === id)?.name || id;
  const getPlateName = (id: string) => plates.find(p => p.id === id)?.name || id;
  const getDestName = (id: string) => destinations.find(d => d.id === id)?.name || id;
  const getEmployeeName = (id: string) => employees.find(e => e.id === id)?.name || id;

  const filteredTravels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const todayStr = getLocalDateISOString();
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekAgoTime = weekAgo.setHours(0, 0, 0, 0);

    return travels.filter(t => {
      if (datePreset === 'today' && t.date !== todayStr) return false;
      if (datePreset === 'week') {
        if (!t.date) return false;
        const tTime = new Date(t.date).setHours(0, 0, 0, 0);
        if (tTime < weekAgoTime) return false;
      }

      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        (t.date && t.date.toLowerCase().includes(q)) ||
        (t.ticket && t.ticket.toLowerCase().includes(q)) ||
        (t.ticketOwner && t.ticketOwner.toLowerCase().includes(q)) ||
        getLandName(t.land).toLowerCase().includes(q) ||
        getDestName(t.destination).toLowerCase().includes(q) ||
        getPlateName(t.plateNumber).toLowerCase().includes(q) ||
        getEmployeeName(t.driver).toLowerCase().includes(q)
      );
    });
  }, [travels, searchQuery, datePreset, lands, destinations, plates, employees]);

  const totalFilteredTons = useMemo(
    () => filteredTravels.reduce((sum, t) => sum + (t.tons || 0), 0),
    [filteredTravels]
  );

  const handleDeleteClick = (id: string) => {
    setItemToDelete(id);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      await services.travels.delete(itemToDelete);
      // Context subscription will automatically update the UI
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch (error) {
      console.error('Failed to delete travel', error);
      alert('Failed to delete travel');
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen || !group) return null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="travel-history-title"
      >
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200 border border-sage-200/80">
          {/* Header */}
          <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex flex-wrap justify-between items-center gap-3 shrink-0">
            <div className="min-w-0">
              <h2 id="travel-history-title" className="text-white font-bold text-lg tracking-tight">
                Travel History
              </h2>
              <p className="text-sage-200 text-xs mt-0.5 truncate">
                {group.name} · {travels.length} {travels.length === 1 ? 'travel' : 'travels'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {permissions.canCreate && onAddTravel && (
                <button
                  type="button"
                  onClick={() => onAddTravel(group)}
                  className="bg-white/15 hover:bg-white/25 text-white border border-white/25 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Plus size={14} /> Add Travel
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsSummaryOpen(true)}
                className="bg-white text-sage-800 hover:bg-sage-50 px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <BarChart3 size={14} /> Summary
              </button>
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl text-sage-200 hover:text-white hover:bg-white/15 transition-colors"
                aria-label="Close travel history"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Search & Quick Filter Bar */}
          {travels.length > 0 && (
            <div className="px-6 py-3 border-b border-sage-100 bg-white flex flex-col md:flex-row md:items-center justify-between gap-2.5 shrink-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl bg-sage-50 p-0.5 border border-sage-200/70">
                  {[
                    { id: 'all' as const, label: 'All' },
                    { id: 'today' as const, label: 'Today' },
                    { id: 'week' as const, label: 'Last 7 Days' },
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDatePreset(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        datePreset === tab.id
                          ? 'bg-white text-sage-900 shadow-sm'
                          : 'text-sage-500 hover:text-sage-800'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <span className="text-xs font-medium text-sage-500 tabular-nums">
                  {filteredTravels.length} {filteredTravels.length === 1 ? 'trip' : 'trips'} ·{' '}
                  <strong className="text-sage-800">{totalFilteredTons.toLocaleString(undefined, { maximumFractionDigits: 2 })} tons</strong>
                </span>
              </div>

              <div className="relative w-full md:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Filter by ticket, land, driver..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-sage-50/60 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
                />
              </div>
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 bg-sage-50/40">
            <div className="space-y-3">
              {filteredTravels.length > 0 ? filteredTravels.map(travel => {
                const attendance = travel.attendance || [];
                const presentStaff = attendance.filter(a => {
                  const emp = employees.find(e => e.id === a.employeeId);
                  return a.present && emp?.type === 'Staff';
                });
                const rate = travel.wage !== undefined ? travel.wage : (group.wage || 0);
                const wagePot = (travel.tons || 0) * rate + (travel.additionalPotMoney || 0);
                const perStaff = presentStaff.length > 0 ? wagePot / presentStaff.length : 0;
                const expTotal = (travel.expenses || []).reduce((sum, e) => sum + (e.amount || 0), 0);

                return (
                  <details
                    key={travel.id}
                    className="group bg-white rounded-2xl border border-sage-200/70 hover:border-sage-300 transition-colors overflow-hidden"
                  >
                    <summary className="list-none p-4 cursor-pointer select-none flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4">
                      <div className="flex items-start gap-3.5 flex-1 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-sage-50 text-sage-600 flex items-center justify-center shrink-0 mt-0.5">
                          <Truck size={17} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold text-sm text-sage-900">{travel.name}</h3>
                            {travel.ticket && (
                              <span className="text-[11px] bg-sage-50 text-sage-700 border border-sage-200/80 px-2 py-0.5 rounded-md font-mono">
                                #{travel.ticket}
                              </span>
                            )}
                            {travel.ticketOwner && (
                              <span className="text-[11px] bg-sage-50 text-sage-500 px-2 py-0.5 rounded-md">
                                Owner: {travel.ticketOwner}
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md font-medium tabular-nums">
                              ₱{perStaff.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/staff
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sage-500 mt-1.5">
                            <span className="tabular-nums">
                              <span className="text-sage-400">Date:</span> {travel.date || 'N/A'}
                            </span>
                            <span>
                              <span className="text-sage-400">Route:</span> {getLandName(travel.land)} → {getDestName(travel.destination)}
                            </span>
                            <span className="font-mono">
                              <span className="font-sans text-sage-400">Plate:</span> {getPlateName(travel.plateNumber)}
                            </span>
                            <span className="font-semibold text-sage-800 tabular-nums">
                              <span className="font-normal text-sage-400">Load:</span> {travel.tons} tons
                            </span>
                          </div>
                        </div>
                      </div>

                      <div
                        className="flex flex-wrap items-center gap-1.5 w-full xl:w-auto justify-end border-t xl:border-t-0 pt-3 xl:pt-0 border-sage-100 shrink-0"
                        onClick={e => e.stopPropagation()}
                      >
                        {permissions.canEdit && (
                          <button
                            type="button"
                            onClick={() => onEditTravel(travel)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-sage-200/80 text-sage-700 rounded-xl hover:bg-sage-50 text-xs font-semibold transition-colors"
                          >
                            <Edit2 size={13} /> Edit
                          </button>
                        )}
                        {permissions.canDelete && (
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(travel.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-rose-200/80 text-rose-600 rounded-xl hover:bg-rose-50 text-xs font-semibold transition-colors"
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                        <span
                          className="p-1.5 text-sage-400 group-open:rotate-180 transition-transform pointer-events-none"
                          aria-hidden="true"
                        >
                          <ChevronDown size={15} />
                        </span>
                      </div>
                    </summary>

                    {/* Expandable Inline Trip Details */}
                    <div className="px-4 pb-4 pt-3 border-t border-sage-100 bg-sage-50/40 space-y-3 text-xs">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="bg-white rounded-xl p-2.5 border border-sage-100">
                          <span className="text-[10px] uppercase tracking-wider text-sage-400 font-semibold block">Driver</span>
                          <span className="font-semibold text-sage-800">{getEmployeeName(travel.driver) || '-'}</span>
                        </div>
                        <div className="bg-white rounded-xl p-2.5 border border-sage-100 tabular-nums">
                          <span className="text-[10px] uppercase tracking-wider text-sage-400 font-semibold block">Wage Rate</span>
                          <span className="font-semibold text-sage-800">₱{rate.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}/ton</span>
                        </div>
                        <div className="bg-white rounded-xl p-2.5 border border-sage-100 tabular-nums">
                          <span className="text-[10px] uppercase tracking-wider text-sage-400 font-semibold block">Total Wage Pot</span>
                          <span className="font-semibold text-emerald-700">₱{wagePot.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                        <div className="bg-white rounded-xl p-2.5 border border-sage-100 tabular-nums">
                          <span className="text-[10px] uppercase tracking-wider text-sage-400 font-semibold block">Trip Expenses</span>
                          <span className="font-semibold text-rose-600">₱{expTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                        </div>
                      </div>

                      {attendance.length > 0 && (
                        <div>
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-sage-500 mb-1.5">
                            <Users size={12} /> Attendance ({attendance.filter(a => a.present).length}/{attendance.length})
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {attendance.map(a => (
                              <span
                                key={a.employeeId}
                                className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                  a.present
                                    ? 'bg-white border-emerald-200 text-emerald-800'
                                    : 'bg-sage-100/70 border-sage-200/60 text-sage-400 line-through'
                                }`}
                              >
                                {getEmployeeName(a.employeeId)}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {(travel.expenses && travel.expenses.length > 0) && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-sage-600">
                          <span className="inline-flex items-center gap-1 font-semibold text-sage-500">
                            <Wallet size={12} /> Expenses:
                          </span>
                          {travel.expenses.map((exp, idx) => (
                            <span key={idx} className="px-2 py-0.5 rounded-md bg-white border border-sage-200/70 tabular-nums">
                              {exp.name || 'Other'}: ₱{(exp.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </span>
                          ))}
                        </div>
                      )}

                      {travel.reminder && travel.reminder.trim() !== '' && (
                        <div className="flex items-start gap-1.5 text-[11px] text-amber-800 bg-amber-50/70 border border-amber-200/60 px-3 py-2 rounded-xl">
                          <Calendar size={13} className="shrink-0 mt-0.5 text-amber-600" />
                          <span>{travel.reminder}</span>
                        </div>
                      )}
                    </div>
                  </details>
                );
              }) : (
                <div className="bg-white rounded-2xl border border-sage-100 text-center py-12 text-sage-400">
                  <FileText size={32} className="mx-auto mb-2 opacity-40" />
                  <p className="text-sm">
                    {travels.length === 0
                      ? 'No travel records found for this group.'
                      : 'No matching travel records.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Group Summary Modal */}
      <TravelSummaryModal
        isOpen={isSummaryOpen}
        onClose={() => setIsSummaryOpen(false)}
        travels={travels}
        group={group}
        employees={employees}
        drivers={drivers}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Travel Record"
        message="Are you sure you want to delete this travel record? This cannot be undone."
        isLoading={isDeleting}
      />
    </>
  );
};

export default TravelListModal;
