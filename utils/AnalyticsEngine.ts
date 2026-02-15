
import { Travel, Group, Employee, Debt, Land, Driver, OtherExpense, Destination } from '../types';

/**
 * AnalyticsEngine
 * OOP Class responsible for all heavy lifting computations.
 * Keeps React components clean of business logic.
 */
export class AnalyticsEngine {

  static calculateTravelFinancials(travel: Travel, groups: Group[], drivers: Driver[]) {
    // Income
    const sugarIncome = (travel.sugarcane_price || 0) * (travel.bags || 0);
    const molassesIncome = (travel.molasses_price || 0) * (travel.molasses || 0);
    const totalIncome = sugarIncome + molassesIncome;

    // Expenses
    const group = groups.find(g => g.id === travel.groupId);
    // Prioritize Travel Wage if set (for historical accuracy), else Group Wage
    const wageRate = travel.wage !== undefined ? travel.wage : (group?.wage || 0);
    const wageExpense = ((travel.tons || 0) * wageRate) + (travel.additionalPotMoney || 0);
    const otherExpenses = travel.expenses?.reduce((sum, e) => sum + e.amount, 0) || 0;

    // Driver Cost Logic
    // Total cost is the Base Wage..
    // If Tip > Base Wage, then the cost is the Tip (assuming Tip replaces wage in that edge case, or effectively owner pays the higher amount).
    // Standard logic based on user request: Driver Wage Left = Base - Tip.
    // So Total Driver Cost = Tip + (Base - Tip) = Base.
    // We use Math.max(Base, Tip) to handle cases where Tip exceeds Base.
    const driverRec = drivers.find(d => d.employeeId === travel.driver);
    const driverBaseWage = driverRec?.wage || 0;
    const driverTip = travel.driverTip || 0;
    const driverCost = Math.max(driverBaseWage, driverTip);

    const totalExpenses = wageExpense + driverCost + otherExpenses;

    return {
      totalIncome,
      totalExpenses,
      netIncome: totalIncome - totalExpenses,
      wageRate,
      driverCost
    };
  }

  static getGlobalStats(
    travels: Travel[],
    groups: Group[],
    employees: Employee[],
    debts: Debt[],
    drivers: Driver[]
  ) {
    let totalRevenue = 0;
    let totalTons = 0;

    let totalNetIncome = 0;

    travels.forEach(t => {
      const { totalIncome, netIncome } = this.calculateTravelFinancials(t, groups, drivers);
      totalRevenue += totalIncome;
      totalNetIncome += netIncome;
      totalTons += (t.tons || 0);
    });

    const unpaidDebts = debts.filter(d => !d.paid).reduce((sum, d) => sum + d.amount, 0);

    return {
      totalRevenue,
      totalTons,
      totalEmployees: employees.length,
      activeGroups: groups.length,
      unpaidDebts,
      netIncome: totalNetIncome
    };
  }

