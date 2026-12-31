# JFarm Windows Desktop App — Full Specification & Development Prompt (Tauri v2 + SQLite)

Use this prompt to build a complete, offline-first **Windows Desktop Application** version of **JFarm (Sugarcane Farm & Operations Management System)** using **Tauri v2**, **Native SQLite**, **React 19**, **TypeScript**, **Vite**, and **Tailwind CSS**.

---

## 1. Role & Architecture Directive

Act as a **Senior Full-Stack Desktop Engineer (Tauri v2 / Rust / SQLite)** and **React/TypeScript UI Architect**. Build **JFarm Desktop** as a native Windows 10/11 application (`.msi` and `.exe` NSIS installers) with **zero loss of features, computations, exports, or visual polish** compared to the web application.

### Core Tech Stack
- **Desktop Runtime:** Tauri v2 (`src-tauri/`)
  - `tauri-plugin-sql` (with `sqlite` feature) pointing to `sqlite:jfarm.db` in the Windows AppData directory (`%APPDATA%\com.jfarm.desktop\jfarm.db`).
  - `tauri-plugin-dialog` & `tauri-plugin-fs` for native Windows **Save As** / **Open File** dialogs (Excel, PDF, Word, PNG, JSON, CSV, and `.sqlite` database import/export).
  - Custom Rust Tauri commands (if needed) for atomic `.sqlite` file backup/restore and environment/API-key storage.
- **Frontend:** React 19 + TypeScript + Vite + `react-router-dom` (HashRouter or BrowserRouter).
- **Styling:** Tailwind CSS (installed as a PostCSS/Vite plugin—**never** use CDN Tailwind in production) with custom `sage` palette and `Inter` font.
- **Charts & Calendar:** `recharts`, `react-big-calendar` + `date-fns`, `lucide-react`.
- **Exports & Printing:** `exceljs`, `jspdf`, `html2canvas`, `docx`, `file-saver` (or Tauri `fs.writeFile` + `dialog.save`).
- **AI Features (Optional / Online-capable):** `@google/genai` (`gemini-2.5-flash`) for the floating **JFarm AI Assistant** and **Image-to-Word Table Converter** (`react-markdown` + `remark-gfm`). Gracefully inform the user if offline or API key is not configured.

---

## 2. Visual Design System & Windows Desktop UX

### Color Palette (`tailwind.config`)
- `sage-50`: `#F1F3E0` (App background)
- `sage-100`: `#E5ECD0`
- `sage-200`: `#D2DCB6`
- `sage-300`: `#B9CCAE`
- `sage-400`: `#A1BC98`
- `sage-500`: `#8CA285`
- `sage-600`: `#778873` (Primary accent)
- `sage-700`: `#5F6D5C`
- `sage-800`: `#485246`
- `sage-900`: `#30372F`
- Accent colors: `emerald-600/700/800` for primary actions/gradients, `rose-600` / `red-600` for debts/alerts, `amber-500/600` for warnings/pending, `blue-600` for drivers/payments.

### Modal Design Standard (Cohesive Emerald-Sage Theme)
Every modal across the app must use:
- **Overlay:** `fixed inset-0 bg-sage-950/45 z-50 flex items-center justify-center p-4 backdrop-blur-xs`
- **Container:** `bg-white rounded-2xl shadow-2xl border border-sage-200/80 overflow-hidden`
- **Header:** `bg-gradient-to-r from-sage-700 via-sage-700 to-emerald-800 px-6 py-4 flex justify-between items-center shrink-0`
  - Left icon badge: `w-9 h-9 rounded-xl bg-white/15 border border-white/20 text-white flex items-center justify-center`
  - Title: `text-white font-bold text-lg tracking-tight`, Subtitle: `text-sage-200 text-xs`
  - Close button: `p-1.5 rounded-xl text-sage-200 hover:text-white hover:bg-white/15 transition-colors`
- **Footer:** `bg-sage-50/80 px-6 py-4 border-t border-sage-100`

### Desktop Window & File UX
- Default Tauri window: `1280×800` (minimum `1024×680`), resizable, centered on launch, title `JFARM Management System`.
- All inputs and select boxes use modern custom styling (no raw browser-default select look).
- All employee lists (Employees, Debts, Summaries, Work, etc.) sort **alphabetically**, with **Resigned** employees always placed at the bottom (alphabetically among themselves).

