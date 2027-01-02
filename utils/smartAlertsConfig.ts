import {
  SmartAlertSettings,
  Loan,
  Budget,
  BudgetUsage,
  StoreItem,
  Travel,
  CustomReminder,
} from '../types';

export const SMART_ALERT_SETTINGS_EVENT = 'jfarm-smart-alert-settings-changed';

export const DEFAULT_SMART_ALERT_SETTINGS: SmartAlertSettings = {
  loansEnabled: true,
  loanDaysBefore: 7,
  budgetsEnabled: true,
  budgetThresholdPercent: 85,
  storeEnabled: true,
  storeLowStockThreshold: 5,
  travelRemindersEnabled: true,
  customRemindersEnabled: true,
};

function getStorageKey(farmId: string | null | undefined): string {
  return `jfarm_smart_alert_settings_${farmId || 'default'}`;
}

export function getSmartAlertSettings(farmId: string | null | undefined): SmartAlertSettings {
  if (typeof window === 'undefined') return DEFAULT_SMART_ALERT_SETTINGS;
  try {
    const raw = localStorage.getItem(getStorageKey(farmId));
    if (!raw) return DEFAULT_SMART_ALERT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SmartAlertSettings>;
    return {
      loansEnabled: parsed.loansEnabled ?? DEFAULT_SMART_ALERT_SETTINGS.loansEnabled,
      loanDaysBefore: typeof parsed.loanDaysBefore === 'number' && parsed.loanDaysBefore >= 0
        ? parsed.loanDaysBefore
        : DEFAULT_SMART_ALERT_SETTINGS.loanDaysBefore,
      budgetsEnabled: parsed.budgetsEnabled ?? DEFAULT_SMART_ALERT_SETTINGS.budgetsEnabled,
      budgetThresholdPercent: typeof parsed.budgetThresholdPercent === 'number' && parsed.budgetThresholdPercent >= 1
        ? Math.min(100, parsed.budgetThresholdPercent)
        : DEFAULT_SMART_ALERT_SETTINGS.budgetThresholdPercent,
      storeEnabled: parsed.storeEnabled ?? DEFAULT_SMART_ALERT_SETTINGS.storeEnabled,
      storeLowStockThreshold: typeof parsed.storeLowStockThreshold === 'number' && parsed.storeLowStockThreshold >= 0
        ? parsed.storeLowStockThreshold
        : DEFAULT_SMART_ALERT_SETTINGS.storeLowStockThreshold,
      travelRemindersEnabled: parsed.travelRemindersEnabled ?? DEFAULT_SMART_ALERT_SETTINGS.travelRemindersEnabled,
      customRemindersEnabled: parsed.customRemindersEnabled ?? DEFAULT_SMART_ALERT_SETTINGS.customRemindersEnabled,
    };
  } catch {
    return DEFAULT_SMART_ALERT_SETTINGS;
  }
}

export function saveSmartAlertSettings(
  farmId: string | null | undefined,
  settings: SmartAlertSettings
): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(getStorageKey(farmId), JSON.stringify(settings));
  window.dispatchEvent(new CustomEvent(SMART_ALERT_SETTINGS_EVENT, { detail: settings }));
}

export function resetSmartAlertSettings(farmId: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(getStorageKey(farmId));
  window.dispatchEvent(
    new CustomEvent(SMART_ALERT_SETTINGS_EVENT, { detail: DEFAULT_SMART_ALERT_SETTINGS })
  );
}

export interface ComputedSmartAlert {
  id: string;
  category: 'loan' | 'budget' | 'stock' | 'reminder' | 'custom';
  severity: 'critical' | 'warning' | 'info';
  title: string;
  subtitle: string;
  route: string;
}

export function computeSmartAlerts(params: {
  loans: Loan[];
  budgets: Budget[];
  budgetUsages: BudgetUsage[];
  storeItems: StoreItem[];
  travels: Travel[];
  customReminders: CustomReminder[];
  settings: SmartAlertSettings;
  isStoreOwner?: boolean;
  canEdit?: boolean;
}): ComputedSmartAlert[] {
  const {
    loans,
    budgets,
    budgetUsages,
    storeItems,
    travels,
    customReminders,
    settings,
    isStoreOwner = false,
    canEdit = true,
  } = params;

  const list: ComputedSmartAlert[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  if (!isStoreOwner && canEdit && settings.loansEnabled) {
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

  if (!isStoreOwner && canEdit && settings.budgetsEnabled) {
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
            category: 'budget',
            severity: pct >= 100 ? 'critical' : 'warning',
            title: b.name || 'Budget',
            subtitle: `${pct}% used (₱${used.toLocaleString()} / ₱${b.amount.toLocaleString()})`,
            route: '/budgeting',
          });
        }
      });
  }

  if ((canEdit || isStoreOwner) && settings.storeEnabled) {
    storeItems
      .filter((item) => typeof item.stock === 'number' && item.stock <= settings.storeLowStockThreshold)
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

  if (!isStoreOwner && settings.travelRemindersEnabled) {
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

  if ((canEdit || isStoreOwner) && settings.customRemindersEnabled) {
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
}
