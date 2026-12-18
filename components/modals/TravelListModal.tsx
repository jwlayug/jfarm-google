import React, { useState, useMemo } from 'react';
import { X, Edit2, Trash2, Truck, BarChart3, FileText, Search } from 'lucide-react';
import { Travel, Group, Land, Plate, Destination, Employee } from '../../types';
import { useFarmData } from '../../context/FarmContext';
import TravelSummaryModal from './TravelSummaryModal';
import DeleteConfirmationModal from './DeleteConfirmationModal';

interface TravelListModalProps {
  isOpen: boolean;
  onClose: () => void;
  group: Group | null;
  onEditTravel: (travel: Travel) => void;
  lands: Land[];
  plates: Plate[];
  destinations: Destination[];
  employees: Employee[];
}

const TravelListModal: React.FC<TravelListModalProps> = ({
  isOpen,
  onClose,
  group,
  onEditTravel,
  lands,
  plates,
  destinations,
  employees
}) => {
  // Use context data ensures we see data from the ACTIVE FARM
  const { travels: allTravels, services, drivers, permissions } = useFarmData();

  const [isSummaryOpen, setIsSummaryOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Delete State
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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

  const filteredTravels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return travels;
    return travels.filter(t =>
      t.name.toLowerCase().includes(q) ||
      (t.date && t.date.toLowerCase().includes(q)) ||
      (t.ticket && t.ticket.toLowerCase().includes(q)) ||
      (t.ticketOwner && t.ticketOwner.toLowerCase().includes(q)) ||
      getLandName(t.land).toLowerCase().includes(q) ||
      getDestName(t.destination).toLowerCase().includes(q) ||
      getPlateName(t.plateNumber).toLowerCase().includes(q)
    );
  }, [travels, searchQuery, lands, destinations, plates]);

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
      console.error("Failed to delete travel", error);
      alert("Failed to delete travel");
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen || !group) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
        <div className="bg-white rounded-2xl shadow-xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200 border border-sage-100">
          {/* Header */}
          <div className="px-6 py-4 border-b border-sage-100 bg-sage-50/40 flex justify-between items-center gap-3 shrink-0">
            <div className="min-w-0">
              <h2 className="text-sage-900 font-bold text-lg tracking-tight">Travel History</h2>
              <p className="text-sage-500 text-xs mt-0.5 truncate">
                {group.name} · {travels.length} {travels.length === 1 ? 'travel' : 'travels'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setIsSummaryOpen(true)}
                className="bg-sage-700 hover:bg-sage-800 text-white px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors shadow-sm"
              >
                <BarChart3 size={14} /> Summary
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-sage-400 hover:text-sage-700 hover:bg-sage-100 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Search Bar */}
          {travels.length > 0 && (
            <div className="px-6 py-3 border-b border-sage-100 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0">
              <span className="text-xs font-medium text-sage-400 tabular-nums">
                Showing {filteredTravels.length} of {travels.length}
              </span>
              <div className="relative w-full sm:w-64">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Filter by ticket, land, plate..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-sage-50/60 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
                />
              </div>
            </div>
          )}

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-5 bg-sage-50/40">
            <div className="space-y-3">
              {filteredTravels.length > 0 ? filteredTravels.map(travel => (
                <div
                  key={travel.id}
                  className="bg-white p-4 rounded-2xl border border-sage-200/70 hover:border-sage-300 transition-colors flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4"
                >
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

                  <div className="flex flex-wrap gap-2 w-full xl:w-auto justify-end border-t xl:border-t-0 pt-3 xl:pt-0 border-sage-100 shrink-0">
                    {permissions.canEdit && (
                      <button
                        onClick={() => onEditTravel(travel)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-sage-200/80 text-sage-700 rounded-xl hover:bg-sage-50 text-xs font-semibold transition-colors"
                      >
                        <Edit2 size={13} /> Edit
                      </button>
                    )}
                    {permissions.canDelete && (
                      <button
                        onClick={() => handleDeleteClick(travel.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-rose-200/80 text-rose-600 rounded-xl hover:bg-rose-50 text-xs font-semibold transition-colors"
                      >
                        <Trash2 size={13} /> Delete
                      </button>
                    )}
                  </div>
                </div>
              )) : (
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