---

## 3. Native SQLite Schema & Data Scoping

### Core Tables
```sql
CREATE TABLE IF NOT EXISTS users (
  uid TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password TEXT NOT NULL,
  displayName TEXT,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS farms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS userFarmAccess (
  id TEXT PRIMARY KEY,
  userId TEXT NOT NULL,
  email TEXT,
  farmId TEXT NOT NULL, -- Specific farm ID or 'ROOT' for global admin
  role TEXT NOT NULL,   -- 'admin' | 'viewer' | 'store_owner'
  createdAt TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS records (
  id TEXT PRIMARY KEY,
  collection TEXT NOT NULL, -- e.g. 'farms/{farmId}/travels' or 'auditLogs'
  data TEXT NOT NULL,       -- JSON payload
  createdAt TEXT NOT NULL,
  updatedAt TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_records_collection ON records(collection);
```

### Default Seeding (On First Launch)
- Seed default admin account: `email = "admin@gmail.com"`, `password = "admin"`, `uid = "sqlite-admin-1"`.
- Seed default farm: `id = "default-farm-1"`, `name = "Main Farm"`.
- Seed ROOT admin access: `userId = "sqlite-admin-1"`, `farmId = "ROOT"`, `role = "admin"`.

### Reactive Subscription Layer
- Implement a `DataService<T>` (mirroring `FirestoreService<T>`) backed by Tauri SQLite.
- Maintain an in-memory collection listener registry (`subscribeCollection(collectionPath, callback)` and `notifyCollection(collectionPath)`) so every `add`, `update`, `delete`, `restore`, or `reset` immediately updates React state across all open components.
- Every mutation (`create`, `update`, `delete`, `restore`, `reset`, `migrate`, `access`, `auth`) automatically writes an `AuditLog` entry to the `auditLogs` collection with before/after field diffs (`changes: Record<string, { from, to }>`).

### All 20 Farm-Scoped Collections (`farms/{farmId}/{collection}`) + Global Collections
1. `employees`: `{ id, name, type }` (`'Staff' | 'Driver' | 'Resigned'` etc.)
2. `groups`: `{ id, name, wage, employees: string[], created_at }`
3. `travels`: `{ id, name, date, land, driver, driverTip, plateNumber, destination, ticket, ticketOwner, tons, bags, sugarcane_price, molasses, molasses_price, groupId, pstc, attendance: { employeeId, present }[], expenses: { id?, name, amount }[], reminder, additionalPotMoney, wage }`
4. `lands`: `{ id, name, isRent?, rentDuration?, rentCost?, rentYears?, size? }`
5. `plates`: `{ id, name }`
6. `destinations`: `{ id, name, color }`
7. `drivers`: `{ id, employeeId, wage? }`
8. `debts`: `{ id, employeeId, amount, description, paid, date, type?: 'debt' | 'payment' }`
9. `expenses` (`OtherExpense`): `{ id, name, description, amount, date }`
10. `landExpenses`: `{ id, landId, name, description, amount, date }`
11. `loans`: `{ id, description, loanDate, dueDate, totalAmount, remainingBalance, totalPaidCurrent, totalPaidLifetime, paid, payments?, renewals?, paymentHistory?, usages?, isArchived?, createdAt, updatedAt }`
12. `computations` (`CalculatorComputation`): `{ id, receiptTitle, signatureName, sugarcaneEntries: { id, price, bags }[], molassesEntries: { id, price, kilos }[], totalSugarcane, totalMolasses, grandTotal, createdAt }`
13. `works` (`Work` / "Araw"): `{ id, type, wage, landId?, notes?, attendance: { employeeId, status?: 'full' | 'half' }[], date, createdAt }`
14. `workEmployees`: `{ id, name, type: 'regular' | 'irregular' | 'resign' }`
15. `storeItems`: `{ id, name, description?, price, stock?, category?, allowPieceSale?, unitName?, piecesPerUnit?, piecePrice? }`
16. `storePurchases`: `{ id, employeeId, employeeName, buyerType?: 'employee' | 'owner' | 'work' | 'other', items: { itemId, name, quantity, priceAtPurchase, unitType?: 'unit' | 'piece', unitLabel?, stockDeducted? }[], totalAmount, isPaid, date, createdAt }`
17. `storeReceipts`: `{ id, receiptNumber, date, employeeIds, employeeNames, totalAmount, transactionIds, itemsSnapshot: { name, quantity, amount }[], createdAt }`
18. `budgets`: `{ id, name?, amount, startDate, endDate, createdAt, isClosed?, surplus? }`
19. `budgetUsages`: `{ id, budgetId, description, amount, usageDate, createdAt }`
20. `auditLogs` (global): `{ id, action, entity, collection, recordId?, summary, userId, userEmail, farmId, timestamp, changes?, metadata? }`