  static getDailyRevenueData(travels: Travel[], groups: Group[], drivers: Driver[], employees: Employee[], destinations: Destination[], lands: Land[]) {
    const dailyMap: Record<string, { income: number, expense: number, dateVal: number, drivers: Set<string>, tons: number, bags: number }> = {};

    travels.forEach(t => {
      let dateVal = 0;

      // 1. Try parsing the Name as user names travels by date (e.g. "November 17, 2025")
      const nameTime = new Date(t.name).getTime();
      if (!isNaN(nameTime)) {
        dateVal = nameTime;
      } else if (t.date) {
        // 2. Fallback to explicit date field
        dateVal = new Date(t.date).getTime();
      } else {
        return; // Skip if no valid date
      }

      // Use YYYY-MM-DD as key to aggregate same-day travels
      const dateKey = new Date(dateVal).toISOString().split('T')[0];

      if (!dailyMap[dateKey]) {
        dailyMap[dateKey] = { income: 0, expense: 0, dateVal, drivers: new Set(), tons: 0, bags: 0 };
      }

      const { totalIncome, totalExpenses } = this.calculateTravelFinancials(t, groups, drivers);

      dailyMap[dateKey].income += totalIncome;
      dailyMap[dateKey].expense += totalExpenses;
      dailyMap[dateKey].tons += (t.tons || 0);
      dailyMap[dateKey].bags += (t.bags || 0);

      // Resolve Driver Name, Land, and Destination
      const driverName = employees.find(e => e.id === t.driver)?.name;
      const destName = destinations.find(d => d.id === t.destination)?.name;
      const landName = lands.find(l => l.id === t.land)?.name;

      if (driverName) {
        let entry = driverName;
        if (landName) entry += ` from ${landName}`;
        if (destName) entry += ` to ${destName}`;
        dailyMap[dateKey].drivers.add(entry);
      }
    });

    // Convert map to array and sort by date ascending
    return Object.values(dailyMap)
      .sort((a, b) => a.dateVal - b.dateVal)
      .map(item => ({
        // Format: "Oct 12, 2023"
        name: new Date(item.dateVal).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        income: item.income,
        expense: item.expense,
        profit: item.income - item.expense,
        driverNames: Array.from(item.drivers).join(', '),
        tons: item.tons,
        bags: item.bags
      }));
  }

  static getDailyTonnageData(travels: Travel[]) {
    const dailyMap: Record<string, { tons: number, dateVal: number }> = {};

    travels.forEach(t => {
      let dateVal = 0;
      const nameTime = new Date(t.name).getTime();
      if (!isNaN(nameTime)) {
        dateVal = nameTime;
      } else if (t.date) {
        dateVal = new Date(t.date).getTime();
      } else {
        return;
      }

      const dateKey = new Date(dateVal).toISOString().split('T')[0];
      if (!dailyMap[dateKey]) {
        dailyMap[dateKey] = { tons: 0, dateVal };
      }
      dailyMap[dateKey].tons += (t.tons || 0);
    });

    return Object.values(dailyMap)
      .sort((a, b) => a.dateVal - b.dateVal)
      .map(item => ({
        name: new Date(item.dateVal).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        tons: item.tons
      }));
  }

  static getLandDistribution(travels: Travel[], lands: Land[]) {
    const counts: Record<string, number> = {};
    travels.forEach(t => {
      const landName = lands.find(l => l.id === t.land)?.name || 'Unknown';
      counts[landName] = (counts[landName] || 0) + 1;
    });

    const colors = [
      '#4B5848', // Dark Sage
      '#6B8263', // Deep Sage
      '#8A9A7B', // Muted Sage
      '#B5C1A3', // Sage Gray
      '#B91C1C', // Dark Red
      '#1D4ED8', // Dark Blue
      '#B45309', // Dark Amber
      '#047857', // Dark Emerald
      '#4338CA', // Dark Indigo
      '#BE185D', // Dark Pink
      '#7C3AED', // Dark Violet
      '#C2410C', // Dark Orange
      '#0F766E', // Dark Teal
      '#4D7C0F', // Dark Lime
      '#A21CAF', // Dark Fuchsia
      '#0E7490', // Dark Cyan
      '#A16207', // Dark Yellow/Gold
      '#475569', // Dark Slate
      '#BE123C', // Dark Rose
      '#7E22CE'  // Dark Purple
    ];
    return Object.entries(counts).map(([name, value], idx) => ({
      name,
      value,
      color: colors[idx % colors.length]
    }));
  }

  static getDestinationDistribution(travels: Travel[], destinations: Destination[]) {
    const counts: Record<string, number> = {};
    travels.forEach(t => {
      const destName = destinations.find(d => d.id === t.destination)?.name || 'Unknown';
      counts[destName] = (counts[destName] || 0) + 1;
    });

    return Object.entries(counts).map(([name, value]) => {
      const dest = destinations.find(d => d.name === name);
      return {
        name,
        value,
        color: dest?.color || '#778873'
      };
    }).sort((a, b) => b.value - a.value);
  }

