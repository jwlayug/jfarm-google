import React, { useRef, useState, useEffect, useCallback, useMemo } from 'react';
import {
  Database, Download, Trash2, Upload, Loader2, AlertTriangle, CheckCircle,
  Cloud, Sprout, ArrowRight, FolderOpen, ShieldAlert, X
} from 'lucide-react';
import { collection, getDocs, writeBatch, doc, query } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getDbBackend, setDbBackend, isSqliteMode, DbBackend } from '../lib/dbBackend';
import {
  getSqliteDb,
  persistSqliteDb,
  notifySqliteCollection,
  exportSqliteBinary,
  importSqliteBinary,
} from '../lib/sqliteDb';
import { useFarmData } from '../context/FarmContext';
import DeleteConfirmationModal from '../components/modals/DeleteConfirmationModal';
import MigrateFarmModal from '../components/modals/MigrateFarmModal';
import UserManagementPanel from '../components/UserManagementPanel';
import { logAuditEvent } from '../services/auditService';
import {
  getSmartAlertSettings,
  saveSmartAlertSettings,
  resetSmartAlertSettings,
} from '../utils/smartAlertsConfig';

const COLLECTIONS = [
  'employees',
  'groups',
  'travels',
  'lands',
  'plates',
  'ticketOwners',
  'destinations',
  'drivers',
  'debts',
  'expenses',
  'loans',
  'works',
  'workEmployees',
  'computations',
  'landExpenses',
  'storeItems',
  'storePurchases',
  'storeReceipts',
  'budgets',
  'budgetUsages',
  'customReminders',
  'auditLogs'
];