---

## 4. Authentication, Roles & Navigation

### Login & Session
- Email + Password login screen (`Login.tsx`) authenticating against the SQLite `users` table; persists active `uid` in `localStorage` (`jfarm_sqlite_session_uid`) so reopening the desktop app keeps the user signed in until Logout.
- Role-based access computed from `userFarmAccess`:
  - `admin` (`ROOT` or farm-level `admin`): full view, create, edit, delete, Settings Danger Zone, User Management, Audit Trail.
  - `viewer`: read-only access (read-only banner on Dashboard; create/edit/delete buttons hidden; admin routes blocked).
  - `store_owner`: restricted strictly to **Employees** and **Store**; auto-redirects `/` to `/store`.

### Sidebar & Header
- Collapsible sidebar with:
  - **Farm Switcher** dropdown (`activeFarmId` persisted), plus Admin **Create Farm** (`CreateFarmModal`) and **Delete Farm** (`DeleteConfirmationModal`).
  - **Navigation Menu** (place **Audit** directly above **Store**):
    - Dashboard (`/`), Employees (`/employees`), Groups (`/groups`), Drivers (`/drivers`), Debts (`/debts`), Lands (`/lands`), Plates (`/plates`), Destinations (`/destinations`), Expenses (`/expenses`), Loans (`/loans`), Budgeting (`/budgeting`), Work (`/work`), Audit (`/audit`), Store (`/store`), Calculator (`/calculator`), Summaries (`/summaries`), Calendar (`/calendar`), Combine (`/combine`), Word Converter (`/word-converter`), Settings (`/settings`).
  - **Database Status Badge** (`Local SQLite`) & **Logout** button.

---

## 5. Core Business Logic & Mathematical Formulas (Exact)

All currency values use **Philippine Peso (`₱`)** formatted to 2 decimal places.

### 5.1 Travel Financials (`AnalyticsEngine.calculateTravelFinancials`)
- `sugarIncome = (travel.sugarcane_price || 0) * (travel.bags || 0)`
- `molassesIncome = (travel.molasses_price || 0) * (travel.molasses || 0)`
- `totalIncome = sugarIncome + molassesIncome`
- `wageRate = travel.wage !== undefined ? travel.wage : (group?.wage || 0)` (preserves historical wage rate if group wage changes later)
- `wageExpense = ((travel.tons || 0) * wageRate) + (travel.additionalPotMoney || 0)`
- `driverCost = Math.max(driverRec?.wage || 0, travel.driverTip || 0)`
  - `driverWageLeft = Math.max(0, driverBaseWage - driverTip)`
- `otherExpenses = sum(travel.expenses[].amount)`
- `totalExpenses = wageExpense + driverCost + otherExpenses`
- `netIncome = totalIncome - totalExpenses`
- `profitMarginPct = totalRevenue > 0 ? (netIncome / totalRevenue) * 100 : 0`
- `totalGainLoss = sum((bags - tons) * sugarcane_price)`
- `avgSugarPrice`: Weighted average `totalSugarIncome / totalBags` (fallback to arithmetic mean of `sugarcane_price` if `totalBags === 0`), computed **overall** and **per destination**.

### 5.2 Employee Wage Computation
- **Staff Share per Travel:**
  - `presentStaffCount` = count of `attendance` entries where `present === true` and `employee.type === 'Staff'`.
  - `pot = ((travel.tons || 0) * wageRate) + (travel.additionalPotMoney || 0)`
  - `employeeWage = presentStaffCount > 0 ? pot / presentStaffCount : 0`
