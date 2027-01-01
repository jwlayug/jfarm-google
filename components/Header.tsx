import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Menu, Volume2, VolumeX, Bell, BellRing, Landmark, Wallet2, Package,
  MessageSquareWarning, ChevronRight, CheckCircle2, SlidersHorizontal,
  Clock, Calendar as CalendarIcon
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { isSoundEnabled, setSoundEnabled, SOUND_SETTING_EVENT } from '../utils/soundEffects';
import { useFarmData } from '../context/FarmContext';
import {
  getSmartAlertSettings,
  SMART_ALERT_SETTINGS_EVENT,
} from '../utils/smartAlertsConfig';
import { SmartAlertSettings } from '../types';

interface HeaderProps {
  setSidebarOpen: (open: boolean) => void;
}

type AlertCategory = 'all' | 'loan' | 'budget' | 'stock' | 'reminder' | 'custom';

interface SmartAlert {
  id: string;
  category: Exclude<AlertCategory, 'all'>;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  subtitle: string;
  route: string;
}

const formatGmt8DateTime = (now: Date) => {
  const dayDate = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(now);

  const time = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  }).format(now);

  return { dayDate, time };
}

const Header: React.FC<HeaderProps> = ({ setSidebarOpen }) => {
  const navigate = useNavigate();
  const {
    activeFarmId,
    loans,
    budgets,
    budgetUsages,
    storeItems,
    travels,
    customReminders,
    permissions,
  } = useFarmData();

  const [now, setNow] = useState<Date>(() => new Date());
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());
  const [alertSettings, setAlertSettings] = useState<SmartAlertSettings>(() =>
    getSmartAlertSettings(activeFarmId)
  );
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [alertFilter, setAlertFilter] = useState<AlertCategory>('all');
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    setAlertSettings(getSmartAlertSettings(activeFarmId));
  }, [activeFarmId]);

  useEffect(() => {
    const syncSound = () => setSoundOn(isSoundEnabled());
    const syncAlerts = () => setAlertSettings(getSmartAlertSettings(activeFarmId));
    window.addEventListener(SOUND_SETTING_EVENT, syncSound);
    window.addEventListener(SMART_ALERT_SETTINGS_EVENT, syncAlerts);
    return () => {
      window.removeEventListener(SOUND_SETTING_EVENT, syncSound);
      window.removeEventListener(SMART_ALERT_SETTINGS_EVENT, syncAlerts);
    };
  }, [activeFarmId]);

  useEffect(() => {
    if (!alertsOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [alertsOpen]);

  const { dayDate, time } = useMemo(() => formatGmt8DateTime(now), [now]);

  const alerts = useMemo<SmartAlert[]>(() => {
    const list: SmartAlert[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const isStoreOwner = permissions.role === 'store_owner';

    // 1. Loan Due / Overdue Alerts
    if (!isStoreOwner && permissions.canEdit && alertSettings.loansEnabled) {
      loans
        .filter((l) => !l.paid && !l.isArchived && l.dueDate)
        .forEach((loan) => {
          const due = new Date(loan.dueDate);
          due.setHours(0, 0, 0, 0);
          if (isNaN(due.getTime())) return;
          const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
          if (diffDays <= alertSettings.loanDaysBefore) {
            list.push({
              id: `loan-${loan.id}`,
              category: 'loan',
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

    // 2. Budget Overrun / High Usage Alerts
    if (!isStoreOwner && permissions.canEdit && alertSettings.budgetsEnabled) {
      const usageByBudget: Record<string, number> = {};
      budgetUsages.forEach((u) => {
        usageByBudget[u.budgetId] = (usageByBudget[u.budgetId] || 0) + (u.amount || 0);
      });

      budgets
        .filter((b) => !b.isClosed && (b.amount || 0) > 0)
        .forEach((b) => {
          const used = usageByBudget[b.id] || 0;
          const pct = Math.round((used / b.amount) * 100);
          if (pct >= alertSettings.budgetThresholdPercent) {
            list.push({
              id: `budget-${b.id}`,
              category: 'budget',
              severity: pct >= 100 ? 'critical' : 'warning',
              title: b.name || 'Budget',
              subtitle: `${pct}% used (₱${used.toLocaleString()} / ₱${b.amount.toLocaleString()})`,
              route: '/budgeting',
            });
          }
        });
    }

    // 3. Low Store Stock Alerts (Admin & Store Owner)
    if ((permissions.canEdit || isStoreOwner) && alertSettings.storeEnabled) {
      storeItems
        .filter((item) => typeof item.stock === 'number' && item.stock <= alertSettings.storeLowStockThreshold)
        .sort((a, b) => (a.stock ?? 0) - (b.stock ?? 0))
        .forEach((item) => {
          const stock = item.stock ?? 0;
          const unit = item.unitName || 'unit';
          list.push({
            id: `stock-${item.id}`,
            category: 'stock',
            severity: stock <= 0 ? 'critical' : 'warning',
            title: item.name,
            subtitle: stock <= 0 ? 'Out of stock' : `Low stock: ${stock} ${unit}(s) left`,
            route: '/store',
          });
        });
    }

    // 4. Recent Travel Reminders
    if (!isStoreOwner && alertSettings.travelRemindersEnabled) {
      [...travels]
        .filter((t) => typeof t.reminder === 'string' && t.reminder.trim().length > 0)
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .slice(0, 5)
        .forEach((t) => {
          list.push({
            id: `reminder-${t.id}`,
            category: 'reminder',
            severity: 'info',
            title: `${t.name || t.date || 'Travel'} Reminder`,
            subtitle: t.reminder!.trim(),
            route: '/summaries',
          });
        });
    }

    // 5. Custom Reminders
    if ((permissions.canEdit || isStoreOwner) && alertSettings.customRemindersEnabled) {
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
              category: 'custom',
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

    const severityOrder = { critical: 0, warning: 1, info: 2 };
    return list.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);
  }, [loans, budgets, budgetUsages, storeItems, travels, customReminders, permissions, alertSettings]);

  const filteredAlerts = useMemo(
    () => (alertFilter === 'all' ? alerts : alerts.filter((a) => a.category === alertFilter)),
    [alerts, alertFilter]
  );

  const criticalCount = alerts.filter((a) => a.severity === 'critical').length;

  const getCategoryIcon = (cat: SmartAlert['category']) => {
    if (cat === 'loan') return Landmark;
    if (cat === 'budget') return Wallet2;
    if (cat === 'stock') return Package;
    if (cat === 'custom') return BellRing;
    return MessageSquareWarning;
  };

  return (
    <header className="h-[72px] bg-white/95 backdrop-blur-md border-b border-sage-200/70 flex items-center justify-between gap-4 px-4 lg:px-8 shadow-xs shrink-0 z-20">
      {/* Left: Mobile Menu + Live GMT+8 Date, Day & Time */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={() => setSidebarOpen(true)}
          className="lg:hidden p-2 rounded-xl text-sage-700 hover:bg-sage-100 transition-colors shrink-0"
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        <div
          className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-sage-50/90 border border-sage-200/80 text-sage-800"
          title="Philippine Standard Time (GMT+8)"
        >
          <div className="flex items-center gap-1.5 text-xs font-medium text-sage-600">
            <CalendarIcon size={13} className="text-emerald-700 shrink-0" />
            <span>{dayDate}</span>
          </div>
          <span className="h-3.5 w-px bg-sage-200" />
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-sage-900 tabular-nums">
            <Clock size={13} className="text-emerald-700 shrink-0" />
            <span>{time}</span>
          </div>
          <span className="px-1.5 py-0.5 rounded-md bg-sage-200/70 text-[10px] font-bold text-sage-700 tracking-wide">
            GMT+8
          </span>
        </div>
      </div>

      {/* Right: Smart Alerts + Sound + Brand */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">

        {/* Smart Alerts Bell */}
        <div className="relative" ref={dropdownRef}>
          <button
            type="button"
            onClick={() => setAlertsOpen((o) => !o)}
            title="Smart Alerts"
            className={`relative inline-flex items-center justify-center w-9 h-9 rounded-xl border transition-colors ${
              alertsOpen
                ? 'bg-sage-800 text-white border-sage-800'
                : alerts.length > 0
                  ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                  : 'bg-sage-50 text-sage-600 border-sage-200 hover:bg-sage-100'
            }`}
          >
            <Bell size={16} />
            {alerts.length > 0 && (
              <span
                className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold text-white flex items-center justify-center shadow-xs ${
                  criticalCount > 0 ? 'bg-rose-600' : 'bg-amber-500'
                }`}
              >
                {alerts.length > 9 ? '9+' : alerts.length}
              </span>
            )}
          </button>

          {alertsOpen && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-sage-200/90 overflow-hidden z-50 animate-in fade-in zoom-in-95 duration-150">
              <div className="bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-4 py-3 flex items-center justify-between">
                <div>
                  <h3 className="text-white font-bold text-sm">Smart Alerts</h3>
                  <p className="text-[11px] text-sage-200">
                    {alerts.length === 0
                      ? 'Everything looks good'
                      : `${alerts.length} active ${alerts.length === 1 ? 'alert' : 'alerts'}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {criticalCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/90 text-white">
                      {criticalCount} urgent
                    </span>
                  )}
                  {(permissions.canEdit || permissions.role === 'store_owner') && (
                    <button
                      type="button"
                      onClick={() => {
                        setAlertsOpen(false);
                        navigate('/smart-alerts');
                      }}
                      title="Configure Smart Alerts"
                      className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors"
                    >
                      <SlidersHorizontal size={13} />
                    </button>
                  )}
                </div>
              </div>

              {alerts.length > 0 && (
                <div className="px-3 py-2 bg-sage-50/80 border-b border-sage-100 flex flex-wrap gap-1">
                  {(
                    [
                      { key: 'all', label: 'All' },
                      { key: 'loan', label: 'Loans' },
                      { key: 'budget', label: 'Budgets' },
                      { key: 'stock', label: 'Stock' },
                      { key: 'custom', label: 'Custom' },
                      { key: 'reminder', label: 'Travels' },
                    ] as const
                  ).map((pill) => {
                    const count =
                      pill.key === 'all'
                        ? alerts.length
                        : alerts.filter((a) => a.category === pill.key).length;
                    if (pill.key !== 'all' && count === 0) return null;
                    return (
                      <button
                        key={pill.key}
                        type="button"
                        onClick={() => setAlertFilter(pill.key)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          alertFilter === pill.key
                            ? 'bg-sage-800 text-white'
                            : 'bg-white text-sage-600 border border-sage-200 hover:bg-sage-100'
                        }`}
                      >
                        {pill.label} ({count})
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="max-h-80 overflow-y-auto divide-y divide-sage-100">
                {filteredAlerts.length > 0 ? (
                  filteredAlerts.map((alert) => {
                    const Icon = getCategoryIcon(alert.category);
                    return (
                      <button
                        key={alert.id}
                        type="button"
                        onClick={() => {
                          setAlertsOpen(false);
                          navigate(alert.route);
                        }}
                        className="w-full text-left px-4 py-3 hover:bg-sage-50 transition-colors flex items-start gap-3"
                      >
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            alert.severity === 'critical'
                              ? 'bg-rose-100 text-rose-700'
                              : alert.severity === 'warning'
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-emerald-100 text-emerald-700'
                          }`}
                        >
                          <Icon size={15} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-semibold text-xs text-sage-900 truncate block">
                            {alert.title}
                          </span>
                          <p className="text-[11px] text-sage-600 mt-0.5 line-clamp-2">
                            {alert.subtitle}
                          </p>
                        </div>
                        <ChevronRight size={14} className="text-sage-400 shrink-0 mt-1" />
                      </button>
                    );
                  })
                ) : (
                  <div className="py-10 px-4 text-center text-sage-500">
                    <CheckCircle2 size={28} className="mx-auto mb-2 text-emerald-600 opacity-80" />
                    <p className="text-xs font-semibold text-sage-700">All caught up!</p>
                    <p className="text-[11px] text-sage-400 mt-0.5">
                      No due loans, budget warnings, or low stock items.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Sound Effects Toggle */}
        <button
          type="button"
          onClick={() => setSoundEnabled(!soundOn)}
          data-no-click-sound="true"
          title={soundOn ? 'Mute UI Sounds' : 'Enable UI Sounds'}
          className={`inline-flex items-center gap-1.5 h-9 px-3 rounded-xl text-xs font-semibold border transition-colors ${
            soundOn
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-sage-50 text-sage-500 border-sage-200 hover:bg-sage-100'
          }`}
        >
          {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
          <span className="hidden sm:inline">{soundOn ? 'Sounds On' : 'Muted'}</span>
        </button>

        {/* Brand Badge */}
        <div className="hidden xl:flex items-center gap-2.5 pl-3 border-l border-sage-200/80">
          <div className="text-right leading-tight">
            <div className="text-xs font-bold text-sage-900 tracking-wide">JFARM</div>
            <div className="text-[10px] text-sage-500">Sugarcane Management</div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
