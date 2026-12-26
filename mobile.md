# JFarm Mobile App — Full-Stack Architecture & Development Prompt

> Copy and use this specification as a master prompt for building the **JFarm (Sugarcane Management System)** mobile app (iOS & Android) backed by the exact same Firebase Auth + Cloud Firestore database used by the web app.

---

## 1. Role & Objective

Act as a **Principal Full-Stack Architect and Senior React Native / Mobile Engineer**. Build a production-ready cross-platform mobile application (**iOS & Android**) for **JFarm**, a multi-farm sugarcane harvesting, logistics, payroll, debt, loan, budgeting, and company store management system.

The mobile app **must share the exact same Firebase Authentication and Cloud Firestore data model** as the existing JFarm web application so web and mobile stay synchronized in real time, and all financial numbers, employee wages, and stock levels match **100% deterministically** across platforms.

---

## 2. Recommended Mobile Tech Stack

- **Framework:** React Native with **Expo (Managed Workflow + Expo Router)** and **TypeScript (strict)**.
- **Backend / Sync:** **Firebase** (`firebase/auth` + `firebase/firestore` with offline persistence enabled for rural/field connectivity, or `@react-native-firebase` for native offline caching and background sync).
- **State / Live Subscriptions:** React Context (`FarmContext`) subscribing to `farms/{activeFarmId}/*` collections via `onSnapshot`, matching the web app's real-time reactivity.
- **Styling / UI:** NativeWind (Tailwind CSS for RN) or custom theme tokens implementing the **JFarm Minimalist Sage Design System**.
- **Charts:** `react-native-gifted-charts` or `victory-native` (for Revenue Area Chart, Daily Tonnage, Pie/Donut distributions, and Horizontal Employee Bars).
- **Calendar:** `react-native-calendars` (Agenda/Month view for Travels & Loan due dates).
- **File Export & Sharing:** `expo-print` (PDF receipts/reports), `exceljs` + `expo-file-system` + `expo-sharing` (Attendance Excel export & JSON snapshots).
- **AI Integration:** Gemini (`gemini-2.5-flash`) via a **secure backend proxy (Firebase Cloud Function)** rather than shipping an API key inside the mobile binary—handling both **JFarm AI Assistant** and **Camera/Photo-to-Receipt or Ticket OCR**.

---

## 3. Design System (Minimalist Modern Sage Aesthetic)

Adopt a calm, high-legibility, minimalist design tailored for outdoor/field readability and fast data entry:

### Color Palette
- **Sage Scale:**
  - `sage-50`: `#F1F3E0` (App canvas background)
  - `sage-100`: `#E5ECD0` (Subtle dividers, pill containers, secondary surfaces)
  - `sage-200`: `#D2DCB6` (Hairline borders)
  - `sage-300`: `#B9CCAE`
  - `sage-400`: `#A1BC98` (Muted labels / icons)
  - `sage-500`: `#8CA285`
  - `sage-600`: `#778873` (Primary brand / chart accent)
  - `sage-700`: `#5F6D5C` (Primary buttons / active controls)
  - `sage-800`: `#485246`
  - `sage-900`: `#30372F` (Primary headings & numbers)
- **Semantic Accents:**
  - Positive / Paid / Present / Profit: **Emerald** (`#047857` text, `#ECFDF5` tint)
  - Negative / Unpaid / Absent / Expense: **Rose** (`#E11D48` text, `#FFF1F2` tint)
  - Currency: Philippine Peso (`₱`), formatted with 2 decimals (`#,##0.00`) and **`tabular-nums`** (`fontVariant: ['tabular-nums']`) on every financial figure.
- **Surfaces & Geometry:**
  - Cards: White (`#FFFFFF`), `16px` (`rounded-2xl`) radius, `1px` hairline border (`rgba(210, 220, 182, 0.7)`), minimal/no heavy drop shadows.
  - Controls: Segmented pill tabs, bottom-sheet modals for mobile pickers/filters, swipeable or tap-friendly list rows (minimum `44pt` touch targets).

---

## 4. Multi-Tenant Firestore Architecture & Permissions