- **Driver Earnings:**
  - Gross Earnings: `driver.wage * tripCount`
  - Net Wage Left (`getDriverNetWage`): `(driver.wage * tripCount) - sum(travel.driverTip)`
- **Days Absent:** Count of group travels where a non-Driver employee was not marked `present`.

### 5.3 Debts & Payments Ledger
- `unpaidDebts = sum(amount where employeeId === id && type !== 'payment' && !paid)`
- `payments = sum(amount where employeeId === id && type === 'payment')`
- `balance = unpaidDebts - payments`
  - `balance > 0`: Employee owes debt.
  - `balance < 0`: **"To Give"** (credit owed to employee).
  - `balance === 0`: Cleared.
- `netLedger = totalOutstandingDebt - totalPayableCredits`.

### 5.4 Work ("Araw") Daily Labor (Separate from Travel & Summaries)
- Completely separate from `travels` and `Summaries`: uses `Work` and `WorkEmployee`.
- Fixed daily wage per `Work` session (`work.wage`), **not** multiplied by tons.
- Attendance status per worker:
  - `'full'` (default): `1.0` day = `work.wage`
  - `'half'`: `0.5` day = `work.wage / 2`
- `totalPayout = (fullCount * wage) + (halfCount * (wage / 2))`.

### 5.5 Store POS & Stock Deduction
- Main unit price (`item.price`, e.g., per box) and optional piece sale (`allowPieceSale`, `unitName`, `piecesPerUnit`, `piecePrice`).
- **Piece Sale Stock Deduction:** `stockDeducted = Number((quantity / piecesPerUnit).toFixed(4))`
- **Unit Sale Stock Deduction:** `stockDeducted = quantity`
- Aggregate deductions per `itemId` on checkout and subtract from `StoreItem.stock`.
- Deleting a `StorePurchase` restores `stockDeducted ?? quantity` back to `StoreItem.stock`.

### 5.6 Loans & Budgeting
- **Loans:** `percentPaid = Math.round((totalPaidLifetime / totalAmount) * 100)`. Supports partial/full payments (with optional linked `OtherExpense`), usages (`LoanUsage`), and renewals (`LoanRenewal` archiving current payments into `PaymentCycle` and setting a new due date).
- **Budgets:** `totalUsed = sum(budgetUsages)`, `remaining = amount - totalUsed`, `usagePercentage = (totalUsed / amount) * 100`. Closing a budget records `surplus = remaining` and `isClosed = true`.

### 5.7 Calculator
- `totalSugarcane = sum(bags * price)`
- `totalMolasses = sum(kilos * price)`
- `grandTotal = totalSugarcane + totalMolasses`

---

## 6. Complete Page-by-Page Feature Specifications

### 1. Dashboard (`pages/Dashboard.tsx`)
- **Tabs:** `Overview` and `Calendar` (embeds Calendar view).
- **Period Filter:** `All Time`, `This Month`, `Last 30 Days`, and dynamic `Year: YYYY` options derived from travels.
- **5-Card KPI Strip:** Total Revenue (with sparkline), Net Income + Margin %, Total Tonnage + Trip Count, Unpaid Debt + Active/Paid counts, Employees + Active Groups.
- **Charts (`recharts`):** `RevenueChart` (Income vs Expense vs Profit), `DailyTonnageChart`, `DebtStatusCard`, `DistributionChart` (Destinations & Lands), `GroupProductivityChart` (Top 5 groups by tons), `ExpenseStructureChart`, `EmployeePerformanceChart`.
- **Recent Travels Table:** Sorted newest first; clicking any row opens `TravelDetailsModal` (with Attended & Absent tabs).

### 2. Employees (`pages/Employees.tsx`)
- Cards / Table toggle, 4 KPI cards (Total, Staff, Drivers, Resigned), Role filter pills (`all`, `Staff`, `Driver`, `Resigned` with counts), search, sortable table (`name`, `type`—Resigned always last alphabetically), pagination (12/page), `EmployeeModal` (Add/Edit), `DeleteConfirmationModal`.

