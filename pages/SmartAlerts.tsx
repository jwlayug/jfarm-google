import React, { useState, useEffect, useMemo } from 'react';
import {
  Bell, BellRing, Landmark, Wallet2, Package, MessageSquareWarning,
  Plus, Edit2, Trash2, CheckCircle2, RotateCcw, Search, Calendar,
  SlidersHorizontal, ChevronRight, AlertTriangle
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CustomReminder, SmartAlertSettings } from '../types';
import { useFarmData } from '../context/FarmContext';
import {
  DEFAULT_SMART_ALERT_SETTINGS,
  getSmartAlertSettings,
  saveSmartAlertSettings,
} from '../utils/smartAlertsConfig';
import CustomReminderModal from '../components/modals/CustomReminderModal';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import { SummaryCard } from '../components/summaries/SummaryComponents';

type ReminderFilter = 'active' | 'completed' | 'all';

const SmartAlerts: React.FC = () => {
  const navigate = useNavigate();
  const {
    activeFarmId,
    loans,
    budgets,
    budgetUsages,
    storeItems,
    travels,
    customReminders,
    services,
    permissions,
  } = useFarmData();

  const [settings, setSettings] = useState<SmartAlertSettings>(() =>
    getSmartAlertSettings(activeFarmId)
  );
  const [savedNotice, setSavedNotice] = useState(false);

  const [reminderFilter, setReminderFilter] = useState<ReminderFilter>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingReminder, setEditingReminder] = useState<CustomReminder | null>(null);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    setSettings(getSmartAlertSettings(activeFarmId));
  }, [activeFarmId]);

  const updateSettings = (patch: Partial<SmartAlertSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveSmartAlertSettings(activeFarmId, next);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const handleResetDefaults = () => {
    setSettings(DEFAULT_SMART_ALERT_SETTINGS);
    saveSmartAlertSettings(activeFarmId, DEFAULT_SMART_ALERT_SETTINGS);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  // --- Live Triggered Alerts Preview ---
  const liveAlerts = useMemo(() => {
    const list: {
      id: string;
      category: string;
      severity: 'critical' | 'warning' | 'info';
      title: string;
      subtitle: string;
      route: string;
    }[] = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (settings.loansEnabled) {
      loans
        .filter((l) => !l.paid && !l.isArchived && l.dueDate)
        .forEach((loan) => {
          const due = new Date(loan.dueDate);
          due.setHours(0, 0, 0, 0);
          if (isNaN(due.getTime())) return;
          const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays <= settings.loanDaysBefore) {
            list.push({
              id: `loan-${loan.id}`,
              category: 'Loan',
              severity: diffDays < 0 ? 'critical' : 'warning',
              title: loan.description || 'Active Loan',
              subtitle:
                diffDays < 0
                  ? `Overdue by ${Math.abs(diffDays)}d · ₱${(loan.remainingBalance || 0).toLocaleString()} left`
                  : diffDays === 0
                    ? `Due today · ₱${(loan.remainingBalance || 0).toLocaleString()} left`
                    : `Due in ${diffDays}d (${loan.dueDate})`,
              route: '/loans',
            });
          }
        });
    }

    if (settings.budgetsEnabled) {
      const usageByBudget: Record<string, number> = {};
      budgetUsages.forEach((u) => {
        usageByBudget[u.budgetId] = (usageByBudget[u.budgetId] || 0) + (u.amount || 0);
      });
      budgets
        .filter((b) => !b.isClosed && (b.amount || 0) > 0)
        .forEach((b) => {
          const used = usageByBudget[b.id] || 0;
          const pct = Math.round((used / b.amount) * 100);
          if (pct >= settings.budgetThresholdPercent) {
            list.push({
              id: `budget-${b.id}`,
              category: 'Budget',
              severity: pct >= 100 ? 'critical' : 'warning',
              title: b.name || 'Budget',
              subtitle: `${pct}% used (₱${used.toLocaleString()} / ₱${b.amount.toLocaleString()})`,
              route: '/budgeting',
            });
          }
        });
    }

    if (settings.storeEnabled) {
      storeItems
        .filter((item) => typeof item.stock === 'number' && item.stock <= settings.storeLowStockThreshold)
        .forEach((item) => {
          const stock = item.stock ?? 0;
          const unit = item.unitName || 'unit';
          list.push({
            id: `stock-${item.id}`,
            category: 'Stock',
            severity: stock <= 0 ? 'critical' : 'warning',
            title: item.name,
            subtitle: stock <= 0 ? 'Out of stock' : `Low stock: ${stock} ${unit}(s) left`,
            route: '/store',
          });
        });
    }

    if (settings.travelRemindersEnabled) {
      [...travels]
        .filter((t) => typeof t.reminder === 'string' && t.reminder.trim().length > 0)
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 5)
        .forEach((t) => {
          list.push({
            id: `travel-${t.id}`,
            category: 'Travel',
            severity: 'info',
            title: `${t.name || t.date || 'Travel'} Reminder`,
            subtitle: t.reminder!.trim(),
            route: '/summaries',
          });
        });
    }

    if (settings.customRemindersEnabled) {
      customReminders
        .filter((r) => !r.completed && r.dueDate)
        .forEach((r) => {
          const due = new Date(r.dueDate);
          due.setHours(0, 0, 0, 0);
          if (isNaN(due.getTime())) return;
          const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays <= (r.daysBefore ?? 0)) {
            list.push({
              id: `custom-${r.id}`,
              category: 'Custom',
              severity: diffDays < 0 || r.priority === 'high' ? 'critical' : 'warning',
              title: r.title,
              subtitle:
                diffDays < 0
                  ? `Overdue by ${Math.abs(diffDays)}d${r.message ? ` · ${r.message}` : ''}`
                  : diffDays === 0
                    ? `Due today${r.message ? ` · ${r.message}` : ''}`
                    : `In ${diffDays}d (${r.dueDate})${r.message ? ` · ${r.message}` : ''}`,
              route: '/smart-alerts',
            });
          }
        });
    }

    const order = { critical: 0, warning: 1, info: 2 };
    return list.sort((a, b) => order[a.severity] - order[b.severity]);
  }, [settings, loans, budgets, budgetUsages, storeItems, travels, customReminders]);

  const enabledRulesCount = [
    settings.loansEnabled,
    settings.budgetsEnabled,
    settings.storeEnabled,
    settings.travelRemindersEnabled,
    settings.customRemindersEnabled,
  ].filter(Boolean).length;

  const urgentCount = liveAlerts.filter((a) => a.severity === 'critical').length;
  const activeRemindersCount = customReminders.filter((r) => !r.completed).length;

  const filteredReminders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...customReminders]
      .filter((r) => {
        if (reminderFilter === 'active' && r.completed) return false;
        if (reminderFilter === 'completed' && !r.completed) return false;
        if (q && !r.title.toLowerCase().includes(q) && !(r.message || '').toLowerCase().includes(q)) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));
  }, [customReminders, reminderFilter, searchQuery]);

  const handleSaveReminder = async (data: Omit<CustomReminder, 'id'>) => {
    if (editingReminder) {
      await services.customReminders.update(editingReminder.id, data);
    } else {
      await services.customReminders.add(data);
    }
  };

  const handleToggleComplete = async (reminder: CustomReminder) => {
    if (!permissions.canEdit) return;
    await services.customReminders.update(reminder.id, { completed: !reminder.completed });
  };

  const handleConfirmDelete = async () => {
    if (!deleteId) return;
    setIsDeleting(true);
    try {
      await services.customReminders.delete(deleteId);
      setIsDeleteOpen(false);
      setDeleteId(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const ToggleSwitch = ({
    checked,
    onChange,
    label,
  }: {
    checked: boolean;
    onChange: (val: boolean) => void;
    label: string;
  }) => (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ${
        checked ? 'bg-emerald-600' : 'bg-sage-300'
      }`}
    >
      <span
        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
          checked ? 'translate-x-5' : 'translate-x-0'
        }`}
      />
    </button>
  );

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Smart Alerts</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Configure when loan, budget, and stock alerts trigger, and manage custom reminders.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {savedNotice && (
            <span className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
              Settings saved
            </span>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 rounded-xl bg-white border border-sage-200 text-sage-700 hover:bg-sage-100 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={14} /> Reset Defaults
          </button>
          {permissions.canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingReminder(null);
                setIsModalOpen(true);
              }}
              className="bg-sage-800 hover:bg-sage-900 text-sage-50 px-4 py-2 rounded-xl inline-flex items-center gap-2 transition-colors shadow-sm text-xs font-semibold"
            >
              <Plus size={15} /> Add Reminder
            </button>
          )}
        </div>
      </div>

      {/* 4-Card KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <SummaryCard
          label="Active Alerts"
          value={liveAlerts.length}
          icon={Bell}
          iconBgClass="bg-amber-100/70 text-amber-800"
          subValue={<span>Shown in header bell</span>}
        />
        <SummaryCard
          label="Urgent / Overdue"
          value={urgentCount}
          icon={AlertTriangle}
          iconBgClass="bg-rose-100/70 text-rose-800"
          subValue={<span>Needs immediate attention</span>}
        />
        <SummaryCard
          label="Custom Reminders"
          value={activeRemindersCount}
          icon={BellRing}
          iconBgClass="bg-emerald-100/70 text-emerald-800"
          subValue={<span>{customReminders.length} total saved</span>}
        />
        <SummaryCard
          label="Enabled Rules"
          value={`${enabledRulesCount} / 5`}
          icon={SlidersHorizontal}
          iconBgClass="bg-sage-200/70 text-sage-800"
          subValue={<span>Active alert categories</span>}
        />
      </div>

      {/* Alert Rules & Thresholds */}
      <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-sage-200/80 pb-3">
          <SlidersHorizontal size={16} className="text-emerald-700" />
          <h2 className="text-sm font-bold text-sage-900 uppercase tracking-wider">
            Alert Rules & Thresholds
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Loans Rule */}
          <div className="bg-white rounded-xl border border-sage-200/80 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-700 flex items-center justify-center shrink-0">
                  <Landmark size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-sage-900">Loans Due & Overdue</h3>
                  <p className="text-xs text-sage-500">Alert before a loan reaches its due date</p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings.loansEnabled}
                onChange={(val) => updateSettings({ loansEnabled: val })}
                label="Toggle loan alerts"
              />
            </div>

            {settings.loansEnabled && (
              <div className="pt-2 border-t border-sage-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-sage-600">Notify</label>
                  <input
                    type="number"
                    min={0}
                    max={365}
                    value={settings.loanDaysBefore}
                    onChange={(e) =>
                      updateSettings({ loanDaysBefore: Math.max(0, parseInt(e.target.value, 10) || 0) })
                    }
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold border border-sage-200 rounded-lg bg-sage-50 text-sage-900"
                  />
                  <span className="text-xs text-sage-600">days before due date</span>
                </div>
                <div className="flex items-center gap-1">
                  {[3, 7, 14, 30].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updateSettings({ loanDaysBefore: d })}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        settings.loanDaysBefore === d
                          ? 'bg-sage-800 text-white'
                          : 'bg-sage-100 text-sage-700 hover:bg-sage-200'
                      }`}
                    >
                      {d === 7 ? '1 wk' : `${d}d`}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Budgeting Rule */}
          <div className="bg-white rounded-xl border border-sage-200/80 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                  <Wallet2 size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-sage-900">Budget Usage Warnings</h3>
                  <p className="text-xs text-sage-500">Alert when an active budget reaches usage %</p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings.budgetsEnabled}
                onChange={(val) => updateSettings({ budgetsEnabled: val })}
                label="Toggle budget alerts"
              />
            </div>

            {settings.budgetsEnabled && (
              <div className="pt-2 border-t border-sage-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-sage-600">Alert at</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={settings.budgetThresholdPercent}
                    onChange={(e) =>
                      updateSettings({
                        budgetThresholdPercent: Math.min(100, Math.max(1, parseInt(e.target.value, 10) || 1)),
                      })
                    }
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold border border-sage-200 rounded-lg bg-sage-50 text-sage-900"
                  />
                  <span className="text-xs text-sage-600">% used</span>
                </div>
                <div className="flex items-center gap-1">
                  {[75, 85, 90, 95].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => updateSettings({ budgetThresholdPercent: pct })}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        settings.budgetThresholdPercent === pct
                          ? 'bg-sage-800 text-white'
                          : 'bg-sage-100 text-sage-700 hover:bg-sage-200'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Store Stock Rule */}
          <div className="bg-white rounded-xl border border-sage-200/80 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <Package size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-sage-900">Store Low Stock</h3>
                  <p className="text-xs text-sage-500">Alert when inventory stock drops at or below</p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings.storeEnabled}
                onChange={(val) => updateSettings({ storeEnabled: val })}
                label="Toggle store stock alerts"
              />
            </div>

            {settings.storeEnabled && (
              <div className="pt-2 border-t border-sage-100 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-sage-600">At or below</label>
                  <input
                    type="number"
                    min={0}
                    max={999}
                    value={settings.storeLowStockThreshold}
                    onChange={(e) =>
                      updateSettings({
                        storeLowStockThreshold: Math.max(0, parseInt(e.target.value, 10) || 0),
                      })
                    }
                    className="w-20 px-2.5 py-1 text-xs font-mono font-bold border border-sage-200 rounded-lg bg-sage-50 text-sage-900"
                  />
                  <span className="text-xs text-sage-600">units</span>
                </div>
                <div className="flex items-center gap-1">
                  {[3, 5, 10, 20].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => updateSettings({ storeLowStockThreshold: qty })}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        settings.storeLowStockThreshold === qty
                          ? 'bg-sage-800 text-white'
                          : 'bg-sage-100 text-sage-700 hover:bg-sage-200'
                      }`}
                    >
                      {qty}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Travel & Custom Reminders Toggles */}
          <div className="bg-white rounded-xl border border-sage-200/80 p-4 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center shrink-0">
                  <MessageSquareWarning size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-sage-900">Travel Reminders</h3>
                  <p className="text-xs text-sage-500">Include reminder notes from recent travels</p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings.travelRemindersEnabled}
                onChange={(val) => updateSettings({ travelRemindersEnabled: val })}
                label="Toggle travel reminders"
              />
            </div>

            <div className="border-t border-sage-100 pt-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <BellRing size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-sage-900">Custom Reminders</h3>
                  <p className="text-xs text-sage-500">Show your scheduled custom reminders in the bell</p>
                </div>
              </div>
              <ToggleSwitch
                checked={settings.customRemindersEnabled}
                onChange={(val) => updateSettings({ customRemindersEnabled: val })}
                label="Toggle custom reminders"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Split: Custom Reminders + Live Alert Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Custom Reminders Manager */}
        <div className="lg:col-span-7 bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-sage-200/80 pb-3">
            <div className="flex items-center gap-2">
              <BellRing size={16} className="text-emerald-700" />
              <h2 className="text-sm font-bold text-sage-900 uppercase tracking-wider">
                Custom Reminders
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(['active', 'completed', 'all'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setReminderFilter(tab)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold capitalize transition-colors ${
                    reminderFilter === tab
                      ? 'bg-sage-800 text-white'
                      : 'bg-white text-sage-600 border border-sage-200 hover:bg-sage-100'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-sage-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search custom reminders..."
              className="w-full pl-8 pr-3 py-2 text-xs bg-white border border-sage-200 rounded-xl text-sage-900 placeholder-sage-400 focus:outline-none focus:ring-2 focus:ring-sage-500/20"
            />
          </div>

          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {filteredReminders.length > 0 ? (
              filteredReminders.map((rem) => (
                <div
                  key={rem.id}
                  className={`bg-white rounded-xl border p-4 transition-all flex items-start justify-between gap-3 ${
                    rem.completed
                      ? 'border-sage-200/70 opacity-70'
                      : rem.priority === 'high'
                        ? 'border-rose-200'
                        : 'border-sage-200'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    {permissions.canEdit && (
                      <button
                        type="button"
                        onClick={() => handleToggleComplete(rem)}
                        title={rem.completed ? 'Mark Active' : 'Mark Completed'}
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          rem.completed
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-sage-300 hover:border-emerald-600 text-transparent'
                        }`}
                      >
                        <CheckCircle2 size={13} />
                      </button>
                    )}

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`font-bold text-sm ${
                            rem.completed ? 'line-through text-sage-500' : 'text-sage-900'
                          }`}
                        >
                          {rem.title}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                            rem.priority === 'high'
                              ? 'bg-rose-100 text-rose-700'
                              : rem.priority === 'medium'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-sage-100 text-sage-700'
                          }`}
                        >
                          {rem.priority}
                        </span>
                      </div>
                      {rem.message && (
                        <p className="text-xs text-sage-600 mt-1">{rem.message}</p>
                      )}
                      <div className="flex items-center gap-3 text-[11px] text-sage-500 mt-1.5">
                        <span className="inline-flex items-center gap-1">
                          <Calendar size={11} /> {rem.dueDate}
                        </span>
                        <span>Alert {rem.daysBefore ?? 0}d before</span>
                      </div>
                    </div>
                  </div>

                  {permissions.canEdit && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingReminder(rem);
                          setIsModalOpen(true);
                        }}
                        className="p-1.5 text-sage-600 hover:text-sage-900 hover:bg-sage-100 rounded-lg transition-colors"
                        title="Edit Reminder"
                      >
                        <Edit2 size={14} />
                      </button>
                      {permissions.canDelete && (
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteId(rem.id);
                            setIsDeleteOpen(true);
                          }}
                          className="p-1.5 text-sage-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Delete Reminder"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="bg-white rounded-xl border border-dashed border-sage-200 py-10 text-center text-xs text-sage-500">
                No {reminderFilter === 'all' ? '' : reminderFilter} custom reminders found.
              </div>
            )}
          </div>
        </div>

        {/* Live Triggered Alerts Preview */}
        <div className="lg:col-span-5 bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-sage-200/80 pb-3">
            <div className="flex items-center gap-2">
              <Bell size={16} className="text-amber-600" />
              <h2 className="text-sm font-bold text-sage-900 uppercase tracking-wider">
                Live Alerts Preview
              </h2>
            </div>
            <span className="text-xs font-mono font-bold text-sage-700">
              {liveAlerts.length} active
            </span>
          </div>

          <div className="space-y-2 max-h-[468px] overflow-y-auto pr-1">
            {liveAlerts.length > 0 ? (
              liveAlerts.map((alert) => (
                <button
                  key={alert.id}
                  type="button"
                  onClick={() => navigate(alert.route)}
                  className="w-full text-left bg-white hover:bg-sage-50 rounded-xl border border-sage-200 p-3 flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                          alert.severity === 'critical'
                            ? 'bg-rose-100 text-rose-700'
                            : alert.severity === 'warning'
                              ? 'bg-amber-100 text-amber-700'
                              : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {alert.category}
                      </span>
                      <span className="font-semibold text-xs text-sage-900 truncate">
                        {alert.title}
                      </span>
                    </div>
                    <p className="text-[11px] text-sage-600 mt-1 truncate">{alert.subtitle}</p>
                  </div>
                  <ChevronRight size={14} className="text-sage-400 shrink-0" />
                </button>
              ))
            ) : (
              <div className="bg-white rounded-xl border border-dashed border-sage-200 py-12 text-center text-sage-500">
                <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-600 opacity-80" />
                <p className="text-xs font-semibold text-sage-700">No active alerts right now</p>
                <p className="text-[11px] text-sage-400 mt-0.5">
                  Adjust thresholds or add a custom reminder.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <CustomReminderModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveReminder}
        initialData={editingReminder}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Delete Custom Reminder"
        message="Are you sure you want to delete this custom reminder?"
        isLoading={isDeleting}
      />
    </div>
  );
};

export default SmartAlerts;