### 4.1 Collection Hierarchy
- **Root collections:**
  - `farms/{farmId}` — `{ id, name, createdAt }`
  - `userFarmAccess/{accessId}` — `{ id, userId, email?, farmId, role, createdAt }`
    - `farmId === 'ROOT'` and `role === 'admin'` grants **Global Admin** access across all farms.
- **Per-farm subcollections (`farms/{farmId}/{collection}`):**
  - `employees`
  - `groups`
  - `travels`
  - `lands`
  - `plates`
  - `destinations`
  - `drivers`
  - `debts`
  - `expenses` (Other / General Expenses)
  - `landExpenses`
  - `loans`
  - `computations` (Calculator receipts)
  - `works` (Non-travel daily labor)
  - `workEmployees`
  - `storeItems`
  - `storePurchases`
  - `storeReceipts`
  - `budgets`
  - `budgetUsages`

*(Fallback: if `activeFarmId` is null, legacy root collections are read, though multi-farm `farms/{farmId}/...` is standard.)*

### 4.2 Role-Based Access Control (RBAC)
Resolve permissions from `userFarmAccess` for the signed-in Firebase Auth UID + `activeFarmId`:
1. **Global Admin (`farmId === 'ROOT' && role === 'admin'`):** `isAdmin = true`, `canCreate/Edit/Delete/View = true`, sees all farms, can create/delete farms and manage users.
2. **Farm Admin (`role === 'admin'` on active farm):** `isAdmin = false`, `canCreate/Edit/Delete/View = true`.
3. **Viewer (`role === 'viewer'` on active farm):** `canView = true`, `canCreate/Edit/Delete = false`. Show a clear **Read-Only Access** banner on Dashboard and hide/disable mutation controls and admin-only routes (`Debts`, `Expenses`, `Loans`, `Budgeting`, `Work`, `Calculator`, `Combine`, `Word Converter`).
4. **Store Owner (`role === 'store_owner'` on active farm):** Restricted mode. Only sees **Company Store** (full Store Sales/Inventory/History/Accounts management) and **Employees** (read-only). Redirect `/` directly to `/store`.

---

## 5. Exact Data Models (TypeScript Interfaces)