### 3. Groups (`pages/Groups.tsx`)
- Cards / Table toggle, 3 KPI cards (Total Groups, Total Travels, Avg Wage Rate), search, sortable table (`name`, `wage`, `travels`, `members`), pagination (10/page).
- **Quick Log Travel** button (opens `TravelModal` directly if 1 group exists, else opens Quick Log Group Picker sorted by latest travel/creation date).
- `GroupModal` (Add/Edit group & crew), `TravelListModal` (group travel history + add/edit/delete travels), `TravelModal` (Add/Edit travel with **"Copy Last Trip"** button, route presets from recent travels, always-open optional details section, attendance checklist, dynamic expenses list).

### 4. Drivers (`pages/Drivers.tsx`)
- Cards / Table toggle, 4 KPI cards (Total Drivers, Total Travels, Total Tonnage, Avg Base Wage), search, sortable table (`name`, `wage`—resigned last), pagination (12/page).
- `DriverModal` (link employee + base wage), `DriverHistoryModal` (4 summary cards: Trips & Tons, Gross Income, Total Tips, Wage Left; paginated trip list 5/page).

### 5. Debts (`pages/Debts.tsx`)
- Cards / Table toggle, 4 KPI cards (Total Outstanding Debt, To Give Credits, Net Ledger, Cleared Accounts).
- Status filter pills (`all`, `debt`, `credit` ["To Give"], `clear`), search, sortable table (`name`, `type`, `debt`), pagination (12/page).
- Interactive **Top Active Balances** horizontal bar strip (top 6 non-zero balances, clickable to open ledger).
- **Record Debt / Payment** quick employee picker + `DebtModal` (add debt or payment, toggle paid status, delete entry).

### 6. Lands (`pages/Lands.tsx`)
- Cards / Table toggle, 4 KPI cards (Total Lands, Rented, Owned/Standard, Total Tonnage), tenure filter pills (`all`, `owned`, `rented`), search, sortable table, pagination (12/page).
- `LandModal` (name, size in hectares, rent toggle + duration, cost, years), `LandExpensesManagerModal` (add/edit/delete land-specific expenses), `LandSummaryModal`.

### 7. Plates (`pages/Plates.tsx`) & 8. Destinations (`pages/Destinations.tsx`)
- Cards / Table toggle, 4 KPI cards each, search, sortable table, pagination (12/page), CRUD modals (`PlateModal`, `DestinationModal` with color picker).

### 9. Expenses (`pages/Expenses.tsx`)
- Table view, search by name/description, entries-per-page selector (10, 25, 50) + pagination, `ExpenseModal` (Add/Edit), `DeleteConfirmationModal`.

### 10. Loans (`pages/Loans.tsx`)
- Tabs (`Active Loans`, `Paid History`), 3 summary KPI cards (Total Loans, Active Loans, Total Active Balance).
- Loan cards with progress bar, due date, Total, Paid (All), Balance.
- `LoanModal`, `LoanDetailsModal` (payments + usages + cycle history), `LoanRenewalModal`, `LoanExportModal` (download report).

### 11. Budgeting (`pages/Budgeting.tsx`)
- 4 summary KPI cards (Total Allocated, Total Used, Total Remaining, Total Surplus), search, pagination (10/page).
- Budget cards with status badge (`Closed`, `Zero Balance`, `Active`), date range, usage count, progress bar.
- `CreateBudgetModal`, `BudgetDetailsModal` (edit/close budget, add/delete `BudgetUsage`).

### 12. Work / "Araw" (`pages/Work.tsx`)
- URL-synced tabs (`works`, `employees`, `summary` via `?tab=`), Cards / Table toggle, 4 KPI cards (Work Sessions, Active Crew, Total Wages Paid, Avg Daily Rate), search, pagination (12/page).
- `WorkModal` (date, type, fixed wage, optional land, notes, Full/Half day toggles per worker), `WorkEmployeeModal` (`regular` / `irregular` / `resign`).
- Summary tab: `WorkPeriodFilter` (multi-select work sessions) + **Excel (`.xlsx`) Attendance Export** (Employee Name, Type, Days Worked, Total Earnings, Grand Total).