const Settings: React.FC = () => {
  const {
    activeFarmId, farms, removeFarm, isLoading: isDataLoading,
    employees, groups, travels, lands, plates, ticketOwners, destinations,
    drivers, debts, expenses, loans, works, workEmployees, computations, permissions,
    landExpenses, storeItems, storePurchases, storeReceipts,
    budgets, budgetUsages, customReminders, auditLogs
  } = useFarmData();

  // State
  const [loading, setLoading] = useState<'backup' | 'deleteRoot' | 'restore' | 'backup2drive' | 'deleteFarm' | null>(null);
  const [statusMsg, setStatusMsg] = useState<{ type: 'success' | 'error', text: string } | null>(null);
  const [loadingMessage, setLoadingMessage] = useState("");
  const [driveFolderName, setDriveFolderName] = useState("JFARM Backups");

  // File Input
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sqliteInputRef = useRef<HTMLInputElement>(null);
  const currentBackend = getDbBackend();

  const handleSwitchBackend = (mode: DbBackend) => {
    if (mode === currentBackend) return;
    setDbBackend(mode, true);
  };

  const handleExportSqlite = async () => {
    try {
      const bytes = await exportSqliteBinary();
      const blob = new Blob([new Uint8Array(bytes)], { type: 'application/x-sqlite3' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `jfarm-sqlite-${new Date().toISOString().slice(0, 10)}.sqlite`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg({ type: 'success', text: 'SQLite database file exported.' });
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Failed to export SQLite file.' });
    }
  };

  const handleImportSqlite = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      await importSqliteBinary(new Uint8Array(buf));
      setStatusMsg({ type: 'success', text: 'SQLite database imported. Reloading...' });
      setTimeout(() => window.location.reload(), 600);
    } catch (err: any) {
      setStatusMsg({ type: 'error', text: err.message || 'Invalid SQLite database file.' });
    } finally {
      e.target.value = '';
    }
  };

  // Modals
  const [isDeleteFarmModalOpen, setIsDeleteFarmModalOpen] = useState(false);
  const [isDeleteRootModalOpen, setIsDeleteRootModalOpen] = useState(false);
  const [isMigrateModalOpen, setIsMigrateModalOpen] = useState(false);

  const activeFarmName = farms.find(f => f.id === activeFarmId)?.name || 'ROOT';

  const totalRecordCount = useMemo(() => {
    return (
      employees.length + groups.length + travels.length + lands.length +
      plates.length + ticketOwners.length + destinations.length + drivers.length + debts.length +
      expenses.length + loans.length + works.length + workEmployees.length +
      computations.length + landExpenses.length + storeItems.length +
      storePurchases.length + storeReceipts.length + budgets.length + budgetUsages.length +
      customReminders.length + auditLogs.length
    );
  }, [
    employees, groups, travels, lands, plates, ticketOwners, destinations, drivers, debts,
    expenses, loans, works, workEmployees, computations, landExpenses,
    storeItems, storePurchases, storeReceipts, budgets, budgetUsages, auditLogs
  ]);

  // Helper: Get collection ref based on current context (Farm or Root)
  // Used for Delete All (Reset) to ensure we target the DB directly
  const getContextCollection = (colName: string) => {
    if (activeFarmId) {
      return collection(db, 'farms', activeFarmId, colName);
    }
    return collection(db, colName);
  };

  // Helper: Generate Backup Filename
  const generateBackupFilename = () => {
    const dateStr = new Date().toISOString().split('T')[0];
    const sanitizedName = activeFarmName.replace(/[^a-zA-Z0-9]/g, '_').toUpperCase();
    return `${sanitizedName}_jfarm_backup_${dateStr}.json`;
  };

  // Helper: Construct Backup Data Object from Context
  const getBackupDataFromContext = () => {
    return {
      employees,
      groups,
      travels,
      lands,
      plates,
      ticketOwners,
      destinations,
      drivers,
      debts,
      expenses,
      loans,
      works,
      workEmployees,
      computations,
      landExpenses,
      storeItems,
      storePurchases,
      storeReceipts,
      budgets,
      budgetUsages,
      customReminders,
      smartAlertSettings: getSmartAlertSettings(activeFarmId),
      auditLogs
    };
  };

  // ------------------------------------------------------------------
  // 🔹 GOOGLE DRIVE LOGIC
  // ------------------------------------------------------------------

  const getGoogleAccessToken = (): Promise<string> => {
    return new Promise((resolve, reject) => {
      // Use (import.meta as any) to bypass TypeScript error if types are missing
      const CLIENT_ID = (import.meta as any).env?.VITE_GOOGLE_CLIENT_ID || '';
      const currentPath = window.location.pathname.endsWith('/')
        ? window.location.pathname.slice(0, -1)
        : window.location.pathname;
      const REDIRECT_URI = window.location.origin + currentPath;
      const SCOPE = 'https://www.googleapis.com/auth/drive.file';

      if (!CLIENT_ID) {
        reject(new Error('Google Client ID not configured. Please set VITE_GOOGLE_CLIENT_ID.'));
        return;
      }

      const storedToken = localStorage.getItem('google_drive_token');
      const tokenExpiry = localStorage.getItem('google_drive_token_expiry');

      if (storedToken && tokenExpiry && Date.now() < parseInt(tokenExpiry)) {
        resolve(storedToken);
        return;
      }

      const state = Math.random().toString(36).substring(2, 15);
      sessionStorage.setItem('google_oauth_state', state);
      sessionStorage.setItem('google_oauth_pending', 'true');
      sessionStorage.setItem('google_oauth_redirect_uri', REDIRECT_URI);

      const params = new URLSearchParams({
        client_id: CLIENT_ID,
        redirect_uri: REDIRECT_URI,
        response_type: 'token',
        scope: SCOPE,
        state: state,
        include_granted_scopes: 'true'
      });

      window.location.href = `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
      reject(new Error('Redirecting to Google OAuth...'));
    });
  };

  // Handle OAuth Callback
  useEffect(() => {
    const handleOAuthCallback = () => {
      const hash = window.location.hash.substring(1);
      if (!hash) return;

      const params = new URLSearchParams(hash);
      const accessToken = params.get('access_token');
      const error = params.get('error');
      const returnedState = params.get('state');
      const storedState = sessionStorage.getItem('google_oauth_state');
      const isPending = sessionStorage.getItem('google_oauth_pending');

      if (!isPending) return;

      // Clear URL hash
      window.history.replaceState(null, '', window.location.pathname);

      if (error) {
        console.error('OAuth Error:', error);
        setStatusMsg({ type: 'error', text: `Google Auth Error: ${error}` });
        return;
      }

      if (returnedState !== storedState) return;

      if (accessToken) {
        const expiresIn = parseInt(params.get('expires_in') || '3600');
        const expiryTime = Date.now() + (expiresIn * 1000);
        localStorage.setItem('google_drive_token', accessToken);
        localStorage.setItem('google_drive_token_expiry', expiryTime.toString());

        sessionStorage.removeItem('google_oauth_state');
        sessionStorage.removeItem('google_oauth_pending');
        sessionStorage.removeItem('google_oauth_redirect_uri');

        // Flag for auto-resume
        sessionStorage.setItem('google_oauth_just_completed', 'true');
      }
    };
    handleOAuthCallback();
  }, []);

  const findOrCreateFolder = async (folderName: string, accessToken: string, parentFolderId?: string): Promise<string> => {
    let query = `name='${folderName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`;
    if (parentFolderId) {
      query += ` and '${parentFolderId}' in parents`;
    } else {
      query += ` and 'root' in parents`;
    }

    const searchResponse = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
      { method: 'GET', headers: { 'Authorization': `Bearer ${accessToken}` } }
    );

    if (searchResponse.ok) {
      const searchResult = await searchResponse.json();
      if (searchResult.files && searchResult.files.length > 0) {
        return searchResult.files[0].id;
      }
    }

    const folderMetadata: any = {
      name: folderName,
      mimeType: 'application/vnd.google-apps.folder',
    };
    if (parentFolderId) folderMetadata.parents = [parentFolderId];

    const createResponse = await fetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(folderMetadata),
    });

    if (!createResponse.ok) throw new Error('Failed to create folder');
    const folderResult = await createResponse.json();
    return folderResult.id;
  };

  const checkFileExists = async (fileName: string, accessToken: string, parentFolderId?: string): Promise<string | null> => {
    let query = `name='${fileName}' and mimeType='application/json' and trashed=false`;
    if (parentFolderId) query += ` and '${parentFolderId}' in parents`;
    else query += ` and 'root' in parents`;

    const searchResponse = await fetch(
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id,name)`,
      { method: 'GET', headers: { 'Authorization': `Bearer ${accessToken}` } }
    );

    if (searchResponse.ok) {
      const searchResult = await searchResponse.json();
      if (searchResult.files && searchResult.files.length > 0) return searchResult.files[0].id;
    }
    return null;
  };

  const uploadToGoogleDrive = useCallback(async (file: Blob, fileName: string, accessToken: string, folderName?: string, overwrite: boolean = false): Promise<void> => {
    let parentFolderId: string | undefined;

    if (folderName) {
      setLoadingMessage(`Locating folder '${folderName}'...`);
      parentFolderId = await findOrCreateFolder(folderName, accessToken);
    }

    const existingFileId = await checkFileExists(fileName, accessToken, parentFolderId);

    if (existingFileId && overwrite) {
      setLoadingMessage(`Updating '${fileName}'...`);
      const form = new FormData();
      form.append('file', file);
      await fetch(`https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`, {
        method: 'PATCH',
        headers: { 'Authorization': `Bearer ${accessToken}` },
        body: form,
      });
    } else {
      setLoadingMessage(`Uploading '${fileName}'...`);
      const metadata: any = { name: fileName, mimeType: 'application/json' };
      if (parentFolderId) metadata.parents = [parentFolderId];

      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', file);

      await fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${accessToken}` },
        body: form,
      });
    }
  }, []);

  const handleBackupToGoogleDrive = async () => {
    setLoading('backup2drive');
    setLoadingMessage("Preparing backup...");
    setStatusMsg(null);

    try {
      // Use Context Data instead of Querying Firestore to ensure "What you see is what you get"
      const backupData = getBackupDataFromContext();

      // Validate Data
      const totalRecords = Object.values(backupData).reduce(
        (acc, val) => acc + (Array.isArray(val) ? val.length : 0),
        0
      );
      if (totalRecords === 0) {
        // We allow upload, but maybe log a warning
        console.warn("Backing up empty dataset.");
      }

      const fileName = generateBackupFilename();
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });

      sessionStorage.setItem('pending_backup_data', JSON.stringify(backupData));
      sessionStorage.setItem('pending_backup_filename', fileName);
      if (driveFolderName) sessionStorage.setItem('pending_backup_folder', driveFolderName);

      setLoadingMessage("Authenticating...");

      const storedToken = localStorage.getItem('google_drive_token');
      const tokenExpiry = localStorage.getItem('google_drive_token_expiry');
      let accessToken: string;

      if (storedToken && tokenExpiry && Date.now() < parseInt(tokenExpiry)) {
        accessToken = storedToken;
      } else {
        await getGoogleAccessToken();
        return; // Redirecting
      }

      await uploadToGoogleDrive(blob, fileName, accessToken, driveFolderName || undefined);
      setStatusMsg({ type: 'success', text: `Backup "${fileName}" uploaded to Drive successfully!` });

    } catch (err: any) {
      if (err.message !== 'Redirecting to Google OAuth...') {
        console.error(err);
        setStatusMsg({ type: 'error', text: 'Failed to backup to Drive.' });
      }
    } finally {
      setLoading(null);
      setLoadingMessage("");
    }
  };

  // Auto-resume upload after OAuth redirect
  useEffect(() => {
    const uploadPendingBackup = async () => {
      const oauthJustCompleted = !sessionStorage.getItem('google_oauth_pending') &&
        sessionStorage.getItem('google_oauth_just_completed') === 'true';

      if (!oauthJustCompleted) {
        sessionStorage.removeItem('pending_backup_data');
        return;
      }

      const pendingData = sessionStorage.getItem('pending_backup_data');
      const pendingFilename = sessionStorage.getItem('pending_backup_filename');
      const accessToken = localStorage.getItem('google_drive_token');

      if (pendingData && pendingFilename && accessToken) {
        try {
          setLoading('backup2drive');
          setLoadingMessage("Resuming upload...");
          const backupData = JSON.parse(pendingData);
          const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: "application/json" });
          const pendingFolderName = sessionStorage.getItem('pending_backup_folder');

          await uploadToGoogleDrive(blob, pendingFilename, accessToken, pendingFolderName || undefined);
          setStatusMsg({ type: 'success', text: `Backup "${pendingFilename}" uploaded successfully after auth!` });
        } catch (err) {
          console.error(err);
          setStatusMsg({ type: 'error', text: 'Failed to resume upload.' });
        } finally {
          setLoading(null);
          setLoadingMessage("");
          sessionStorage.removeItem('pending_backup_data');
          sessionStorage.removeItem('google_oauth_just_completed');
        }
      }
    };
    uploadPendingBackup();
  }, [uploadToGoogleDrive]);

  // ------------------------------------------------------------------
  // 🔹 LOCAL BACKUP / RESTORE / DELETE
  // ------------------------------------------------------------------

  const handleLocalBackup = async () => {
    setLoading('backup');
    setStatusMsg(null);
    try {
      // Use Context Data directly
      const backupData = getBackupDataFromContext();

      // Validate empty backup
      const totalRecords = Object.values(backupData).reduce(
        (acc, val) => acc + (Array.isArray(val) ? val.length : 0),
        0
      );
      if (totalRecords === 0) {
        setStatusMsg({ type: 'error', text: 'Warning: The generated backup is empty because there is no data in the current farm.' });
      } else {
        setStatusMsg({ type: 'success', text: `Backup downloaded with ${totalRecords} records.` });
      }

      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = generateBackupFilename();
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

    } catch (error) {
      setStatusMsg({ type: 'error', text: 'Failed to generate local backup.' });
    } finally {
      setLoading(null);
    }
  };

  const handleDeleteAll = async () => {
    if (!permissions.isAdmin) return;
    setLoading('deleteRoot');
    setStatusMsg(null);
    try {
      if (isSqliteMode()) {
        const sqlDb = await getSqliteDb();
        for (const colName of COLLECTIONS) {
          const targetCol = activeFarmId ? `farms/${activeFarmId}/${colName}` : colName;
          sqlDb.run(`DELETE FROM records WHERE collection = ?`, [targetCol]);
          notifySqliteCollection(targetCol);
        }
        await persistSqliteDb();
      } else {
        for (const colName of COLLECTIONS) {
          // Use Firestore directly for deletion to ensure thoroughness
          const q = query(getContextCollection(colName));
          const snapshot = await getDocs(q);
          const chunks = [];
          let currentChunk: any[] = [];
          snapshot.docs.forEach(doc => {
            currentChunk.push(doc);
            if (currentChunk.length === 450) {
              chunks.push([...currentChunk]);
              currentChunk = [];
            }
          });
          if (currentChunk.length > 0) chunks.push(currentChunk);

          for (const chunk of chunks) {
            const batch = writeBatch(db);
            chunk.forEach(docSnap => {
              batch.delete(docSnap.ref);
            });
            await batch.commit();
          }
        }
      }
      resetSmartAlertSettings(activeFarmId);
      void logAuditEvent({
        action: 'reset',
        collection: 'system',
        entity: 'Database',
        summary: `Reset all database records for "${activeFarmName}"`,
        farmId: activeFarmId,
      });
      setStatusMsg({ type: 'success', text: `All data for ${activeFarmName} has been reset.` });
      setIsDeleteRootModalOpen(false);
    } catch (error: any) {
      setStatusMsg({ type: 'error', text: `Failed to delete data: ${error.message}` });
    } finally {
      setLoading(null);
    }
  };

  const handleDeleteActiveFarm = async () => {
    if (!activeFarmId || !permissions.isAdmin) return;
    setLoading('deleteFarm');
    try {
      await removeFarm(activeFarmId);
      setIsDeleteFarmModalOpen(false);
      setStatusMsg({ type: 'success', text: 'Farm deleted successfully.' });
    } catch (error) {
      setStatusMsg({ type: 'error', text: 'Failed to delete farm.' });
    } finally {
      setLoading(null);
    }
  };

  const handleRestore = async (file: File) => {
    if (!permissions.canEdit) {
      alert("Permission denied.");
      return;
    }
    if (!window.confirm(`This will restore data into "${activeFarmName}". Continue?`)) return;
    setLoading('restore');
    setStatusMsg(null);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const json = JSON.parse(event.target?.result as string);

        // Verify data exists
        let hasData = Boolean(
          json.smartAlertSettings && typeof json.smartAlertSettings === 'object'
        );
        if (!hasData) {
          for (const key in json) {
            if (Array.isArray(json[key]) && json[key].length > 0) {
              hasData = true;
              break;
            }
          }
        }

        if (!hasData) {
          throw new Error("The backup file contains no data records.");
        }

        if (json.smartAlertSettings && typeof json.smartAlertSettings === 'object') {
          saveSmartAlertSettings(activeFarmId, json.smartAlertSettings);
        }

        for (const [colName, items] of Object.entries(json)) {
          if (!Array.isArray(items)) continue;
          if (isSqliteMode()) {
            const sqlDb = await getSqliteDb();
            const targetCol = activeFarmId ? `farms/${activeFarmId}/${colName}` : colName;
            const now = new Date().toISOString();
            for (const item of items as any[]) {
              if (item.id) {
                const { id, ...data } = item;
                sqlDb.run(
                  `INSERT OR REPLACE INTO records (id, collection, data, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?)`,
                  [id, targetCol, JSON.stringify(data), now, now]
                );
              }
            }
            await persistSqliteDb();
            notifySqliteCollection(targetCol);
            continue;
          }

          const chunks = [];
          let currentChunk = [];
          for (const item of items) {
            currentChunk.push(item);
            if (currentChunk.length === 450) { chunks.push([...currentChunk]); currentChunk = []; }
          }
          if (currentChunk.length > 0) chunks.push(currentChunk);

          for (const chunk of chunks) {
            const batch = writeBatch(db);
            chunk.forEach((item: any) => {
              if (item.id) {
                const { id, ...data } = item;
                // Restore to Active Farm if set, otherwise Root
                if (activeFarmId) batch.set(doc(db, 'farms', activeFarmId, colName, id), data);
                else batch.set(doc(db, colName, id), data);
              }
            });
            await batch.commit();
          }
        }
        void logAuditEvent({
          action: 'restore',
          collection: 'system',
          entity: 'Restore',
          summary: `Restored backup "${file.name}" into "${activeFarmName}"`,
          farmId: activeFarmId,
          metadata: { fileName: file.name },
        });
        setStatusMsg({ type: 'success', text: `Data restored successfully to ${activeFarmName}.` });
      } catch (error: any) {
        setStatusMsg({ type: 'error', text: error.message || 'Invalid file or restore failed.' });
      } finally {
        setLoading(null);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-sage-900 tracking-tight">Settings</h1>
          <p className="text-sage-500 text-sm mt-0.5">
            Manage backups, season migrations, and workspace access.
          </p>
        </div>

        <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-white border border-sage-200/80 shadow-sm self-start sm:self-auto">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <div className="text-xs">
            <span className="text-sage-400 font-medium">Active Scope: </span>
            <span className="font-bold text-sage-900">{activeFarmName}</span>
            <span className="text-sage-300 mx-1.5">·</span>
            <span className="text-sage-500 tabular-nums">{totalRecordCount.toLocaleString()} records</span>
          </div>
        </div>
      </div>

      {/* Status Notification */}
      {statusMsg && (
        <div
          role="status"
          className={`p-3.5 rounded-2xl text-sm flex items-center justify-between gap-3 font-medium border animate-in fade-in duration-200 ${
            statusMsg.type === 'success'
              ? 'bg-emerald-50/80 text-emerald-800 border-emerald-200/80'
              : 'bg-rose-50/80 text-rose-800 border-rose-200/80'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {statusMsg.type === 'success'
              ? <CheckCircle size={17} className="text-emerald-600 shrink-0" />
              : <AlertTriangle size={17} className="text-rose-600 shrink-0" />
            }
            <span className="truncate">{statusMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusMsg(null)}
            className="p-1 rounded-lg hover:bg-black/5 transition-colors shrink-0"
            aria-label="Dismiss message"
          >
            <X size={15} />
          </button>
        </div>
      )}

      {/* --- DATABASE ENGINE SWITCHER --- */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2">
            <Database size={14} className="text-sage-500" /> Database Engine
          </h2>
        </div>

        <div className="bg-white rounded-2xl border border-sage-200/80 p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-sage-900">
                Active Backend: {currentBackend === 'sqlite' ? 'Local SQLite' : 'Firebase Cloud'}
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                  currentBackend === 'sqlite'
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border border-amber-200'
                }`}
              >
                {currentBackend === 'sqlite' ? 'Offline / Local' : 'Cloud Sync'}
              </span>
            </div>
            <p className="text-xs text-sage-500">
              Switch seamlessly between Firebase Cloud and your local in-browser SQLite database. Your Firebase data remains untouched.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex bg-sage-100/80 p-1 rounded-xl border border-sage-200/70">
              <button
                type="button"
                onClick={() => handleSwitchBackend('firebase')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                  currentBackend === 'firebase'
                    ? 'bg-white text-sage-900 shadow-xs'
                    : 'text-sage-600 hover:text-sage-900'
                }`}
              >
                <Cloud size={14} className={currentBackend === 'firebase' ? 'text-amber-500' : ''} />
                Firebase
              </button>
              <button
                type="button"
                onClick={() => handleSwitchBackend('sqlite')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                  currentBackend === 'sqlite'
                    ? 'bg-white text-sage-900 shadow-xs'
                    : 'text-sage-600 hover:text-sage-900'
                }`}
              >
                <Database size={14} className={currentBackend === 'sqlite' ? 'text-emerald-600' : ''} />
                SQLite
              </button>
            </div>

            {currentBackend === 'sqlite' && (
              <>
                <button
                  type="button"
                  onClick={handleExportSqlite}
                  className="px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download size={14} /> Export .sqlite
                </button>
                <button
                  type="button"
                  onClick={() => sqliteInputRef.current?.click()}
                  className="px-3 py-2 rounded-xl bg-sage-100 hover:bg-sage-200 text-sage-800 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <Upload size={14} /> Import .sqlite
                </button>
                <input
                  ref={sqliteInputRef}
                  type="file"
                  accept=".sqlite,.db"
                  onChange={handleImportSqlite}
                  className="hidden"
                />
              </>
            )}
          </div>
        </div>
      </section>

      {/* --- BACKUP & RECOVERY --- */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2">
            <Database size={14} className="text-sage-500" /> Backup & Recovery
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Backup to Drive Card */}
          {permissions.canEdit && (
            <div className="bg-white p-5 rounded-2xl border border-sage-200/70 hover:border-sage-300 transition-all flex flex-col justify-between gap-4 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Cloud size={20} />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 border border-blue-100">
                    Cloud Sync
                  </span>
                </div>
                <div>
                  <h3 className="font-semibold text-sage-900 text-sm">Google Drive Backup</h3>
                  <p className="text-xs text-sage-500 mt-1 leading-relaxed">
                    Upload a JSON snapshot of <span className="font-medium text-sage-700">{activeFarmName}</span> to Drive.
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 pt-2 border-t border-sage-100">
                <label className="block">
                  <span className="text-[11px] font-medium text-sage-400 flex items-center gap-1 mb-1">
                    <FolderOpen size={11} /> Target Folder
                  </span>
                  <input
                    type="text"
                    placeholder="Folder (e.g. JFARM Backups)"
                    value={driveFolderName}
                    onChange={(e) => setDriveFolderName(e.target.value)}
                    className="w-full text-xs px-3 py-2 bg-sage-50/50 border border-sage-200/80 rounded-xl text-sage-800 focus:bg-white focus:border-blue-400 focus:ring-2 focus:ring-blue-500/15 outline-none transition-all"
                    disabled={!!loading}
                  />
                </label>

                <button
                  type="button"
                  onClick={handleBackupToGoogleDrive}
                  disabled={!!loading || isDataLoading}
                  className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
                >
                  {loading === 'backup2drive' ? <Loader2 size={15} className="animate-spin" /> : <Cloud size={15} />}
                  {loading === 'backup2drive' ? 'Uploading...' : 'Upload to Drive'}
                </button>
                {loading === 'backup2drive' && loadingMessage && (
                  <p className="text-[11px] text-blue-600 text-center animate-pulse">{loadingMessage}</p>
                )}
              </div>
            </div>
          )}

          {/* Local Backup Card */}
          <div className="bg-white p-5 rounded-2xl border border-sage-200/70 hover:border-sage-300 transition-all flex flex-col justify-between gap-4 shadow-sm">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="w-10 h-10 rounded-xl bg-sage-100 text-sage-700 flex items-center justify-center shrink-0">
                  <Download size={20} />
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-sage-100 text-sage-600">
                  JSON File
                </span>
              </div>
              <div>
                <h3 className="font-semibold text-sage-900 text-sm">Local Backup</h3>
                <p className="text-xs text-sage-500 mt-1 leading-relaxed">
                  Export all {totalRecordCount.toLocaleString()} records for <span className="font-medium text-sage-700">{activeFarmName}</span> to your device.
                </p>
              </div>
            </div>

            <div className="pt-2 border-t border-sage-100">
              <button
                type="button"
                onClick={handleLocalBackup}
                disabled={!!loading || isDataLoading}
                className="w-full py-2.5 px-4 bg-sage-700 hover:bg-sage-800 text-white rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50 shadow-sm"
              >
                {loading === 'backup' ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
                Download Backup
              </button>
            </div>
          </div>

          {/* Restore Card - Only if canEdit */}
          {permissions.canEdit && (
            <div className="bg-white p-5 rounded-2xl border border-sage-200/70 hover:border-sage-300 transition-all flex flex-col justify-between gap-4 shadow-sm">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                    <Upload size={20} />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-100">
                    Import
                  </span>
                </div>
                <div>
                  <h3 className="font-semibold text-sage-900 text-sm">Restore Data</h3>
                  <p className="text-xs text-sage-500 mt-1 leading-relaxed">
                    Restore records from a previously exported <code className="font-mono text-[11px] bg-sage-50 px-1 py-0.5 rounded">.json</code> file into <span className="font-medium text-sage-700">{activeFarmName}</span>.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-sage-100">
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={(e) => e.target.files?.[0] && handleRestore(e.target.files[0])}
                  accept=".json"
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={!!loading}
                  className="w-full py-2.5 px-4 bg-white border border-amber-300 text-amber-700 hover:bg-amber-50 rounded-xl font-semibold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {loading === 'restore' ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />}
                  Import JSON File
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* --- SEASON & MIGRATION --- */}
      {permissions.canCreate && (
        <section className="space-y-3.5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-sage-400 flex items-center gap-2">
            <Sprout size={14} className="text-emerald-600" /> Season Lifecycle
          </h2>
          <div className="bg-gradient-to-br from-emerald-50/70 via-white to-sage-50/40 rounded-2xl border border-emerald-200/70 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-100/80 text-emerald-700 flex items-center justify-center shrink-0">
                <Sprout size={22} />
              </div>
              <div>
                <h3 className="font-semibold text-sage-900 text-sm">New Season Migration</h3>
                <p className="text-xs text-sage-500 mt-1 max-w-xl leading-relaxed">
                  Start a fresh season farm by copying selected setup data (Lands, Employees, Loans, Store Items, etc.) from <span className="font-medium text-sage-700">{activeFarmName}</span>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsMigrateModalOpen(true)}
              disabled={!!loading}
              className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold text-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm disabled:opacity-50 shrink-0"
            >
              Create Next Season Farm <ArrowRight size={14} />
            </button>
          </div>
        </section>
      )}

      {/* --- ADMIN USER MANAGEMENT --- */}
      {permissions.isAdmin && (
        <section className="space-y-3.5">
          <UserManagementPanel />
        </section>
      )}

      {/* --- DANGER ZONE (Admin Only) --- */}
      {permissions.isAdmin && (
        <section className="space-y-3.5 pt-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-rose-500 flex items-center gap-2">
            <ShieldAlert size={14} /> Danger Zone
          </h2>
          <div className="bg-white rounded-2xl border border-rose-200/80 divide-y divide-rose-100 overflow-hidden shadow-sm">
            {/* Reset Data */}
            <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-rose-50/30 transition-colors">
              <div>
                <h3 className="font-semibold text-sage-900 text-sm">Reset Database Records</h3>
                <p className="text-xs text-sage-500 mt-0.5">
                  Permanently clear all travels, employees, debts, and records inside <span className="font-medium text-sage-700">{activeFarmName}</span> while keeping the farm itself.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteRootModalOpen(true)}
                disabled={!!loading}
                className="px-4 py-2 bg-white border border-rose-300 text-rose-600 hover:bg-rose-50 rounded-xl font-semibold text-xs transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 shrink-0"
              >
                {loading === 'deleteRoot' ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Clear Data
              </button>
            </div>

            {/* Delete Active Farm */}
            {activeFarmId && (
              <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-rose-50/30">
                <div>
                  <h3 className="font-semibold text-rose-900 text-sm">Delete "{activeFarmName}"</h3>
                  <p className="text-xs text-rose-700/80 mt-0.5">
                    Permanently remove this entire farm and all of its data. This cannot be undone.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsDeleteFarmModalOpen(true)}
                  disabled={!!loading}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-semibold text-xs shadow-sm transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-50 shrink-0"
                >
                  {loading === 'deleteFarm' ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                  Delete Farm
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Modal for Farm Deletion */}
      <DeleteConfirmationModal
        isOpen={isDeleteFarmModalOpen}
        onClose={() => setIsDeleteFarmModalOpen(false)}
        onConfirm={handleDeleteActiveFarm}
        title="Delete Active Farm"
        message={`Are you sure you want to delete "${activeFarmName}"? ALL data will be lost permanently.`}
        isLoading={loading === 'deleteFarm'}
      />

      {/* Modal for Data Clearing */}
      <DeleteConfirmationModal
        isOpen={isDeleteRootModalOpen}
        onClose={() => setIsDeleteRootModalOpen(false)}
        onConfirm={handleDeleteAll}
        title={`Clear Data for ${activeFarmName}`}
        message={`DANGER: This will permanently delete ALL records (employees, travels, etc.) within "${activeFarmName}". The farm itself will remain. This action cannot be undone.`}
        isLoading={loading === 'deleteRoot'}
      />

      {/* Migration Modal */}
      <MigrateFarmModal
        isOpen={isMigrateModalOpen}
        onClose={() => setIsMigrateModalOpen(false)}
      />
    </div>
  );
};

export default Settings;