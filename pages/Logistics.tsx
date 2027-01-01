import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Hash, Ticket, Navigation, Plus, Trash2, Edit2, Loader2, Search, Truck,
  ChevronUp, ChevronDown, LayoutGrid, Table as TableIcon, Weight, CheckCircle2,
  Award, BarChart3, X
} from 'lucide-react';
import { Plate, TicketOwner, Destination } from '../types';
import { useFarmData } from '../context/FarmContext';
import PlateModal from '../components/modals/PlateModal';
import TicketOwnerModal from '../components/modals/TicketOwnerModal';
import DestinationModal from '../components/modals/DestinationModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type LogisticsTab = 'plates' | 'ticket-owners' | 'destinations';
type StatusFilter = 'all' | 'active' | 'idle';
type SortField = 'name' | 'trips' | 'tons';
type SortDirection = 'asc' | 'desc';

interface UnifiedRow {
  id: string;
  name: string;
  color?: string;
  trips: number;
  tons: number;
  raw: Plate | TicketOwner | Destination;
}

const VALID_TABS: LogisticsTab[] = ['plates', 'ticket-owners', 'destinations'];

const Logistics: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab') as LogisticsTab | null;
  const activeTab: LogisticsTab = tabParam && VALID_TABS.includes(tabParam) ? tabParam : 'plates';

  const {
    plates,
    ticketOwners,
    destinations,
    travels,
    isLoading,
    services,
    permissions
  } = useFarmData();

  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedHighlightId, setSelectedHighlightId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(12);

  // Modals
  const [isPlateModalOpen, setIsPlateModalOpen] = useState(false);
  const [editingPlate, setEditingPlate] = useState<Plate | null>(null);

  const [isOwnerModalOpen, setIsOwnerModalOpen] = useState(false);
  const [editingOwner, setEditingOwner] = useState<TicketOwner | null>(null);

  const [isDestModalOpen, setIsDestModalOpen] = useState(false);
  const [editingDest, setEditingDest] = useState<Destination | null>(null);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<{ id: string; tab: LogisticsTab } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const switchTab = (tab: LogisticsTab) => {
    setSearchParams({ tab });
    setCurrentPage(1);
    setSearchQuery('');
    setStatusFilter('all');
    setSelectedHighlightId(null);
    setSortField(null);
    setSortDirection('asc');
  };

  useEffect(() => {
    setCurrentPage(1);
    setSelectedHighlightId(null);
  }, [activeTab]);

  // --- Stats Aggregation ---
  const { plateStatsMap, ownerStatsMap, destStatsMap } = useMemo(() => {
    const pMap: Record<string, { trips: number; tons: number }> = {};
    const oMap: Record<string, { trips: number; tons: number }> = {};
    const dMap: Record<string, { trips: number; tons: number }> = {};

    travels.forEach(t => {
      const tons = t.tons || 0;
      if (t.plateNumber) {
        if (!pMap[t.plateNumber]) pMap[t.plateNumber] = { trips: 0, tons: 0 };
        pMap[t.plateNumber].trips += 1;
        pMap[t.plateNumber].tons += tons;
      }
      if (t.ticketOwner) {
        const key = t.ticketOwner.trim().toLowerCase();
        if (!oMap[key]) oMap[key] = { trips: 0, tons: 0 };
        oMap[key].trips += 1;
        oMap[key].tons += tons;
      }
      if (t.destination) {
        if (!dMap[t.destination]) dMap[t.destination] = { trips: 0, tons: 0 };
        dMap[t.destination].trips += 1;
        dMap[t.destination].tons += tons;
      }
    });

    return { plateStatsMap: pMap, ownerStatsMap: oMap, destStatsMap: dMap };
  }, [travels]);

  const unifiedRows = useMemo<UnifiedRow[]>(() => {
    if (activeTab === 'plates') {
      return plates.map(p => {
        const s = plateStatsMap[p.id] || plateStatsMap[p.name] || { trips: 0, tons: 0 };
        return { id: p.id, name: p.name, trips: s.trips, tons: s.tons, raw: p };
      });
    }
    if (activeTab === 'ticket-owners') {
      return ticketOwners.map(o => {
        const s =
          ownerStatsMap[o.name.trim().toLowerCase()] ||
          ownerStatsMap[o.id.toLowerCase()] ||
          { trips: 0, tons: 0 };
        return { id: o.id, name: o.name, trips: s.trips, tons: s.tons, raw: o };
      });
    }
    return destinations.map(d => {
      const s = destStatsMap[d.id] || destStatsMap[d.name] || { trips: 0, tons: 0 };
      return { id: d.id, name: d.name, color: d.color, trips: s.trips, tons: s.tons, raw: d };
    });
  }, [activeTab, plates, ticketOwners, destinations, plateStatsMap, ownerStatsMap, destStatsMap]);

  const tabSummary = useMemo(() => {
    const activeCount = unifiedRows.filter(r => r.trips > 0).length;
    const idleCount = unifiedRows.length - activeCount;
    const totalTrips = unifiedRows.reduce((sum, r) => sum + r.trips, 0);
    const totalTons = unifiedRows.reduce((sum, r) => sum + r.tons, 0);
    const topItem = [...unifiedRows].sort((a, b) => b.trips - a.trips)[0];
    const topActive = [...unifiedRows]
      .filter(r => r.trips > 0)
      .sort((a, b) => b.trips - a.trips)
      .slice(0, 5);
    const maxTrips = topActive[0]?.trips || 1;
    return { activeCount, idleCount, totalTrips, totalTons, topItem, topActive, maxTrips };
  }, [unifiedRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = unifiedRows.filter(item => {
      if (selectedHighlightId && item.id !== selectedHighlightId) return false;
      if (statusFilter === 'active' && item.trips === 0) return false;
      if (statusFilter === 'idle' && item.trips > 0) return false;
      if (q && !item.name.toLowerCase().includes(q) && !item.id.toLowerCase().includes(q)) return false;
      return true;
    });

    if (!sortField) {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'name') cmp = a.name.localeCompare(b.name);
      else if (sortField === 'trips') cmp = a.trips - b.trips;
      else cmp = a.tons - b.tons;
      return sortDirection === 'asc' ? cmp : -cmp;
    });
  }, [unifiedRows, searchQuery, statusFilter, selectedHighlightId, sortField, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentItems = filteredRows.slice(indexOfFirstItem, indexOfLastItem);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortField(null);
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
    setCurrentPage(1);
  };

  const renderSortIcon = (field: SortField) => {
    const active = sortField === field;
    return (
      <span className={`inline-flex flex-col ml-1 transition-opacity ${active ? 'opacity-100 text-sage-800' : 'opacity-40 group-hover:opacity-80'}`}>
        <ChevronUp size={9} className={active && sortDirection === 'asc' ? 'text-sage-900' : 'opacity-50'} />
        <ChevronDown size={9} className={`-mt-1 ${active && sortDirection === 'desc' ? 'text-sage-900' : 'opacity-50'}`} />
      </span>
    );
  };

  // --- CRUD Handlers ---
  const handleAdd = () => {
    if (!permissions.canCreate) return;
    if (activeTab === 'plates') {
      setEditingPlate(null);
      setIsPlateModalOpen(true);
    } else if (activeTab === 'ticket-owners') {
      setEditingOwner(null);
      setIsOwnerModalOpen(true);
    } else {
      setEditingDest(null);
      setIsDestModalOpen(true);
    }
  };

  const handleEdit = (row: UnifiedRow) => {
    if (!permissions.canEdit) return;
    if (activeTab === 'plates') {
      setEditingPlate(row.raw as Plate);
      setIsPlateModalOpen(true);
    } else if (activeTab === 'ticket-owners') {
      setEditingOwner(row.raw as TicketOwner);
      setIsOwnerModalOpen(true);
    } else {
      setEditingDest(row.raw as Destination);
      setIsDestModalOpen(true);
    }
  };

  const handleDeleteClick = (id: string) => {
    if (!permissions.canDelete) return;
    setItemToDelete({ id, tab: activeTab });
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);
    try {
      if (itemToDelete.tab === 'plates') {
        await services.plates.delete(itemToDelete.id);
      } else if (itemToDelete.tab === 'ticket-owners') {
        await services.ticketOwners.delete(itemToDelete.id);
      } else {
        await services.destinations.delete(itemToDelete.id);
      }
      setIsDeleteModalOpen(false);
      setItemToDelete(null);
    } catch {
      alert('Failed to delete record');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSavePlate = async (data: Omit<Plate, 'id'>) => {
    if (editingPlate) await services.plates.update(editingPlate.id, data);
    else await services.plates.add(data);
  };

  const handleSaveOwner = async (data: Omit<TicketOwner, 'id'>) => {
    if (editingOwner) await services.ticketOwners.update(editingOwner.id, data);
    else await services.ticketOwners.add(data);
  };

  const handleSaveDest = async (data: Omit<Destination, 'id'>) => {
    if (editingDest) await services.destinations.update(editingDest.id, data);
    else await services.destinations.add(data);
  };

  const tabMeta = {
    plates: {
      singular: 'Plate',
      plural: 'Plates',
      icon: Hash,
      addLabel: 'Add Plate',
      searchPlaceholder: 'Search plate numbers...'
    },
    'ticket-owners': {
      singular: 'Ticket Owner',
      plural: 'Ticket Owners',
      icon: Ticket,
      addLabel: 'Add Ticket Owner',
      searchPlaceholder: 'Search ticket owners...'
    },
    destinations: {
      singular: 'Destination',
      plural: 'Destinations',
      icon: Navigation,
      addLabel: 'Add Destination',
      searchPlaceholder: 'Search destinations...'
    }
  }[activeTab];

  const TabIcon = tabMeta.icon;

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      {/* Header & Segmented Tab Bar */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Logistics</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Fleet plates, ticket owners, and delivery destinations in one workspace.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          {/* Segmented Module Switcher */}
          <div className="inline-flex items-center bg-sage-100/90 p-1 rounded-xl border border-sage-200/80">
            <button
              type="button"
              onClick={() => switchTab('plates')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                activeTab === 'plates'
                  ? 'bg-white text-sage-900 shadow-xs'
                  : 'text-sage-600 hover:text-sage-900'
              }`}
            >
              <Hash size={13} />
              Plates
              <span className="px-1.5 py-0.2 rounded-md bg-sage-100 text-sage-700 text-[10px] tabular-nums">
                {plates.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('ticket-owners')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                activeTab === 'ticket-owners'
                  ? 'bg-white text-sage-900 shadow-xs'
                  : 'text-sage-600 hover:text-sage-900'
              }`}
            >
              <Ticket size={13} />
              Ticket Owners
              <span className="px-1.5 py-0.2 rounded-md bg-sage-100 text-sage-700 text-[10px] tabular-nums">
                {ticketOwners.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => switchTab('destinations')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                activeTab === 'destinations'
                  ? 'bg-white text-sage-900 shadow-xs'
                  : 'text-sage-600 hover:text-sage-900'
              }`}
            >
              <Navigation size={13} />
              Destinations
              <span className="px-1.5 py-0.2 rounded-md bg-sage-100 text-sage-700 text-[10px] tabular-nums">
                {destinations.length}
              </span>
            </button>
          </div>

          {/* Cards / Table Switcher */}
          <div className="inline-flex items-center bg-sage-100/80 p-1 rounded-xl border border-sage-200/70">
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                viewMode === 'cards'
                  ? 'bg-white text-sage-900 shadow-xs'
                  : 'text-sage-600 hover:text-sage-900'
              }`}
            >
              <LayoutGrid size={14} /> Cards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                viewMode === 'table'
                  ? 'bg-white text-sage-900 shadow-xs'
                  : 'text-sage-600 hover:text-sage-900'
              }`}
            >
              <TableIcon size={14} /> Table
            </button>
          </div>

          {permissions.canCreate && (
            <button
              onClick={handleAdd}
              className="bg-sage-800 hover:bg-sage-900 text-sage-50 px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
            >
              <Plus size={15} /> {tabMeta.addLabel}
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label={`Total ${tabMeta.plural}`}
          value={unifiedRows.length}
          icon={TabIcon}
          iconBgClass="bg-sage-200/70 text-sage-800"
          subValue={<span>Registered in directory</span>}
        />
        <SummaryCard
          label={`Active ${tabMeta.plural}`}
          value={tabSummary.activeCount}
          icon={CheckCircle2}
          iconBgClass="bg-emerald-100/70 text-emerald-800"
          subValue={<span>{tabSummary.idleCount} idle</span>}
        />
        <SummaryCard
          label={activeTab === 'destinations' ? 'Top Destination' : 'Logged Trips'}
          value={activeTab === 'destinations' ? (tabSummary.topItem?.trips ? tabSummary.topItem.name : '—') : tabSummary.totalTrips}
          icon={activeTab === 'destinations' ? Award : Truck}
          iconBgClass="bg-slate-200/70 text-slate-700"
          subValue={
            activeTab === 'destinations'
              ? <span>{tabSummary.topItem?.trips || 0} deliveries</span>
              : <span>Across {tabMeta.plural.toLowerCase()}</span>
          }
        />
        <SummaryCard
          label="Total Tonnage"
          value={`${tabSummary.totalTons.toFixed(1)} t`}
          icon={Weight}
          iconBgClass="bg-amber-100/70 text-amber-800"
          subValue={<span>Hauled volume</span>}
        />
      </div>

      {/* Interactive Top Activity Breakdown Strip */}
      {tabSummary.topActive.length > 0 && (
        <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2 text-xs font-bold text-sage-800 uppercase tracking-wider">
              <BarChart3 size={14} className="text-emerald-700" />
              Top Active {tabMeta.plural}
              <span className="font-normal normal-case text-sage-500">
                (click to filter)
              </span>
            </div>
            {selectedHighlightId && (
              <button
                type="button"
                onClick={() => { setSelectedHighlightId(null); setCurrentPage(1); }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200"
              >
                <X size={12} /> Clear selection
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {tabSummary.topActive.map(item => {
              const pct = Math.max(12, Math.round((item.trips / tabSummary.maxTrips) * 100));
              const isSelected = selectedHighlightId === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedHighlightId(isSelected ? null : item.id);
                    setCurrentPage(1);
                  }}
                  className={`text-left p-3 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-emerald-50 border-emerald-400 shadow-xs ring-1 ring-emerald-400/40'
                      : 'bg-white/80 border-sage-200/80 hover:border-sage-400 hover:bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-bold text-sage-900 truncate flex items-center gap-1.5">
                      {item.color && (
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: item.color }}
                        />
                      )}
                      <span className={activeTab === 'plates' ? 'font-mono' : ''}>{item.name}</span>
                    </span>
                    <span className="text-[11px] font-mono font-bold text-emerald-700 shrink-0">
                      {item.trips}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-sage-200/70 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: item.color || '#059669'
                      }}
                    />
                  </div>
                  <div className="text-[10px] text-sage-500 mt-1 tabular-nums">
                    {item.tons.toFixed(1)} tons
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filter Pills + Search Bar */}
      <div className="bg-[#EEF2EB] px-4 py-3 rounded-2xl border border-sage-300/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: 'all', label: 'All', count: unifiedRows.length },
              { key: 'active', label: 'Active', count: tabSummary.activeCount },
              { key: 'idle', label: 'Idle', count: tabSummary.idleCount }
            ] as const
          ).map(pill => (
            <button
              key={pill.key}
              type="button"
              onClick={() => { setStatusFilter(pill.key); setCurrentPage(1); }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                statusFilter === pill.key
                  ? 'bg-sage-800 text-white shadow-xs'
                  : 'bg-[#F4F7F1] text-sage-700 border border-sage-300/70 hover:bg-white'
              }`}
            >
              {pill.label}
              <span
                className={`px-1.5 py-0.2 rounded-md text-[10px] tabular-nums ${
                  statusFilter === pill.key ? 'bg-white/20 text-white' : 'bg-sage-200/70 text-sage-700'
                }`}
              >
                {pill.count}
              </span>
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder={tabMeta.searchPlaceholder}
            className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F4F7F1] border border-sage-300/70 rounded-xl text-sage-900 placeholder-sage-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-600/20 focus:border-sage-500 transition-all"
          />
        </div>
      </div>

      {/* Content Area */}
      {isLoading ? (
        <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 flex flex-col items-center justify-center h-64 text-sage-500">
          <Loader2 size={32} className="animate-spin mb-2" />
          <p className="text-sm">Loading {tabMeta.plural.toLowerCase()}...</p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="space-y-4">
          {currentItems.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {currentItems.map(item => (
                <div
                  key={item.id}
                  className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 hover:bg-[#EAF0E6] hover:border-sage-400 p-5 shadow-xs transition-all flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={
                          item.color
                            ? { backgroundColor: `${item.color}20`, color: item.color }
                            : undefined
                        }
                      >
                        <div className={!item.color ? 'w-10 h-10 rounded-xl bg-sage-200/90 text-sage-800 flex items-center justify-center' : ''}>
                          <TabIcon size={17} />
                        </div>
                      </div>
                      <div className="min-w-0">
                        <h3
                          className={`font-bold text-sage-900 text-base truncate ${
                            activeTab === 'plates' ? 'font-mono tracking-wide' : ''
                          }`}
                        >
                          {item.name}
                        </h3>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                              item.trips > 0
                                ? 'bg-emerald-100/70 text-emerald-800 border-emerald-300/60'
                                : 'bg-stone-200/70 text-stone-600 border-stone-300/60'
                            }`}
                          >
                            {item.trips > 0 ? 'Active' : 'Idle'}
                          </span>
                          {item.color && (
                            <span
                              className="w-3 h-3 rounded-full border border-black/10"
                              style={{ backgroundColor: item.color }}
                              title={item.color}
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-3 py-2">
                      <div className="text-[10px] text-sage-600 font-semibold flex items-center gap-1">
                        <Truck size={11} /> Trips
                      </div>
                      <div className="font-mono font-bold text-sage-900 tabular-nums mt-0.5">
                        {item.trips}
                      </div>
                    </div>
                    <div className="rounded-xl bg-sage-200/45 border border-sage-300/60 px-3 py-2">
                      <div className="text-[10px] text-emerald-800 font-semibold flex items-center gap-1">
                        <Weight size={11} /> Tons
                      </div>
                      <div className="font-mono font-bold text-emerald-900 tabular-nums mt-0.5">
                        {item.tons.toFixed(1)} t
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-sage-300/50">
                    <span className="text-[11px] font-mono text-sage-500 truncate max-w-[140px]">
                      ID: {item.id}
                    </span>
                    {permissions.canEdit && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleEdit(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sage-200/60 hover:bg-sage-800 hover:text-sage-50 text-sage-800 text-xs font-semibold transition-colors"
                          title={`Edit ${tabMeta.singular}`}
                        >
                          <Edit2 size={13} /> Edit
                        </button>
                        {permissions.canDelete && (
                          <button
                            onClick={() => handleDeleteClick(item.id)}
                            className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-xl transition-colors"
                            title={`Delete ${tabMeta.singular}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-[#EEF2EB] rounded-2xl border border-sage-300/70 px-6 py-12 text-center text-sm text-sage-500">
              No {tabMeta.plural.toLowerCase()} found. Add one to get started.
            </div>
          )}

          <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
            <PaginationControls
              totalItems={filteredRows.length}
              totalPages={filteredRows.length > 0 ? totalPages : 0}
              indexOfFirstItem={indexOfFirstItem}
              indexOfLastItem={indexOfLastItem}
              currentPage={safePage}
              setCurrentPage={setCurrentPage}
              entriesPerPage={entriesPerPage}
              setEntriesPerPage={setEntriesPerPage}
            />
          </div>
        </div>
      ) : (
        <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[600px]">
              <thead>
                <tr className="bg-[#E6ECE1] border-b border-sage-300/60 text-[11px] font-semibold text-sage-600 uppercase tracking-wider">
                  <th
                    onClick={() => handleSort('name')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
                  >
                    <div className="inline-flex items-center">
                      {tabMeta.singular} {renderSortIcon('name')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('trips')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Trips {renderSortIcon('trips')}
                    </div>
                  </th>
                  <th
                    onClick={() => handleSort('tons')}
                    className="px-6 py-3.5 cursor-pointer hover:text-sage-900 group select-none"
                  >
                    <div className="inline-flex items-center">
                      Tonnage {renderSortIcon('tons')}
                    </div>
                  </th>
                  <th className="px-6 py-3.5">ID</th>
                  {permissions.canEdit && <th className="px-6 py-3.5 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-sage-300/50">
                {currentItems.length > 0 ? (
                  currentItems.map(item => (
                    <tr key={item.id} className="hover:bg-[#EAEFE5] transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                            style={
                              item.color
                                ? { backgroundColor: `${item.color}20`, color: item.color }
                                : undefined
                            }
                          >
                            <div className={!item.color ? 'w-9 h-9 rounded-xl bg-sage-200/90 text-sage-800 flex items-center justify-center' : ''}>
                              <TabIcon size={16} />
                            </div>
                          </div>
                          <span
                            className={`font-semibold text-sm text-sage-900 ${
                              activeTab === 'plates' ? 'font-mono tracking-wide' : ''
                            }`}
                          >
                            {item.name}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sage-200/60 text-sage-800 text-xs font-medium tabular-nums">
                          <Truck size={13} className="text-sage-600" />
                          {item.trips} {item.trips === 1 ? 'trip' : 'trips'}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-xs font-mono font-semibold text-emerald-800 tabular-nums">
                        {item.tons.toFixed(1)} t
                      </td>
                      <td className="px-6 py-4 text-sage-500 text-xs font-mono">{item.id}</td>
                      {permissions.canEdit && (
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => handleEdit(item)}
                              className="p-1.5 text-sage-600 hover:text-sage-900 hover:bg-sage-200/70 rounded-lg transition-colors"
                              title={`Edit ${tabMeta.singular}`}
                            >
                              <Edit2 size={15} />
                            </button>
                            {permissions.canDelete && (
                              <button
                                onClick={() => handleDeleteClick(item.id)}
                                className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-100/70 rounded-lg transition-colors"
                                title={`Delete ${tabMeta.singular}`}
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan={permissions.canEdit ? 5 : 4}
                      className="px-6 py-12 text-center text-sm text-sage-500"
                    >
                      No {tabMeta.plural.toLowerCase()} found. Add one to get started.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <PaginationControls
            totalItems={filteredRows.length}
            totalPages={filteredRows.length > 0 ? totalPages : 0}
            indexOfFirstItem={indexOfFirstItem}
            indexOfLastItem={indexOfLastItem}
            currentPage={safePage}
            setCurrentPage={setCurrentPage}
            entriesPerPage={entriesPerPage}
            setEntriesPerPage={setEntriesPerPage}
          />
        </div>
      )}

      {/* Modals */}
      <PlateModal
        isOpen={isPlateModalOpen}
        onClose={() => setIsPlateModalOpen(false)}
        onSave={handleSavePlate}
        initialData={editingPlate}
      />

      <TicketOwnerModal
        isOpen={isOwnerModalOpen}
        onClose={() => setIsOwnerModalOpen(false)}
        onSave={handleSaveOwner}
        initialData={editingOwner}
      />

      <DestinationModal
        isOpen={isDestModalOpen}
        onClose={() => setIsDestModalOpen(false)}
        onSave={handleSaveDest}
        initialData={editingDest}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={handleConfirmDelete}
        title={`Delete ${tabMeta.singular}`}
        message={`Are you sure you want to delete this ${tabMeta.singular.toLowerCase()}? This action cannot be undone.`}
        isLoading={isDeleting}
      />
    </div>
  );
};

export default Logistics;