### 13. Audit Trail (`pages/Audit.tsx`)
- Placed above Store in Sidebar.
- 4 KPI cards (Logged Events, Created, Updated, Deleted/Reset).
- Action pills (`all`, `create`, `update`, `delete`, `system`), Module dropdown, Date range dropdown (`all`, `today`, `7d`, `30d`), search across summary/entity/userEmail/recordId/changes, pagination (25/page).
- Expandable `<details>` rows showing Record ID, Before/After diff table, and metadata.
- **CSV Export** (`JFarm_Audit_YYYY-MM-DD.csv`).

### 14. Store (`pages/Store.tsx` + `components/store/*`)
- **4 Tabs:**
  1. `SalesTab` (POS): Product search, category pills, paginated grid (15/page), dual `+ Unit` & `+ Piece` buttons when `allowPieceSale` is enabled; Order Cart with Buyer Type (`employee`, `owner`, `work`, `other` custom name), `+/-` & numeric qty input, `Charge (Debt)` vs `Paid Now` toggle, Checkout.
  2. `InventoryTab`: Searchable paginated table (10/page) showing unit & piece prices and stock in units + pieces; `StoreItemModal` (including optional piece-sale fields) and `AddStockModal` (add stock in units or pieces).
  3. `HistoryTab`: Searchable, status-filtered (`all`, `unpaid`, `paid`), paginated (10/page) purchase table; `EditPurchaseModal`; deleting a purchase restores stock automatically.
  4. `EmployeeSummaryTab` (Accounts): Split-pane ledger. Multi-select accounts on left; combined `unpaid` / `paid` transactions on right (6/page), Select All, individual Mark Paid/Unpaid, batch **Pay All / Pay Selected**, **58mm or 80mm Thermal Receipt PDF** export (auto-saves `StoreReceipt`), and `ReceiptHistoryModal`.

### 15. Calculator (`pages/Calculator.tsx`)
- Two tabs: `Calculator` and `History` (paginated 10/page, newest first).
- Inputs for `receiptTitle`, `signatureName`, dynamic Sugarcane (`price × bags`) and Molasses (`price × kilos`) rows.
- Saves computation to SQLite and exports a **48mm (384px) Thermal Receipt PNG** via `html2canvas`.

### 16. Summaries (`pages/Summaries.tsx`)
- **3 Tabs:** `Employee Summary`, `Group Summary`, `Land Summary`.
- **Filters:** `GroupTravelFilter` (hierarchical Group → Travel multi-select, "Select Newest", "Reset to All"), plus 4 `MultiSelectDropdown` filters on Land Summary (`Land`, `Destination`, `Driver`, `Owner`), search, pagination.
- **Interactive Modals:**
  - Clicking an Employee row opens `EmployeeSalaryModal` (3 tabs: `Salary`, `Debts`, `Payments`, 10/page).
  - Clicking a Travel row opens `TravelDetailsModal` (Net Profit, Income/Expense breakdown, **Attended** & **Absent** tabs).
  - `ReportGenerationModal` (prompts custom trucking & wage rates for Driver PDF).
- **All 8 Exports:**
  1. **Attendance Sheet (`.xlsx`)**: Dynamic Excel formulas (`ROUND`, `SUM`), group wage, add'l pot, divided pot, tons, destination, land, driver, owner, global summary, reminders, and spacing below each employee for handwritten notes.
  2. **Attendance with Debt (`.xlsx`)**: Adds `Unpaid Debt` & `Net Pay` columns linked to a second **`Debt & Payments`** tab (itemized debts with names & dates, payments with dates, `SUMIF` totals, print-friendly formatting, plus an embedded **2-D Horizontal Clustered Bar Chart** "Net Balance by Employee" sorted descending with positive red/negative teal styling).
  3. **Attendance Landscape (`.pdf`)**: `AttendancePrintTemplateHorizontal` via `html2canvas` + `jsPDF`.
  4. **Attendance Portrait (`.pdf`)**: `AttendancePrintTemplatePortrait` via `html2canvas` + `jsPDF`.
  5. **Data Snapshot (`.json`)**: Filtered travels + employees, groups, lands, destinations.
  6. **Land Report (`.docx`)**: `docx` report with per-land tables & automated profitability/truck-efficiency insights.
  7. **Driver & Trucking Report (`.pdf`)**: `jsPDF` report with custom rates.
  8. **Summary Snapshot (`.png`)**: `GeneralPrintTemplate` (with Recharts bar chart) via `html2canvas`.