  static getEmployeeEarningsReport(
    employees: Employee[],
    travels: Travel[],
    groups: Group[],
    debts: Debt[],
    drivers: Driver[]
  ) {
    return employees.map(emp => {
      let daysWorked = 0;
      let totalWage = 0;

      travels.forEach(travel => {
        // Check Staff Attendance
        if (emp.type === 'Staff') {
          const attendance = travel.attendance?.find(a => a.employeeId === emp.id);
          if (attendance?.present) {
            // Recalculate shared wage pot
            const group = groups.find(g => g.id === travel.groupId);
            if (group) {
              const wageRate = travel.wage !== undefined ? travel.wage : group.wage;
              const pot = ((travel.tons || 0) * wageRate) + (travel.additionalPotMoney || 0);
              const staffCount = travel.attendance.filter(a => {
                const member = employees.find(e => e.id === a.employeeId);
                return a.present && member?.type === 'Staff';
              }).length;

              if (staffCount > 0) {
                daysWorked++;
                totalWage += (pot / staffCount);
              }
            }
          }
        }
        // Check Driver Trips
        else if (emp.type === 'Driver' && travel.driver === emp.id) {
          daysWorked++;
          const driverConf = drivers.find(d => d.employeeId === emp.id);
          const base = driverConf?.wage || 0;
          // Use full base wage for earnings report (Gross Earnings)
          totalWage += base;
        }
      });

      const empDebts = debts.filter(d => d.employeeId === emp.id);

      const totalDebts = empDebts
        .filter(d => (!d.type || d.type === 'debt') && !d.paid)
        .reduce((sum, d) => sum + d.amount, 0);

      const totalPayments = empDebts
        .filter(d => d.type === 'payment')
        .reduce((sum, d) => sum + d.amount, 0);

      const unpaidDebt = totalDebts - totalPayments;

      return {
        ...emp,
        daysWorked,
        totalWage,
        unpaidDebt
      };
    }).filter(e => e.daysWorked > 0 || e.unpaidDebt > 0);
  }

  static getExpenseBreakdown(travels: Travel[], groups: Group[], otherExpenses: OtherExpense[], drivers: Driver[]) {
    let wages = 0;
    let driverPay = 0;
    let travelOps = 0;
    let generalOps = otherExpenses.reduce((sum, e) => sum + e.amount, 0);

    travels.forEach(t => {
      const g = groups.find(grp => grp.id === t.groupId);
      const wageRate = t.wage !== undefined ? t.wage : (g?.wage || 0);
      wages += ((t.tons || 0) * wageRate) + (t.additionalPotMoney || 0);

      // Calculate Driver Pay (Base or Tip, whichever is effectively the cost)
      const driverRec = drivers.find(d => d.employeeId === t.driver);
      const driverBaseWage = driverRec?.wage || 0;
      const driverTip = t.driverTip || 0;
      driverPay += Math.max(driverBaseWage, driverTip);

      travelOps += t.expenses?.reduce((s, e) => s + e.amount, 0) || 0;
    });

    const totalOps = travelOps + generalOps;

    // Filter out zero values
    return [
      { name: 'Wages', value: wages, color: '#778873' },
      { name: 'Driver Pay', value: driverPay, color: '#A1BC98' }, // Renamed from Tips to Driver Pay
      { name: 'Operations', value: totalOps, color: '#D2DCB6' }
    ].filter(i => i.value > 0);
  }

  static getGroupPerformance(travels: Travel[], groups: Group[]) {
    const stats: Record<string, number> = {};

    // Initialize
    groups.forEach(g => stats[g.name] = 0);

    // Sum Tons
    travels.forEach(t => {
      const g = groups.find(grp => grp.id === t.groupId);
      if (g) {
        stats[g.name] += (t.tons || 0);
      }
    });

    return Object.entries(stats)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5); // Top 5 Groups
  }
}
