/**
 * Returns the current date in the user's local timezone (GMT+8) as a YYYY-MM-DD string.
 * This replaces new Date().toISOString().split('T')[0] which returns UTC date.
 */
export const getLocalDateISOString = (): string => {
    const now = new Date();
    const offset = now.getTimezoneOffset() * 60000; // Offset in milliseconds
    const localDate = new Date(now.getTime() - offset);
    return localDate.toISOString().split('T')[0];
};

/**
 * Formats a given date string or object to the local YYYY-MM-DD string.
 * Useful for ensuring consistent date formatting without timezone shifts.
 */
export const formatDateToLocalISO = (dateInput: string | Date): string => {
    const date = new Date(dateInput);
    const offset = date.getTimezoneOffset() * 60000;
    const localDate = new Date(date.getTime() - offset);
    return localDate.toISOString().split('T')[0];
};