### 17. Calendar (`pages/Calendar.tsx`)
- Left sidebar: Active Farm name, selected date, `TODAY` + Prev/Next month navigation, event filter checklist (`Travels`, `Active Loans`, `Paid Loans` with counts), Selected Day Agenda list.
- Right panel: `react-big-calendar` (`month`, `week`, `day` views via `CustomToolbar`), cell event counter badges, color-coded event pills.
- Modals: `CalendarEventModal` (travel details) & `LoanDetailsModal` (read-only loan details).

### 18. Combine (`pages/Combine.tsx`)
- Upload 2 `JFarm_Data_Snapshot` JSON files, smartly normalize names & wages to deduplicate/remap Employees, Groups, Lands, Destinations, and Travels by ID, preview via `AttendancePrintTemplate`, and export **Landscape PDF**, **Portrait PDF**, and **Excel (`.xlsx`)**.

### 19. Word Converter (`pages/WordConverter.tsx`)
- Upload JPG/PNG image of a table, extract structured 2D cells + styling (bold, fill, text color, alignment) via Gemini (`gemini-2.5-flash`), preview HTML table, and export as a **Letter Landscape `.docx`**.

### 20. Settings (`pages/Settings.tsx`)
- Active Scope badge (farm name + total record count).
- **SQLite Database Management:** **Export `.sqlite`** (save live `jfarm.db` via native Save dialog) and **Import `.sqlite`** (load a `.sqlite` file, validate schema, replace & reload).
- **Backup & Recovery:** Local JSON Backup & Restore (all 20 collections including `auditLogs`, `works`, `workEmployees`), plus optional Google Drive Backup.
- **Season Lifecycle:** **Create Next Season Farm** (`MigrateFarmModal` to carry over employees, groups, lands, plates, destinations, drivers, etc. to a new farm).
- **Admin User Management:** `UserManagementPanel` (create/manage SQLite users & assign `admin` / `viewer` / `store_owner` roles per farm or `ROOT`).
- **Danger Zone (Admin only):** Reset Database Records (clears all 20 collections in active scope) & Delete Active Farm.

### 21. Floating AI Assistant (`components/Assistant.tsx`)
- Bottom-right floating chat window using `gemini-2.5-flash`.
- Injects real-time farm context: `AnalyticsEngine.getGlobalStats`, employee roles & wage rates, active unpaid debts, registered lands/plates/destinations, and the **last 100 travels** with PHP currency and exact Income/Expense/Net Profit formulas. Renders Markdown + GFM tables.

---

## 7. Implementation Checklist for Tauri v2 + SQLite

1. **Initialize Tauri v2** in the project (`npx tauri init` or create `src-tauri/` with `Cargo.toml`, `tauri.conf.json`, `capabilities/default.json`) with permissions for `sql:default`, `dialog:default`, and `fs:default`.
2. **Bundle Tailwind CSS locally** via `@tailwindcss/vite` or `tailwindcss` + `postcss` (remove CDN script from `index.html`).
3. **Implement `src/lib/tauriSqlite.ts`** using `@tauri-apps/plugin-sql` (`Database.load('sqlite:jfarm.db')`) with `ensureSchemaAndSeed()`, `queryRows()`, `executeSql()`, reactive collection listeners, and native `.sqlite` file export/import via Rust commands or `plugin-fs` + `plugin-dialog`.
4. **Create a unified `saveFile` helper** (`src/utils/desktopFileHelper.ts`) that uses `@tauri-apps/plugin-dialog` (`save`) + `@tauri-apps/plugin-fs` (`writeFile`) when running inside Tauri (`window.__TAURI_INTERNALS__`), with `file-saver` fallback for browser dev mode.
5. **Port all 20 pages, all modals, `AnalyticsEngine`, `calculations.ts`, Excel/PDF/Word/PNG generators, and `FarmContext`**, verifying every calculation and export on Windows.
6. **Build & Package:** Run `npm run build` and `npx tauri build` to produce the Windows `.msi` / `.exe` installer.
