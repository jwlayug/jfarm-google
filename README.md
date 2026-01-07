# JFarm - Sugarcane Farm Management System

![JFarm Dashboard](https://via.placeholder.com/1200x600?text=JFarm+Dashboard+Preview)

## 🌾 Overview

**JFarm** is a specialized, high-performance web application designed to digitize and streamline the complex operations of sugarcane farming. Built with modern web technologies, it serves as a central command center for managing logistics, workforce finances, crop production, and operational costs.

It features a **Multi-Farm Architecture**, allowing users to manage distinct agricultural entities (tenants/farms) within a single interface, with complete data isolation.

## 🛠 Tech Stack

*   **Core:** React 19, TypeScript, Vite
*   **Styling:** Tailwind CSS (Sage Green Theme)
*   **State Management:** React Context API
*   **Database & Auth:** Firebase (Firestore & Authentication)
*   **Desktop Wrapper:** Electron
*   **AI Intelligence:** Google Gemini API (Flash 2.5) / Firebase Vertex AI
*   **Visualization:** Recharts
*   **Reporting:** html2canvas (Image generation), date-fns

## 🚀 Key Features

### 📊 Dashboard & Analytics
*   **Real-time Overview:** Live tracking of Total Tonnage, Revenue, and Active Debts.
*   **Visual Analytics:**
    *   Daily Tonnage Production (Area Chart).
    *   Revenue vs. Expense trends.
    *   Employee Earnings Performance (Sorted Alphabetically).
*   **AI Assistant:** Context-aware chatbot that answers questions like *"Who is the most productive driver?"* or *"Summarize last week's expenses"*.

### 🚛 Logistics & Operations
*   **Travel Tracking:** Detailed logging of every truck trip including Ticket #, Land Source, Destination, Plate #, and Weight.
*   **Automated Financials:** Auto-calculates Gross Income (Sugarcane + Molasses) and Net Income per trip after deducting wages, driver tips, and tolls.
*   **Workforce Attendance:** Links specific employee groups to trips for automated, pro-rated wage distribution.

### 💰 Financial Management
*   **Smart Wages:** Complex logic handling **Staff** (shared pot based on tons) vs. **Drivers** (base wage per trip + tips).
*   **Debt Tracker:** Manage cash advances with "Mark as Paid" functionality and history.
*   **Loan System:** Robust loan management with tracking for:
    *   Partial payments.
    *   Usage logs (deductions).
    *   **Loan Renewal:** Ability to rollover loans with balance resets.
*   **Calculator Tool:** A standalone utility for computing miller receipts with downloadable, signature-ready PNG exports.

### 👥 Workforce & Assets
*   **Employee Management:** Categorize workers (Driver, Staff, Helper).
*   **Group System:** Manage labor gangs with specific wage rates per ton.
*   **Asset Registry:** Database for Lands, Truck Plates, and Mill Destinations (with color coding).

### ⚙️ Data Management
*   **Backup & Restore:** Export full farm data to JSON or Backup directly to Google Drive.
*   **Dark Mode:** UI support for low-light environments.

## 💻 Installation & Setup

### Prerequisites
*   Node.js (v18+)
*   Firebase Project (Firestore & Auth enabled)
*   Google Cloud Project (for Gemini API)

### 1. Clone & Install
```bash
git clone https://github.com/yourusername/jfarm.git
cd jfarm
npm install
```

### 2. Environment Configuration
Create a `.env` file in the root directory:
```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
# ... other firebase config
API_KEY=your_google_gemini_api_key
```

### 3. Run Development Server
```bash
npm run dev
```

### 4. Build for Production
```bash
npm run build
```

## 🖥️ Desktop Application (Electron)

JFarm includes an Electron wrapper to run as a native desktop application.

```bash
# Run in Electron Development Mode
npm run electron:dev

# Build Desktop App
npm run electron:build
```
## 📄 License

Private / Proprietary software for JFarm Operations.

## New Features

*   **Offline Sync:** (TBD)
*   **Land Expenses:** (TBD)
*   **Land Management:** (TBD)


