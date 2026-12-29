import React, { useState, useMemo } from 'react';
import {
  Activity, Search, Plus, Edit3, Trash2, RefreshCw, Shield,
  ChevronDown, Download, RotateCcw, Clock, User, Layers, FileText
} from 'lucide-react';
import { useFarmData } from '../context/FarmContext';
import { AuditAction, AuditLog } from '../types';
import { SummaryCard, PaginationControls } from '../components/summaries/SummaryComponents';

type ActionFilter = 'all' | 'create' | 'update' | 'delete' | 'system';
type DateRangeFilter = 'all' | 'today' | '7d' | '30d';

const SYSTEM_ACTIONS: AuditAction[] = ['restore', 'reset', 'migrate', 'access', 'auth'];

function formatRelativeTime(iso: string): string {
  const time = new Date(iso).getTime();
  if (Number.isNaN(time)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - time) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

function formatAuditValue(val: any): string {
  if (val === null || val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (typeof val === 'number') return val.toLocaleString();
  if (typeof val === 'string') return val;
  if (Array.isArray(val)) return `${val.length} items`;
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

const ACTION_META: Record<AuditAction, {
  label: string;
  badgeClass: string;
  iconBg: string;
  icon: React.ComponentType<any>;
}> = {
  create: {
    label: 'Created',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
    icon: Plus,
  },
  update: {
    label: 'Updated',
    badgeClass: 'bg-blue-50 text-blue-700 border-blue-200/80',
    iconBg: 'bg-blue-50 text-blue-600 border-blue-200/70',
    icon: Edit3,
  },
  delete: {
    label: 'Deleted',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
    iconBg: 'bg-rose-50 text-rose-600 border-rose-200/70',
    icon: Trash2,
  },
  restore: {
    label: 'Restored',
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200/80',
    iconBg: 'bg-amber-50 text-amber-600 border-amber-200/70',
    icon: RefreshCw,
  },
  reset: {
    label: 'Reset',
    badgeClass: 'bg-rose-50 text-rose-700 border-rose-200/80',
    iconBg: 'bg-rose-50 text-rose-600 border-rose-200/70',
    icon: Trash2,
  },
  migrate: {
    label: 'Migrated',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-200/70',
    icon: RefreshCw,
  },
  access: {
    label: 'Access',
    badgeClass: 'bg-purple-50 text-purple-700 border-purple-200/80',
    iconBg: 'bg-purple-50 text-purple-600 border-purple-200/70',
    icon: Shield,
  },
  auth: {
    label: 'Auth',
    badgeClass: 'bg-sage-100 text-sage-700 border-sage-200',
    iconBg: 'bg-sage-100 text-sage-600 border-sage-200',
    icon: User,
  },
};

const Audit: React.FC = () => {
  const { auditLogs, farms, activeFarmId } = useFarmData();

  const [searchQuery, setSearchQuery] = useState('');
  const [actionFilter, setActionFilter] = useState<ActionFilter>('all');
  const [entityFilter, setEntityFilter] = useState<string>('all');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [entriesPerPage, setEntriesPerPage] = useState(25);

  const activeFarmName = farms.find(f => f.id === activeFarmId)?.name || 'ROOT';

  const moduleOptions = useMemo(() => {
    const set = new Set<string>();
    auditLogs.forEach(log => {
      if (log.entity) set.add(log.entity);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [auditLogs]);

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return auditLogs.filter((log) => {
      if (actionFilter === 'system') {
        if (!SYSTEM_ACTIONS.includes(log.action)) return false;
      } else if (actionFilter !== 'all' && log.action !== actionFilter) {
        return false;
      }

      if (entityFilter !== 'all' && log.entity !== entityFilter) {
        return false;
      }

      if (dateRange !== 'all') {
        const logTime = new Date(log.timestamp).getTime();
        if (Number.isNaN(logTime)) return false;
        if (dateRange === 'today' && logTime < startOfToday.getTime()) return false;
        if (dateRange === '7d' && logTime < now - 7 * 86400000) return false;
        if (dateRange === '30d' && logTime < now - 30 * 86400000) return false;
      }

      if (!q) return true;
      const changesText = log.changes ? JSON.stringify(log.changes).toLowerCase() : '';
      return (
        log.summary.toLowerCase().includes(q) ||
        log.entity.toLowerCase().includes(q) ||
        log.userEmail.toLowerCase().includes(q) ||
        (log.recordId && log.recordId.toLowerCase().includes(q)) ||
        changesText.includes(q)
      );
    });
  }, [auditLogs, searchQuery, actionFilter, entityFilter, dateRange]);

  const counts = useMemo(() => {
    let created = 0;
    let updated = 0;
    let deletedOrCritical = 0;
    filteredLogs.forEach((log) => {
      if (log.action === 'create') created++;
      else if (log.action === 'update') updated++;
      else if (log.action === 'delete' || log.action === 'reset') deletedOrCritical++;
    });
    return { total: filteredLogs.length, created, updated, deletedOrCritical };
  }, [filteredLogs]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / entriesPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * entriesPerPage;
  const indexOfFirstItem = indexOfLastItem - entriesPerPage;
  const currentLogs = filteredLogs.slice(indexOfFirstItem, indexOfLastItem);

  const hasActiveFilters =
    searchQuery.trim() !== '' || actionFilter !== 'all' || entityFilter !== 'all' || dateRange !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setActionFilter('all');
    setEntityFilter('all');
    setDateRange('all');
    setCurrentPage(1);
  };

  const handleExportCsv = () => {
    const headers = ['Timestamp', 'Action', 'Module', 'Summary', 'User', 'Record ID'];
    const escapeCsv = (val: string) => `"${String(val || '').replace(/"/g, '""')}"`;
    const rows = filteredLogs.map((log) => [
      escapeCsv(log.timestamp),
      escapeCsv(log.action),
      escapeCsv(log.entity),
      escapeCsv(log.summary),
      escapeCsv(log.userEmail),
      escapeCsv(log.recordId || ''),
    ].join(','));

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `JFarm_Audit_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Audit Trail</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Real-time activity log of every change in <span className="font-semibold text-sage-700">{activeFarmName}</span>.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filteredLogs.length === 0}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-sage-200/80 text-sage-700 hover:bg-sage-50 text-xs font-semibold transition-colors shadow-sm disabled:opacity-50 self-start sm:self-auto"
        >
          <Download size={14} /> Export CSV
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          title="Logged Events"
          value={counts.total.toLocaleString()}
          icon={Activity}
          color="sage"
          subtext="Showing latest 500 max"
        />
        <SummaryCard
          title="Created"
          value={counts.created.toLocaleString()}
          icon={Plus}
          color="emerald"
          subtext="New records added"
        />
        <SummaryCard
          title="Updated"
          value={counts.updated.toLocaleString()}
          icon={Edit3}
          color="blue"
          subtext="Edits & adjustments"
        />
        <SummaryCard
          title="Deleted / Reset"
          value={counts.deletedOrCritical.toLocaleString()}
          icon={Trash2}
          color="rose"
          subtext="Removals & clears"
        />
      </div>

      {/* Filter Bar */}
      <div className="bg-white rounded-2xl border border-sage-200/70 p-4 shadow-sm space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          {/* Action Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5 bg-sage-50 p-1 rounded-xl border border-sage-200/70 self-start">
            {[
              { id: 'all' as const, label: 'All' },
              { id: 'create' as const, label: 'Created' },
              { id: 'update' as const, label: 'Updated' },
              { id: 'delete' as const, label: 'Deleted' },
              { id: 'system' as const, label: 'System & Access' },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => { setActionFilter(pill.id); setCurrentPage(1); }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  actionFilter === pill.id
                    ? 'bg-white text-sage-900 shadow-sm'
                    : 'text-sage-500 hover:text-sage-800'
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {/* Search + Module + Date */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-initial sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
                placeholder="Search changes, user, module..."
                className="w-full pl-8 pr-3 py-2 text-xs bg-sage-50/50 border border-sage-200/80 rounded-xl text-sage-800 placeholder-sage-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
              />
            </div>

            <select
              value={entityFilter}
              onChange={(e) => { setEntityFilter(e.target.value); setCurrentPage(1); }}
              className="px-3 py-2 text-xs bg-sage-50/50 border border-sage-200/80 rounded-xl text-sage-700 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
            >
              <option value="all">All Modules</option>
              {moduleOptions.map((mod) => (
                <option key={mod} value={mod}>{mod}</option>
              ))}
            </select>

            <select
              value={dateRange}
              onChange={(e) => { setDateRange(e.target.value as DateRangeFilter); setCurrentPage(1); }}
              className="px-3 py-2 text-xs bg-sage-50/50 border border-sage-200/80 rounded-xl text-sage-700 font-medium focus:bg-white focus:outline-none focus:ring-2 focus:ring-sage-500/15 focus:border-sage-400 transition-all"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="7d">Last 7 Days</option>
              <option value="30d">Last 30 Days</option>
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold text-sage-500 hover:text-sage-800 hover:bg-sage-100 transition-colors"
                title="Reset filters"
              >
                <RotateCcw size={13} /> Reset
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Activity List */}
      <div className="bg-white rounded-2xl border border-sage-200/70 shadow-sm overflow-hidden">
        {currentLogs.length > 0 ? (
          <div className="divide-y divide-sage-100">
            {currentLogs.map((log: AuditLog) => {
              const meta = ACTION_META[log.action] || ACTION_META.update;
              const Icon = meta.icon;
              const changeEntries = log.changes ? Object.entries(log.changes) : [];
              const metadataEntries = log.metadata
                ? Object.entries(log.metadata).filter(([k]) => k !== 'id')
                : [];
              const hasDetails = changeEntries.length > 0 || metadataEntries.length > 0 || Boolean(log.recordId);

              return (
                <details key={log.id} className="group">
                  <summary className="list-none px-5 py-3.5 cursor-pointer hover:bg-sage-50/50 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.iconBg}`}>
                        <Icon size={16} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-sage-900 break-words">
                            {log.summary}
                          </span>
                          <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-sage-100 text-sage-700 inline-flex items-center gap-1">
                            <Layers size={10} /> {log.entity}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-sage-500 mt-1">
                          <span className="inline-flex items-center gap-1">
                            <User size={11} className="text-sage-400" />
                            <span className="font-medium text-sage-700">{log.userEmail}</span>
                          </span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock size={11} className="text-sage-400" />
                            {formatDateTime(log.timestamp)}
                          </span>
                          {changeEntries.length > 0 && (
                            <span className="text-[11px] text-blue-600 font-medium">
                              {changeEntries.length} {changeEntries.length === 1 ? 'field' : 'fields'} changed
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-2.5 shrink-0 pl-12 sm:pl-0">
                      <span className="text-[11px] font-medium text-sage-400 tabular-nums">
                        {formatRelativeTime(log.timestamp)}
                      </span>
                      {hasDetails && (
                        <span className="p-1 rounded-lg text-sage-400 group-open:rotate-180 transition-transform">
                          <ChevronDown size={15} />
                        </span>
                      )}
                    </div>
                  </summary>

                  {hasDetails && (
                    <div className="px-5 pb-4 pt-2 bg-sage-50/40 border-t border-sage-100/80 space-y-3">
                      {log.recordId && (
                        <div className="text-[11px] text-sage-500">
                          Record ID: <code className="font-mono bg-white px-1.5 py-0.5 rounded border border-sage-200/70 text-sage-700">{log.recordId}</code>
                        </div>
                      )}

                      {changeEntries.length > 0 && (
                        <div className="overflow-x-auto rounded-xl border border-sage-200/70 bg-white">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-sage-50/60 border-b border-sage-100 text-[10px] font-semibold uppercase tracking-wider text-sage-500">
                                <th className="px-3 py-2">Field</th>
                                <th className="px-3 py-2">Before</th>
                                <th className="px-3 py-2">After</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-sage-100">
                              {changeEntries.map(([field, diff]) => (
                                <tr key={field}>
                                  <td className="px-3 py-2 font-mono font-semibold text-sage-800 whitespace-nowrap">{field}</td>
                                  <td className="px-3 py-2 text-rose-600 break-all max-w-xs">{formatAuditValue(diff?.from)}</td>
                                  <td className="px-3 py-2 text-emerald-700 font-medium break-all max-w-xs">{formatAuditValue(diff?.to)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {changeEntries.length === 0 && metadataEntries.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                          {metadataEntries.slice(0, 15).map(([key, val]) => (
                            <div key={key} className="bg-white rounded-xl px-3 py-2 border border-sage-200/60 text-xs">
                              <span className="text-[10px] font-mono uppercase text-sage-400 block">{key}</span>
                              <span className="font-medium text-sage-800 break-words">{formatAuditValue(val)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </details>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-14 px-4 text-sage-400">
            <FileText size={32} className="mx-auto mb-2 opacity-40" />
            <p className="text-sm font-medium text-sage-600">
              {auditLogs.length === 0
                ? 'No movements recorded yet.'
                : 'No audit events match your filters.'}
            </p>
            <p className="text-xs text-sage-400 mt-1">
              {auditLogs.length === 0
                ? 'Every add, edit, delete, loan, budget, and system action from now on will appear here automatically.'
                : 'Try adjusting your search or date range filter.'}
            </p>
          </div>
        )}

        <PaginationControls
          totalItems={filteredLogs.length}
          totalPages={filteredLogs.length > 0 ? totalPages : 0}
          indexOfFirstItem={indexOfFirstItem}
          indexOfLastItem={indexOfLastItem}
          currentPage={safePage}
          setCurrentPage={setCurrentPage}
          entriesPerPage={entriesPerPage}
          setEntriesPerPage={setEntriesPerPage}
        />
      </div>
    </div>
  );
};

export default Audit;
