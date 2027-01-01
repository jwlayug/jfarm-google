import { SmartAlertSettings } from '../types';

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
