# JFarm — Sugarcane Farm Management System

**JFarm** is a web application built with React, TypeScript, Vite, and Firebase for managing sugarcane farm operations, hauling logistics, crew payroll, debts, loans, store sales, budgeting, and real-time audit logging. It supports a **Multi-Farm Architecture** with isolated Firestore subcollections per farm and role-based access control (`admin`, `viewer`, `store_owner`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript (~5.8), Vite 6, React Router DOM 6
- **Styling & Icons:** Tailwind CSS (Sage Green theme), Lucide React
- **Backend & Auth:** Firebase 12 (Firestore real-time subscriptions & Firebase Authentication)
- **Hosting:** Firebase Hosting (`firebase.json` -> `dist/`)
- **Charts & Calendar:** Recharts, React Big Calendar (`date-fns` localizer)
- **Exports & Documents:**
  - **Excel (`exceljs` + `jszip`):** Multi-tab workbooks with dynamic formulas and native OOXML embedded charts
  - **PDF (`jspdf`):** Driver & summary reports
  - **Word (`docx` + `file-saver`):** Land reports & Word document conversion
  - **Image (`html2canvas`):** Printable receipt & computation snapshots
- **AI Assistant:** Google Gemini (`@google/genai` / `@google/generative-ai`)

---

## Core Architecture & Access Control

- **Multi-Farm Isolation:** Each farm stores its data under `farms/{farmId}/{collection}` (with root-level fallback), managed through [FarmContext.tsx](context/FarmContext.tsx) and [FirestoreService.ts](lib/FirestoreService.ts).
- **Role-Based Permissions (`userFarmAccess`):**
  - **Admin (`admin`):** Full read/write/delete access across all modules, User Access Management, Audit Trail, Database Reset, and Farm Deletion.
  - **Viewer (`viewer`):** Read-only access to non-restricted operational views (Dashboard, Employees, Groups, Drivers, Lands, Plates, Destinations, Summaries, Calendar).
  - **Store Owner (`store_owner`):** Dedicated access to the **Store** and **Employees** views.

---

## Pages & Features

### 1. Dashboard & Calendar (`/` & `/calendar`)
- **Overview Tab ([Dashboard.tsx](pages/Dashboard.tsx)):**
  - Period filter (`All Time`, `This Month`, `Last 30 Days`, or by Year).
  - 5 KPI cards: **Total Revenue**, **Net Income** (with profit margin %), **Total Tonnage** (with trip count), **Unpaid Debt**, and **Employees** (with active group count).
  - Charts ([DashboardWidgets.tsx](features/dashboard/DashboardWidgets.tsx)): Revenue vs. Expense Area Chart, Daily Tonnage, Debt Status, Destination & Land Distributions, Group Productivity, Expense Structure, Employee Earnings Performance, and Recent Travels table.
- **Calendar Tab ([Calendar.tsx](pages/Calendar.tsx)):**
  - Split-panel calendar with a left filter & selected-day schedule sidebar (`Travels`, `Active Loans`, `Paid Loans`) and `DAY | WEEK | MONTH` views with Month/Year selectors.
  - Clicking any travel or loan event opens its detail modal.

### 2. Operations & Asset Registries
- **Employees (`/employees`, [Employees.tsx](pages/Employees.tsx)):** Manage workers (`Staff`, `Driver`, `Resigned`, etc.) with search, sorting, and summary cards.
- **Groups (`/groups`, [Groups.tsx](pages/Groups.tsx)):** Manage labor gangs with per-ton wage rates and assigned members.
  - **Add/Edit Travel ([TravelModal.tsx](components/modals/TravelModal.tsx)):** Section jump navigation, **Copy Last Trip**, **Save & Add Another**, collapsible optional harvest fields (Molasses, Bags, Driver Tip, Notes), interactive Attendance switches, Trip Expenses, and a live `<output>` payout preview (`Staff`, `Wage Pot`, `Per Staff`, `Expenses`).
  - **Travel History ([TravelListModal.tsx](components/modals/TravelListModal.tsx)):** Search, `All / Today / Last 7 Days` filter pills, expandable trip cards showing attendance & expenses inline, Group Summary modal ([TravelSummaryModal.tsx](components/modals/TravelSummaryModal.tsx)), and persistent open state after edits/deletes.
- **Drivers (`/drivers`, [Drivers.tsx](pages/Drivers.tsx)):** Manage driver base wages and inspect trip history & driver wage computations (`DriverHistoryModal`).
- **Lands (`/lands`, [Lands.tsx](pages/Lands.tsx)):** Register source lands, track size and rental terms (`isRent`, duration, cost), manage per-land expenses (`LandExpensesManagerModal`), and view land summaries (`LandSummaryModal`).
- **Plates (`/plates`, [Plates.tsx](pages/Plates.tsx)):** Truck plate registry with per-plate trip counts.
- **Destinations (`/destinations`, [Destinations.tsx](pages/Destinations.tsx)):** Mill/delivery destinations with custom color tags and trip counts.

### 3. Finance, Payroll & Store
- **Debts (`/debts`, [Debts.tsx](pages/Debts.tsx)):** Track employee cash advances/debts and payments (`DebtModal`). Displays positive outstanding debt (`₱...`), payable credits (`To Give: ₱...` when payments exceed debts), or `No Debt`.
- **Expenses (`/expenses`, [Expenses.tsx](pages/Expenses.tsx)):** Log and categorize general farm expenses.
- **Loans (`/loans`, [Loans.tsx](pages/Loans.tsx)):** Full loan lifecycle ([loanService.ts](services/loanService.ts)) including partial payments, usage deductions, linked expense tracking, and loan renewal/rollover.
- **Budgeting (`/budgeting`, [Budgeting.tsx](pages/Budgeting.tsx)):** Create period budgets, track budget usages ([budgetService.ts](services/budgetService.ts)), and calculate closing surplus.
- **Work (`/work`, [Work.tsx](pages/Work.tsx)):** Track non-hauling daily labor (`regular` / `irregular` / `resign` work employees) and attendance-based wages.
- **Store (`/store`, [Store.tsx](pages/Store.tsx)):** Manage store inventory (`AddStockModal`, `StoreItemModal`), employee credit purchases (including per-piece/sub-unit sales such as individual cigarettes), receipt generation (`StoreReceipt`), and employee purchase summaries.

### 4. Summaries & Exports (`/summaries`, [Summaries.tsx](pages/Summaries.tsx))
Three summary views with shared filters (Date Range, Group, Land, Destination, Ticket Owner, Search):
- **Employee Summary:** Calculates staff wages, days worked, days absent, unpaid debts, and net pay.
  - **Attendance Sheet (`.xlsx`):** Numbered employee list, per-trip formula-driven earnings, pot money breakdown, tons, and global summary.
  - **Attendance with Debt (`.xlsx`):** Multi-tab print-optimized workbook:
    1. `Attendance` tab with `Unpaid Debt` and `Net Pay` columns linked cross-sheet.
    2. `Debt & Payments` tab with chronological debts & payments, per-employee net balance, a sorted `G2:H...` summary table, and an embedded native Excel 2-D horizontal clustered bar chart (`Net Balance by Employee`) positioned below the ledger.
  - Also supports horizontal/portrait print templates, JSON export, and attendance PDF/Word exports.
- **Group Summary & Land Summary:** Detailed trip financials, **Avg Sugar Price** card across all destinations, **Attended / Absent** tabbed `TravelDetailsModal`, Driver PDF reports, and Land Word (`.docx`) reports.

### 5. Audit Trail, Utilities & Settings
- **Audit (`/audit`, [Audit.tsx](pages/Audit.tsx)):** Real-time audit trail (placed above **Store** in the sidebar) powered by [auditService.ts](services/auditService.ts) and [FirestoreService.ts](lib/FirestoreService.ts). Captures creates, updates (with `Field | Before | After` diffs), deletes, loans, budgets, user access changes, season migrations, restores, and resets, with search, module/action/date filters, and CSV export.
- **Calculator (`/calculator`, [Calculator.tsx](pages/Calculator.tsx)):** Miller receipt and sugarcane/molasses computation utility with saved history and PNG export.
- **Combine (`/combine`, [Combine.tsx](pages/Combine.tsx)):** Multi-dataset aggregation and reporting utility.
- **Word Converter (`/word-converter`, [WordConverter.tsx](pages/WordConverter.tsx)):** Generate/convert formatted Word documents.
- **Settings (`/settings`, [Settings.tsx](pages/Settings.tsx)):**
  - **Backup & Recovery:** Upload JSON snapshots to Google Drive (via OAuth), download local JSON backups, and restore from `.json` files.
  - **Season Lifecycle:** Create a new season farm by migrating selected Lands, Employees, Groups, Plates, Drivers, Destinations, and Loans ([MigrateFarmModal.tsx](components/modals/MigrateFarmModal.tsx)).
  - **Admin User Access & Danger Zone:** Grant/revoke per-farm roles ([UserManagementPanel.tsx](components/UserManagementPanel.tsx)), reset database collections, or delete the active farm.
- **AI Assistant ([Assistant.tsx](components/Assistant.tsx)):** In-app Gemini-powered assistant for querying farm data.

---

## Core Wage & Financial Formulas

- **Staff Travel Wage (per present `Staff` member):**
  $$\text{Wage per Staff} = \frac{(\text{Tons} \times \text{Group/Travel Wage Rate}) + \text{Additional Pot Money}}{\text{Present Staff Count}}$$
- **Driver Wage Left:**
  $$\text{Driver Wage Left} = \max(0,\ \text{Driver Base Wage} - \text{Driver Tip})$$
- **Trip Net Income:**
  $$\text{Net Income} = (\text{Bags} \times \text{Sugarcane Price} + \text{Molasses} \times \text{Molasses Price}) - (\text{Wages} + \text{Additional Pot} + \text{Driver Tip} + \text{Driver Wage Left} + \text{Other Expenses})$$
- **Employee Debt Balance:**
  $$\text{Net Debt} = \sum \text{Unpaid Debts} - \sum \text{Payments}$$
  *(Positive = employee owes farm; Negative = payable credit `To Give` back to employee.)*

---

## Setup & Scripts

### Prerequisites
- Node.js (v18+)
- Firebase project (Firestore & Authentication enabled)

### Environment Variables (`.env`)
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_GOOGLE_CLIENT_ID=your_google_oauth_client_id
GEMINI_API_KEY=your_gemini_api_key
```

### Commands
```bash
# Install dependencies
npm install

# Start development server (http://localhost:3000)
npm run dev

# Build for production (outputs to dist/)
npm run build

# Preview production build
npm run preview

# Build and deploy to Firebase Hosting
npm run deploy
```

---

## License

Private / Proprietary software for JFarm Operations.