```ts
export interface Farm {
  id: string;
  name: string;
  createdAt: string;
}

export interface Employee {
  id: string;
  name: string;
  type: 'Staff' | 'Driver' | 'Resigned' | string;
}

export interface Group {
  id: string;
  name: string; // New groups auto-append current Mon-Sun week range (GMT+8), e.g. "Team A - December 21 - 27"
  wage: number; // Group rate per ton (₱/ton)
  employees: string[]; // Employee IDs
  created_at: string; // YYYY-MM-DD
}

export interface Travel {
  id: string;
  name: string; // Auto-generated: formatted date if ticket exists, else "Trip to {LandName}"
  date?: string; // YYYY-MM-DD
  land: string; // Land ID
  driver: string; // Employee ID (type === 'Driver')
  driverTip: number;
  plateNumber: string; // Plate ID
  destination: string; // Destination ID
  ticket?: string;
  ticketOwner?: string; // e.g. 'James' | 'Zenie' | 'Rey' | 'Others'
  tons: number;
  bags?: number;
  sugarcane_price?: number;
  molasses?: number; // kg/tons
  molasses_price?: number;
  groupId: string;
  attendance: { employeeId: string; present: boolean }[];
  expenses?: { id?: string; name: string; amount: number }[]; // e.g. Edi, Jeep, Meryenda, Gas, Others
  reminder?: string;
  additionalPotMoney?: number;
  wage?: number; // Optional per-travel wage rate override (prioritized over group.wage)
}

export interface Driver {
  id: string;
  employeeId: string;
  wage?: number; // Driver base wage per trip
}

export interface Debt {
  id: string;
  employeeId: string;
  amount: number;
  description: string;
  paid: boolean;
  date: string;
  type?: 'debt' | 'payment'; // Default 'debt'
}

export interface OtherExpense {
  id: string;
  name: string;
  description: string;
  amount: number;
  date: string;
  category?: string;
  relatedLoanId?: string;
}

export interface Land {
  id: string;
  name: string;
  size?: string;
  isRent?: boolean;
  rentDuration?: number;
  rentCost?: number;
  rentYears?: string;
}

export interface LandExpense {
  id: string;
  landId: string;
  name: string;
  description: string;
  amount: number;
  date: string;
}

export interface Plate { id: string; name: string; }
export interface Destination { id: string; name: string; color: string; }

export interface Loan {
  id: string;
  description: string;
  loanDate: string;
  dueDate: string;
  totalAmount: number;
  remainingBalance: number;
  totalPaidCurrent: number;
  totalPaidLifetime: number;
  paid: boolean;
  payments?: LoanPayment[];
  usages?: LoanUsage[];
  createdAt: string;
  updatedAt: string;
}

export interface LoanPayment {
  id: string;
  loanId: string;
  amount: number;
  paymentDate: string;
  otherExpenseId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface LoanUsage {
  id: string;
  loanId: string;
  description: string;
  amount: number;
  usageDate: string;
  otherExpenseId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Budget {
  id: string;
  name?: string;
  amount: number;
  startDate: string;
  endDate: string;
  createdAt: string;
  isClosed?: boolean;
  surplus?: number;
}

export interface BudgetUsage {
  id: string;
  budgetId: string;
  description: string;
  amount: number;
  usageDate: string;
  createdAt: string;
}

export interface WorkEmployee {
  id: string;
  name: string;
  type: 'regular' | 'irregular' | 'resign';
}

export interface Work {
  id: string;
  type: string;
  wage: number; // Fixed wage per attending employee for this work session
  attendance: { employeeId: string }[];
  date: string;
  createdAt: string;
}

export interface StoreItem {
  id: string;
  name: string;
  description?: string;
  price: number; // Price per main unit (e.g. per box)
  stock?: number; // Stock in main units (supports decimals for partial boxes)
  category?: string;
  allowPieceSale?: boolean;
  unitName?: string; // e.g. 'box', 'pack' (default 'box')
  piecesPerUnit?: number; // e.g. 20 pieces per box
  piecePrice?: number; // Price per single piece
}

export interface StorePurchase {
  id: string;
  employeeId: string; // Employee ID, or 'OWNER', 'WORK', 'OTHER_{timestamp}'
  employeeName: string;
  buyerType?: 'employee' | 'owner' | 'work' | 'other';
  items: {
    itemId: string;
    name: string;
    quantity: number;
    priceAtPurchase: number;
    unitType?: 'unit' | 'piece';
    unitLabel?: string;
    stockDeducted?: number; // Main-unit deduction (e.g. qty / piecesPerUnit for piece sales)
  }[];
  totalAmount: number;
  isPaid: boolean;
  date: string;
  createdAt: any;
}

export interface StoreReceipt {
  id: string;
  receiptNumber: string;
  date: string;
  employeeIds: string[];
  employeeNames: string[];
  totalAmount: number;
  transactionIds: string[];
  itemsSnapshot: { name: string; quantity: number; amount: number }[];
  createdAt: string;
}

export interface CalculatorComputation {
  id: string;
  receiptTitle: string;
  signatureName: string;
  sugarcaneEntries: { id: number; price: number; bags: number }[];
  molassesEntries: { id: number; price: number; kilos: number }[];
  totalSugarcane: number;
  totalMolasses: number;
  grandTotal: number;
  createdAt: string;
}
```

---

## 6. Critical Business Logic & Exact Financial Computations

All calculations **must live in a shared pure TypeScript module** (`AnalyticsEngine`) and match these exact rules:

### 6.1 Staff Employee Wage Computation (Harvesting / Group Travels)
Staff workers (`employee.type === 'Staff'`) are paid via a **shared pot split equally among present staff** on each travel:

1. **Resolve Wage Rate per Ton (Historical Accuracy):**
   $$\text{wageRate} = \text{travel.wage} \neq \text{undefined} \ ? \ \text{travel.wage} \ : \ (\text{group.wage} \ || \ 0)$$
   *(Always prefer `travel.wage` if present so editing a group's future wage rate does not retroactively alter past travels.)*
2. **Compute Total Travel Wage Pot:**
   $$\text{wagePot} = (\text{travel.tons} \times \text{wageRate}) + (\text{travel.additionalPotMoney} \ || \ 0)$$
3. **Count Present Staff (Exclude Drivers & Non-Staff):**
   $$\text{presentStaffCount} = \left|\{ a \in \text{travel.attendance} \mid a.\text{present} = \text{true} \land \text{employee}(a.\text{employeeId}).\text{type} = \text{'Staff'} \}\right|$$
4. **Individual Staff Wage for That Travel:**
   - If the employee is `Staff` and marked `present` in `travel.attendance` and `presentStaffCount > 0`:
     $$\text{employeeTravelWage} = \frac{\text{wagePot}}{\text{presentStaffCount}}$$
   - Otherwise `0`.
   - For Excel/row-rounded sheets, each travel share is rounded to 2 decimals: `Math.round(share * 100) / 100`, and the employee's total is the sum across selected travels.
5. **Days Worked vs. Days Absent (Summaries):**
   - `daysWorked`: count of filtered travels where employee is `present` (and `presentStaffCount > 0`).
   - `daysAbsent` (for non-Driver staff): count of filtered travels whose `groupId` belongs to a group containing `employee.id` (`group.employees.includes(emp.id)`), where the employee is **not** marked `present`.

### 6.2 Driver Wage & Tip Computation
Drivers (`employee.type === 'Driver'`) have a linked `Driver` record (`driver.employeeId === employee.id`) with a base rate `driverBaseWage` per trip:

1. **Driver Gross Earnings (Employee Earnings Report):**
   $$\text{driverGrossWage} = \text{driverBaseWage} \times \text{driverTripCount}$$
2. **Driver Tip & Wage Left (Driver History & Travel Details):**
   - Per trip:
     $$\text{driverTip} = \text{travel.driverTip} \ || \ 0$$
     $$\text{driverWageLeft} = \max(0,\ \text{driverBaseWage} - \text{driverTip})$$
   - Across all trips for a driver:
     $$\text{totalNetPay} = (\text{totalTrips} \times \text{driverBaseWage}) - \sum \text{driverTip}$$
3. **Driver Cost to Farm Owner (Travel Financials):**
   $$\text{driverCost} = \max(\text{driverBaseWage},\ \text{driverTip})$$
   *(Equivalent to `driverTip + driverWageLeft` when `driverTip <= driverBaseWage`, and `driverTip` when tip exceeds base wage.)*

### 6.3 Travel Financial Computation (Income, Expenses, Net Profit)
For each `Travel`:
- **Income:**
  $$\text{sugarIncome} = (\text{travel.sugarcane\_price} \ || \ 0) \times (\text{travel.bags} \ || \ 0)$$
  $$\text{molassesIncome} = (\text{travel.molasses\_price} \ || \ 0) \times (\text{travel.molasses} \ || \ 0)$$
  $$\text{totalIncome} = \text{sugarIncome} + \text{molassesIncome}$$
- **Expenses:**
  $$\text{wageExpense} = (\text{travel.tons} \ || \ 0) \times \text{wageRate} + (\text{travel.additionalPotMoney} \ || \ 0)$$
  $$\text{otherExpenses} = \sum (\text{travel.expenses}[i].\text{amount})$$
  $$\text{totalExpenses} = \text{wageExpense} + \text{driverCost} + \text{otherExpenses}$$
- **Net Profit:**
  $$\text{netIncome} = \text{totalIncome} - \text{totalExpenses}$$

### 6.4 Additional Financial & Summary Formulas
- **Bags vs. Tons Indicator (Summaries):**
  - `bags > tons` → green; `bags < tons` → red; `bags === tons` → blue.
- **Weighted Average Sugar Price (Summaries):**
  - Consider travels with `bags > 0`:
    $$\text{overallAvgSugarPrice} = \frac{\sum (\text{sugarcane\_price} \times \text{bags})}{\sum \text{bags}}$$
  - Also compute per-destination averages sorted descending.
- **Employee Debts (`Debts` & `Summaries`):**
  $$\text{totalDebts} = \sum \{ d.\text{amount} \mid (!d.\text{type} \lor d.\text{type} = \text{'debt'}) \land !d.\text{paid} \}$$
  $$\text{totalPayments} = \sum \{ d.\text{amount} \mid d.\text{type} = \text{'payment'} \}$$
  $$\text{unpaidDebt} = \text{totalDebts} - \text{totalPayments}$$
- **Land Net Summary (`LandSummaryModal`):**
  $$\text{landNetIncome} = \sum \text{netIncome}(\text{landTravels}) - \sum \text{amount}(\text{landExpenses})$$
- **Work Module (Non-Travel Daily Labor):**
  - For each `Work` session: $\text{sessionCost} = \text{work.wage} \times \text{work.attendance.length}$.
  - Per `WorkEmployee`: $\text{earnings} = \sum \{ w.\text{wage} \mid \text{empId} \in w.\text{attendance} \}$.
- **Loans & Linked Expenses:**
  - `remainingBalance = Math.max(0, totalAmount - totalPaidCurrent)`, `paid = remainingBalance <= 0`.
  - Adding a payment, usage, or renewal payment (`> 0`) automatically creates a linked `OtherExpense` (`relatedLoanId`) and deletes it if that entry or the loan is deleted.
  - Renewing a loan resets `totalPaidCurrent = 0`, `remainingBalance = totalAmount`, `paid = false`, clears `payments`, updates `dueDate`, and resets `usages` (adding a `Renewal Deduction` usage + expense if `renewalPaymentAmount > 0`).
- **Budgeting:**
  - `totalUsed = sum(budgetUsages where budgetId === budget.id)`, `remaining = budget.amount - totalUsed`, `usagePercentage = (totalUsed / budget.amount) * 100`.
- **Company Store (Box vs. Piece Selling):**
  - If `item.allowPieceSale` is enabled (`piecesPerUnit > 1` and `piecePrice !== undefined`):
    - Customers can buy by **main unit** (e.g. `box` at `item.price`, deducting `quantity`) OR by **piece** (e.g. `pc` at `item.piecePrice`, deducting `quantity / piecesPerUnit` from `item.stock`).
    - Both unit types can appear in the same cart (keyed by `${item.id}_${unitType}`).
    - Deleting a purchase restores `item.stockDeducted ?? item.quantity` aggregated per `itemId`.
- **Driver Expense PDF Report Special Rule (`pdfGenerator`):**
  - Groups travels by driver; if `driverName.toLowerCase().includes('mac')`, excludes `Gas` travel expenses and adds `Trucking = tons * customTruckingRate` (default `₱150/ton`) + `Driver Tips`.

---

## 7. Mobile Navigation & Screen-by-Screen Feature Specification

Organize the app cleanly for thumb-friendly mobile navigation:
- **Bottom Tab Bar (5 primary destinations):**
  1. **Dashboard** (`Overview` + `Calendar` tabs)
  2. **Groups** (Groups + Quick Travel Entry + Travel History + Group Summary)
  3. **Summaries** (`Employee`, `Group`, `Land` tabs + Filters + Exports)
  4. **Store** (`Sales POS`, `Inventory`, `History`, `Accounts`) *(Default home for `store_owner`)*
  5. **More (Drawer / Grid Menu)** → All remaining modules & settings
- **Global Top Bar:** Active Farm Switcher dropdown (with Create/Delete Farm for admins) + Offline/Sync status indicator.
- **Floating Action Button:** **JFarm AI Assistant** (accessible across screens, respecting role permissions).

### Required Screens & Modals
1. **Authentication (`Login`)**: Firebase email/password login, persistent session.
2. **Dashboard**:
   - **Overview tab:** Working Period/Year filter (`All Time`, `This Month`, `Last 30 Days`, `Year YYYY`), 5 KPI cards (`Total Revenue` + sparkline, `Net Income` + margin %, `Total Tonnage` + trips, `Unpaid Debt`, `Employees`), `Financial Analytics` (`Daily` / `Cumulative` toggle + scrub/zoom), `Daily Production`, `Debt Overview`, `Travels by Destination` & `Travels by Land` donuts, `Top Groups (Tons)`, `Expense Structure`, `Employee Financials` (sort + Top 10 / All), and searchable `Recent Travel Records` (tap opens `TravelDetailsModal`).
   - **Calendar tab:** Monthly/agenda calendar showing Travels and Loan due dates; tapping a trip opens `CalendarEventModal` (with inline edit mode for admins: bags, sugarcane price, molasses, molasses price, ticket, ticket owner, tons — rendering `0` values cleanly inside styled cards, never raw `00`).
3. **Employees**: CRUD employees (`Staff`, `Driver`, `Resigned`), search, filter.
4. **Groups & Travel Entry (Field Workflow)**:
   - List groups (sortable by Name, Wage Rate, Travels, Members; searchable), Create/Edit/Delete group (auto-appending `Mon - Sun` GMT+8 date range on new group).
   - **Add / Edit Travel Modal:** Custom searchable bottom-sheet pickers for Land, Plate, Destination, Driver, Ticket Owner, and Expense types (`Edi`, `Jeep`, `Meryenda`, `Gas`, `Others`), numeric fields with `0` select-on-focus, **Check All / Uncheck All** attendance checklist, reminder notes.
   - **Travel History Modal:** Searchable trip cards with `Summary`, `Edit`, and `Delete`. **UX Rule:** Editing, saving, canceling, or deleting a travel **keeps the Travel History modal open** at the same scroll position.
   - **Group Summary Modal:** `Employee Summary` (staff earnings + tap-through per-trip attendance/wage) & `Travel Summary` (net income, income/expense breakdown + tap-through per-travel computation).
5. **Drivers**: Register drivers linked to `Employee` records, set base wage, open `DriverHistoryModal` (Trips, Tons, Gross Income, Total Tips, Wage Left per trip).
6. **Debts** *(Admin)*: List employees with net unpaid debt, open `DebtModal` to add debt or payment, toggle paid status, delete entries.
7. **Lands, Plates, Destinations** *(Admin for edits)*:
   - `Lands`: Register lands (size, rent duration/cost/years), `LandExpensesManagerModal`, `LandSummaryModal` (Net Income minus Land Expenses).
   - `Plates` & `Destinations` (including destination tag color).
8. **Summaries**:
   - Segmented tabs: `Employee Summary`, `Group Summary`, `Land Summary`.
   - `GroupTravelFilter` (hierarchical Group -> Travels multi-select with `"Select Newest"` shortcut and `"Reset"`), plus Land-tab filters (`Land`, `Destination`, `Driver`, `Ticket Owner`) and search.
   - Tap employee row → `EmployeeSalaryModal` (`Salary`, `Debts`, `Payments` breakdown).
   - Tap travel row → `TravelDetailsModal` (Income breakdown, Expenses breakdown with `Additional Pot Money` always labeled even when `₱0.00`, Attendance).
   - **Exports (Share Sheet on mobile):**
     - Employee tab: **Attendance Excel (`.xlsx`)** with 1-based numbered employee names (`1. Alvin`), live Excel formulas (`ROUND((TONS*WAGE+ADD_POT)/STAFF_COUNT, 2)`), `GROUP WAGE`, `ADD'L POT`, `DIVIDED POT`, `TONS`, `DESTINATION`, `LAND`, `DRIVER`, `OWNER`, `GLOBAL SUMMARY`; **Attendance Landscape PDF**, **Attendance Portrait PDF**, **Data Snapshot JSON**, **Summary Snapshot PNG**.
     - Land tab: **Land Report Word (`.docx`)**, **Driver & Trucking Report PDF** (via `ReportGenerationModal` custom rates), **Summary Snapshot PNG**.
     - Group tab: **Summary Snapshot PNG**.
9. **Expenses, Loans, Budgeting** *(Admin)*:
   - `Expenses`: General operational expenses CRUD + search.
   - `Loans`: Active/Paid tabs, Loan details modal (Payments, Usages, linked expenses), Loan Renewal, Loan Export.
   - `Budgeting`: Create/Edit budgets, track `BudgetUsage`, close budget with surplus.
10. **Company Store** *(Admin & Store Owner)*:
    - **Sales (POS):** Search & category pills, product grid with quick **`+ Box`** / **`+ Piece`** buttons when `allowPieceSale` is enabled, customer picker (`Me (Owner)`, `Work Purpose`, `Other / Guest`, `Employees`), editable cart quantities, `Charge (Debt)` vs `Paid Now`, atomic stock deduction.
    - **Inventory:** Search, Add/Edit items (including `allowPieceSale`, `unitName`, `piecesPerUnit`, `piecePrice`), Add Stock by boxes or pieces, display both boxes & total pieces.
    - **History:** Filter (`All` / `Unpaid` / `Paid`), search customer/item, edit customer/date, delete purchase (restores exact `stockDeducted`).
    - **Accounts (`EmployeeSummaryTab`):** Multi-select accounts, `Unpaid` / `Paid` filter, `Select All` transactions, `Pay Selected` / `Pay All`, `Mark Paid` / `Mark Unpaid`, thermal receipt PDF (`58mm` / `80mm`), `ReceiptHistoryModal`.
11. **Work** *(Admin)*: Daily non-travel labor (`Work` + `WorkEmployee`), `Works` / `Employees` / `Summary` tabs, `WorkPeriodFilter`, Excel attendance export.
12. **Calculator, Combine, Word Converter** *(Admin)*:
    - `Calculator`: Sugarcane + Molasses receipt calculator, saved history, printable/shareable receipt image.
    - `Combine`: Merge two JSON data snapshots with smart name normalization & ID remapping, export combined Attendance PDF/Excel.
    - `Word Converter`: Camera/gallery image → Gemini table extraction → `.docx` export.
13. **Settings**: User Management (`UserManagementPanel` for Global Admin), Local JSON Backup/Restore, Google Drive Backup (OAuth), New Season Migration (`MigrateFarmModal`), Reset Farm Database.

---

## 8. Mobile-Specific Enhancements to Include

1. **Offline-First Field Mode:** Enable Firestore persistence (`persistentLocalCache`) with a subtle `"Offline — changes queued"` banner when connectivity drops in the field.
2. **Camera-Assisted Entry (Optional / Safe):** Use `expo-image-picker` on the Travel modal or Word Converter to photograph weighbridge tickets or receipts, send to the Gemini backend proxy, and **pre-fill form fields for human review** (never auto-save without confirmation).
3. **Native Share & Print:** Replace browser `<a download>` calls with `expo-file-system` + `expo-sharing` so `.xlsx`, `.pdf`, `.docx`, `.png`, and `.json` exports open natively in WhatsApp/Messenger/Files/Print.
4. **Haptic & Touch Ergonomics:** Large stepper buttons for cart/quantities, bottom-sheet searchable pickers instead of native dropdowns, and sticky Checkout / Save bars above the keyboard (`KeyboardAvoidingView`).

---

## 9. Phased Implementation Plan

1. **Phase 1 — Core Foundation:** Expo + TypeScript setup, Firebase Auth & Firestore persistence, `FarmContext` + RBAC, Sage design tokens, and shared `AnalyticsEngine` (verified with unit tests against all wage/profit formulas).
2. **Phase 2 — Field Operations:** Dashboard (`Overview` + `Calendar`), `Groups` + `TravelModal` + `TravelListModal` + `TravelSummaryModal`, `Employees`, `Drivers`, `Lands`, `Plates`, `Destinations`.
3. **Phase 3 — Financials & Store:** `Debts`, `Expenses`, `Loans`, `Budgeting`, `Work`, and `Store` (including per-piece/box selling & thermal PDF receipts).
4. **Phase 4 — Reporting, Utilities & AI:** `Summaries` + `.xlsx`/`.pdf`/`.docx`/`.json` share exports, `Calculator`, `Combine`, `Settings` (Backup/Restore/New Season/Users), and secure Cloud Function proxy for `JFarm AI` & receipt/ticket OCR.
