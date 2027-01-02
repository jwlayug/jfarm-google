import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity, Play, Pause, Gauge, RotateCcw, ArrowUpRight, Sparkles, Cpu, Radio
} from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { isSqliteMode } from '../../lib/dbBackend';
import {
  computeSmartAlerts,
  getSmartAlertSettings,
  SMART_ALERT_SETTINGS_EVENT,
} from '../../utils/smartAlertsConfig';

interface Point {
  x: number;
  y: number;
}

type LayerCategory = 'operations' | 'finance' | 'outputs';

interface NeuronDef {
  id: string;
  title: string;
  route: string;
  layer: 1 | 2 | 3 | 4;
  category: LayerCategory;
  x: number;
  y: number;
  color: string;
  description: string;
  metric: string;
  alertCount?: number;
  hasCriticalAlert?: boolean;
}

interface SynapseDef {
  id: string;
  from: string;
  to: string;
  label: string;
  category: LayerCategory;
  color: string;
}

function evalCubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

const LAYER_HEADERS = [
  { label: 'LAYER 1 · INPUTS', x: 135, color: '#22D3EE' },
  { label: 'LAYER 2 · OPERATIONS', x: 415, color: '#22D3EE' },
  { label: 'LAYER 3 · FINANCE', x: 705, color: '#A78BFA' },
  { label: 'LAYER 4 · OUTPUTS', x: 985, color: '#FBBF24' },
];

const SYNAPSE_SPECS: Omit<SynapseDef, 'color'>[] = [
  { id: 's1', from: 'employees-drivers', to: 'travels-hauling', label: 'Drivers', category: 'operations' },
  { id: 's2', from: 'employees-drivers', to: 'work-labor', label: 'Crew', category: 'operations' },
  { id: 's3', from: 'lands-groups', to: 'travels-hauling', label: 'Plots', category: 'operations' },
  { id: 's4', from: 'logistics-registry', to: 'travels-hauling', label: 'Plates & Mills', category: 'operations' },
  { id: 's5', from: 'lands-groups', to: 'expenses-budgets', label: 'Land Costs', category: 'finance' },
  { id: 's6', from: 'travels-hauling', to: 'debts-loans', label: 'Deductions', category: 'finance' },
  { id: 's7', from: 'travels-hauling', to: 'summaries-pl', label: 'Revenue', category: 'outputs' },
  { id: 's8', from: 'work-labor', to: 'summaries-pl', label: 'Wages', category: 'outputs' },
  { id: 's9', from: 'farm-store', to: 'debts-loans', label: 'Store Credit', category: 'finance' },
  { id: 's10', from: 'farm-store', to: 'smart-alerts', label: 'POS Sales', category: 'finance' },
  { id: 's11', from: 'debts-loans', to: 'smart-alerts', label: 'Due Dates', category: 'finance' },
  { id: 's12', from: 'expenses-budgets', to: 'smart-alerts', label: 'Thresholds', category: 'finance' },
  { id: 's13', from: 'expenses-budgets', to: 'summaries-pl', label: 'Expenses', category: 'outputs' },
  { id: 's14', from: 'debts-loans', to: 'summaries-pl', label: 'Ledger Logs', category: 'outputs' },
  { id: 's15', from: 'smart-alerts', to: 'audit-trail', label: 'Reminders', category: 'outputs' },
  { id: 's16', from: 'summaries-pl', to: 'audit-trail', label: 'Audit Trail', category: 'outputs' },
  { id: 's17', from: 'audit-trail', to: 'local-db', label: 'DB Backup', category: 'outputs' },
];

const CATEGORY_COLORS: Record<LayerCategory, string> = {
  operations: '#22D3EE',
  finance: '#A78BFA',
  outputs: '#FBBF24',
};

const SystemWorkflowTab: React.FC = () => {
  const navigate = useNavigate();
  const {
    activeFarmId,
    employees,
    drivers,
    lands,
    groups,
    plates,
    ticketOwners,
    destinations,
    travels,
    works,
    workEmployees,
    storeItems,
    storePurchases,
    debts,
    loans,
    expenses,
    landExpenses,
    budgets,
    budgetUsages,
    customReminders,
    auditLogs,
    permissions,
  } = useFarmData();

  const [selectedNeuronId, setSelectedNeuronId] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [animTime, setAnimTime] = useState(0);
  const [alertSettings, setAlertSettings] = useState(() => getSmartAlertSettings(activeFarmId));

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  useEffect(() => {
    setAlertSettings(getSmartAlertSettings(activeFarmId));
  }, [activeFarmId]);

  useEffect(() => {
    const sync = () => setAlertSettings(getSmartAlertSettings(activeFarmId));
    window.addEventListener(SMART_ALERT_SETTINGS_EVENT, sync);
    return () => window.removeEventListener(SMART_ALERT_SETTINGS_EVENT, sync);
  }, [activeFarmId]);

  useEffect(() => {
    if (!isStreaming) {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
      return;
    }
    const tick = (ts: number) => {
      if (lastTsRef.current !== null) {
        const dt = (ts - lastTsRef.current) / 1000;
        setAnimTime((prev) => prev + dt * speedMultiplier);
      }
      lastTsRef.current = ts;
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      lastTsRef.current = null;
    };
  }, [isStreaming, speedMultiplier]);

  const smartAlerts = useMemo(
    () =>
      computeSmartAlerts({
        loans,
        budgets,
        budgetUsages,
        storeItems,
        travels,
        customReminders,
        settings: alertSettings,
        isStoreOwner: permissions.role === 'store_owner',
        canEdit: permissions.canEdit,
      }),
    [loans, budgets, budgetUsages, storeItems, travels, customReminders, alertSettings, permissions]
  );

  const totalTons = useMemo(
    () => travels.reduce((sum, t) => sum + (t.tons || 0), 0),
    [travels]
  );

  const neurons = useMemo<NeuronDef[]>(() => {
    const loanAlerts = smartAlerts.filter((a) => a.category === 'loan');
    const budgetAlerts = smartAlerts.filter((a) => a.category === 'budget');
    const stockAlerts = smartAlerts.filter((a) => a.category === 'stock');

    const totalDbRecords =
      employees.length +
      drivers.length +
      lands.length +
      groups.length +
      plates.length +
      ticketOwners.length +
      destinations.length +
      travels.length +
      works.length +
      workEmployees.length +
      storeItems.length +
      storePurchases.length +
      debts.length +
      loans.length +
      expenses.length +
      landExpenses.length +
      budgets.length +
      budgetUsages.length +
      customReminders.length;

    return [
      // Layer 1 · Inputs (Cyan)
      {
        id: 'employees-drivers',
        title: 'Employees & Drivers',
        route: '/employees',
        layer: 1,
        category: 'operations',
        x: 135,
        y: 120,
        color: '#22D3EE',
        description: 'Master directory of sugarcane staff, resigned workers, and registered truck drivers with base wage rates.',
        metric: `${employees.length} staff · ${drivers.length} drivers`,
      },
      {
        id: 'lands-groups',
        title: 'Lands & Groups',
        route: '/lands',
        layer: 1,
        category: 'operations',
        x: 135,
        y: 270,
        color: '#22D3EE',
        description: 'Farm plots (owned or rented), land expenses, and harvesting crew groups with per-ton wage rates.',
        metric: `${lands.length} lands · ${groups.length} groups`,
      },
      {
        id: 'logistics-registry',
        title: 'Logistics Registry',
        route: '/logistics',
        layer: 1,
        category: 'operations',
        x: 135,
        y: 420,
        color: '#22D3EE',
        description: 'Unified fleet truck plates, ticket owners, and color-coded sugar mill destinations.',
        metric: `${plates.length} plates · ${destinations.length} mills · ${ticketOwners.length} owners`,
      },

      // Layer 2 · Operations (Cyan)
      {
        id: 'travels-hauling',
        title: 'Travels & Hauling',
        route: '/groups',
        layer: 2,
        category: 'operations',
        x: 415,
        y: 120,
        color: '#22D3EE',
        description: 'Core sugarcane hauling dispatches linking crew attendance, tons, sugar bags, molasses, driver tips, and trip expenses.',
        metric: `${travels.length} trips · ${totalTons.toFixed(1)} t`,
      },
      {
        id: 'work-labor',
        title: 'Work & Labor',
        route: '/work',
        layer: 2,
        category: 'operations',
        x: 415,
        y: 270,
        color: '#22D3EE',
        description: 'Daily "Araw" weeding and field maintenance sessions with fixed daily wages and full/half-day attendance.',
        metric: `${works.length} sessions · ${workEmployees.length} crew`,
      },
      {
        id: 'farm-store',
        title: 'Farm Store POS',
        route: '/store',
        layer: 2,
        category: 'operations',
        x: 415,
        y: 420,
        color: '#22D3EE',
        description: 'Point-of-sale for unit & piece inventory sales, employee store credit tabs, and thermal receipt generation.',
        metric: `${storeItems.length} items · ${storePurchases.length} sales`,
        alertCount: stockAlerts.length,
        hasCriticalAlert: stockAlerts.some((a) => a.severity === 'critical'),
      },

      // Layer 3 · Finance & Alerts (Violet)
      {
        id: 'debts-loans',
        title: 'Debts & Loans',
        route: '/debts',
        layer: 3,
        category: 'finance',
        x: 705,
        y: 120,
        color: '#A78BFA',
        description: 'Employee cash advances, "To Give" credit balances, payment tracking, and farm loan renewals.',
        metric: `${debts.length} ledger · ${loans.length} loans`,
        alertCount: loanAlerts.length,
        hasCriticalAlert: loanAlerts.some((a) => a.severity === 'critical'),
      },
      {
        id: 'expenses-budgets',
        title: 'Expenses & Budgets',
        route: '/expenses',
        layer: 3,
        category: 'finance',
        x: 705,
        y: 270,
        color: '#A78BFA',
        description: 'General farm expenses, land-specific costs, and active season budgets with usage threshold monitoring.',
        metric: `${expenses.length + landExpenses.length} expenses · ${budgets.length} budgets`,
        alertCount: budgetAlerts.length,
        hasCriticalAlert: budgetAlerts.some((a) => a.severity === 'critical'),
      },
      {
        id: 'smart-alerts',
        title: 'Smart Alerts',
        route: '/smart-alerts',
        layer: 3,
        category: 'finance',
        x: 705,
        y: 420,
        color: '#A78BFA',
        description: 'Automated monitoring engine for due loans, budget thresholds, low store stock, travel notes, and custom reminders.',
        metric: `${smartAlerts.length} active · ${customReminders.length} custom`,
        alertCount: smartAlerts.length,
        hasCriticalAlert: smartAlerts.some((a) => a.severity === 'critical'),
      },

      // Layer 4 · Outputs & DB (Gold)
      {
        id: 'summaries-pl',
        title: 'Summaries & P&L',
        route: '/summaries',
        layer: 4,
        category: 'outputs',
        x: 985,
        y: 120,
        color: '#FBBF24',
        description: 'Payroll computations, Excel attendance & debt charts, Word land reports, and PDF trucking summaries.',
        metric: `${travels.length} trips analyzed`,
      },
      {
        id: 'audit-trail',
        title: 'Audit Trail',
        route: '/audit',
        layer: 4,
        category: 'outputs',
        x: 985,
        y: 270,
        color: '#FBBF24',
        description: 'Immutable activity ledger recording every create, update, delete, restore, and migration with before/after diffs.',
        metric: `${auditLogs.length} logged events`,
      },
      {
        id: 'local-db',
        title: 'Local DB & Backup',
        route: '/settings',
        layer: 4,
        category: 'outputs',
        x: 985,
        y: 420,
        color: '#FBBF24',
        description: 'Dual Firebase Cloud / Local SQLite storage engine with JSON backups, Google Drive sync, and season migration.',
        metric: `${isSqliteMode() ? 'SQLite' : 'Firebase'} · ${totalDbRecords} records`,
      },
    ];
  }, [
    smartAlerts,
    employees.length,
    drivers.length,
    lands.length,
    groups.length,
    plates.length,
    ticketOwners.length,
    destinations.length,
    travels.length,
    totalTons,
    works.length,
    workEmployees.length,
    storeItems.length,
    storePurchases.length,
    debts.length,
    loans.length,
    expenses.length,
    landExpenses.length,
    budgets.length,
    budgetUsages.length,
    customReminders.length,
    auditLogs.length,
  ]);

  const neuronMap = useMemo(() => new Map(neurons.map((n) => [n.id, n])), [neurons]);

  const synapses = useMemo(() => {
    return SYNAPSE_SPECS.map((spec) => {
      const fromN = neuronMap.get(spec.from)!;
      const toN = neuronMap.get(spec.to)!;
      const p0 = { x: fromN.x, y: fromN.y };
      const p3 = { x: toN.x, y: toN.y };
      const dx = p3.x - p0.x;
      const dy = p3.y - p0.y;
      const sameCol = Math.abs(dx) < 10;

      const p1 = sameCol
        ? { x: p0.x + 75, y: p0.y + dy * 0.28 }
        : { x: p0.x + dx * 0.45, y: p0.y };
      const p2 = sameCol
        ? { x: p3.x + 75, y: p0.y + dy * 0.72 }
        : { x: p3.x - dx * 0.45, y: p3.y };

      const pathD = `M ${p0.x} ${p0.y} C ${p1.x} ${p1.y}, ${p2.x} ${p2.y}, ${p3.x} ${p3.y}`;
      const mid = evalCubicBezier(p0, p1, p2, p3, 0.5);

      return {
        ...spec,
        color: CATEGORY_COLORS[spec.category],
        p0,
        p1,
        p2,
        p3,
        pathD,
        mid,
      };
    });
  }, [neuronMap]);

  const selectedNeuron = selectedNeuronId ? neuronMap.get(selectedNeuronId) || null : null;

  const isSynapseConnected = (s: SynapseDef) =>
    !selectedNeuronId || s.from === selectedNeuronId || s.to === selectedNeuronId;

  const connectedNeuronIds = useMemo(() => {
    if (!selectedNeuronId) return null;
    const set = new Set<string>([selectedNeuronId]);
    synapses.forEach((s) => {
      if (s.from === selectedNeuronId) set.add(s.to);
      if (s.to === selectedNeuronId) set.add(s.from);
    });
    return set;
  }, [selectedNeuronId, synapses]);

  const latestAudit = auditLogs[0];

  return (
    <div className="space-y-4">
      {/* Top Neural HUD Strip */}
      <div className="bg-slate-950 rounded-2xl border border-slate-800 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-slate-100">
            <Cpu size={13} className="text-cyan-400" />
            Neural Data Routing · 12 Nodes
          </span>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cyan-950/60 border border-cyan-500/30 text-[11px] font-semibold text-cyan-300">
            <span className="w-2 h-2 rounded-full bg-[#22D3EE]" />
            Operations
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-violet-950/60 border border-violet-500/30 text-[11px] font-semibold text-violet-300">
            <span className="w-2 h-2 rounded-full bg-[#A78BFA]" />
            Finance & Alerts
          </span>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-950/60 border border-amber-500/30 text-[11px] font-semibold text-amber-300">
            <span className="w-2 h-2 rounded-full bg-[#FBBF24]" />
            Reports & DB
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedNeuronId && (
            <button
              type="button"
              onClick={() => setSelectedNeuronId(null)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 text-xs font-semibold transition-colors"
            >
              <RotateCcw size={13} />
              Show All
            </button>
          )}

          <button
            type="button"
            onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors tabular-nums"
          >
            <Gauge size={13} className="text-cyan-400" />
            {speedMultiplier}x Speed
          </button>

          <button
            type="button"
            onClick={() => setIsStreaming((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              isStreaming
                ? 'bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border-cyan-400/50'
                : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-700'
            }`}
          >
            {isStreaming ? <Pause size={13} /> : <Play size={13} />}
            {isStreaming ? 'Pause' : 'Stream'}
          </button>
        </div>
      </div>

      {/* Deep Charcoal Neural Network Canvas */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 overflow-hidden shadow-xl">
        <div className="bg-gradient-to-br from-[#070B14] via-[#0B1120] to-[#111827] overflow-x-auto">
          <svg
            viewBox="0 0 1120 540"
            className="w-full max-h-[560px] min-w-[760px] block select-none"
          >
            <defs>
              <pattern id="neural-dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="2" cy="2" r="1" fill="#334155" fillOpacity="0.45" />
              </pattern>

              <radialGradient id="neural-core-glow" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.12" />
                <stop offset="50%" stopColor="#A78BFA" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#070B14" stopOpacity="0" />
              </radialGradient>

              <filter id="neonGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Grid & Ambient Glow */}
            <rect width="1120" height="540" fill="url(#neural-dot-grid)" />
            <rect width="1120" height="540" fill="url(#neural-core-glow)" />

            {/* Layer Column Headers */}
            {LAYER_HEADERS.map((lh) => (
              <g key={lh.label} transform={`translate(${lh.x - 82}, 18)`}>
                <rect
                  width="164"
                  height="24"
                  rx="12"
                  fill="#0F172A"
                  fillOpacity="0.85"
                  stroke={lh.color}
                  strokeOpacity="0.35"
                />
                <text
                  x="82"
                  y="15.5"
                  textAnchor="middle"
                  fill={lh.color}
                  fontSize="9.5"
                  fontWeight="700"
                  letterSpacing="0.9"
                >
                  {lh.label}
                </text>
              </g>
            ))}

            {/* Synapse Pathways */}
            <g>
              {synapses.map((syn, idx) => {
                const connected = isSynapseConnected(syn);
                const opacity = selectedNeuronId ? (connected ? 0.9 : 0.1) : 0.38;
                return (
                  <g key={syn.id}>
                    <path
                      d={syn.pathD}
                      fill="none"
                      stroke={syn.color}
                      strokeWidth={connected && selectedNeuronId ? 2.4 : 1.5}
                      strokeOpacity={opacity}
                      filter={connected && selectedNeuronId ? 'url(#neonGlow)' : undefined}
                    />

                    {/* 4 Staggered Flowing Particles per Active Synapse */}
                    {connected &&
                      [0, 0.25, 0.5, 0.75].map((offset, pIdx) => {
                        const t = (animTime * 0.26 + offset + idx * 0.07) % 1;
                        const pt = evalCubicBezier(syn.p0, syn.p1, syn.p2, syn.p3, t);
                        return (
                          <g key={pIdx} transform={`translate(${pt.x}, ${pt.y})`}>
                            <circle
                              r={pIdx === 0 ? 4.2 : 3}
                              fill={syn.color}
                              fillOpacity="0.35"
                              filter="url(#neonGlow)"
                            />
                            <circle r={pIdx === 0 ? 2.3 : 1.7} fill="#FFFFFF" />
                          </g>
                        );
                      })}

                    {/* Floating Synapse Label on Selection */}
                    {selectedNeuronId && connected && (
                      <g transform={`translate(${syn.mid.x}, ${syn.mid.y})`}>
                        <rect
                          x={-Math.max(36, syn.label.length * 3.4 + 10)}
                          y="-9"
                          width={Math.max(72, syn.label.length * 6.8 + 20)}
                          height="18"
                          rx="9"
                          fill="#0F172A"
                          fillOpacity="0.92"
                          stroke={syn.color}
                          strokeOpacity="0.7"
                        />
                        <text
                          y="3.5"
                          textAnchor="middle"
                          fill="#F8FAFC"
                          fontSize="8.5"
                          fontWeight="600"
                        >
                          {syn.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </g>

            {/* Neuron Cores & Labels */}
            <g>
              {neurons.map((n, idx) => {
                const isSelected = selectedNeuronId === n.id;
                const isDimmed = Boolean(connectedNeuronIds && !connectedNeuronIds.has(n.id));
                const pulseScale = 1 + Math.sin(animTime * 2.4 + idx * 0.8) * 0.08;
                const pillW = Math.max(148, n.title.length * 6.5 + 24);

                return (
                  <g
                    key={n.id}
                    transform={`translate(${n.x}, ${n.y})`}
                    opacity={isDimmed ? 0.22 : 1}
                    onClick={() => setSelectedNeuronId((prev) => (prev === n.id ? null : n.id))}
                    onDoubleClick={() => navigate(n.route)}
                    className="cursor-pointer transition-opacity duration-200"
                  >
                    {/* Outer Pulsing Aura */}
                    <circle
                      r={27 * pulseScale}
                      fill={n.color}
                      fillOpacity={isSelected ? 0.24 : 0.12}
                      filter="url(#neonGlow)"
                    />

                    {/* Neon Ring */}
                    <circle
                      r={21}
                      fill="#0B1120"
                      stroke={n.color}
                      strokeWidth={isSelected ? 2.8 : 1.8}
                      filter="url(#neonGlow)"
                    />

                    {/* Inner Neuron Core */}
                    <circle r={9} fill={n.color} fillOpacity="0.9" />
                    <circle r={4} fill="#FFFFFF" />

                    {/* Live Alert Badge */}
                    {typeof n.alertCount === 'number' && n.alertCount > 0 && (
                      <g transform="translate(16, -16)">
                        <circle
                          r="10"
                          fill={n.hasCriticalAlert ? '#F43F5E' : '#F59E0B'}
                          stroke="#0B1120"
                          strokeWidth="2"
                        />
                        <text
                          y="3.5"
                          textAnchor="middle"
                          fill="#FFFFFF"
                          fontSize="9"
                          fontWeight="800"
                        >
                          {n.alertCount > 9 ? '9+' : n.alertCount}
                        </text>
                      </g>
                    )}

                    {/* Floating Dark-Glass Label Pill */}
                    <g transform={`translate(${-pillW / 2}, 29)`}>
                      <rect
                        width={pillW}
                        height="38"
                        rx="10"
                        fill="#0F172A"
                        fillOpacity="0.9"
                        stroke={isSelected ? n.color : '#334155'}
                        strokeWidth={isSelected ? 1.5 : 1}
                      />
                      <text
                        x={pillW / 2}
                        y="15"
                        textAnchor="middle"
                        fill="#F8FAFC"
                        fontSize="10.5"
                        fontWeight="700"
                      >
                        {n.title}
                      </text>
                      <text
                        x={pillW / 2}
                        y="29"
                        textAnchor="middle"
                        fill={n.color}
                        fontSize="9"
                        fontWeight="600"
                      >
                        {n.metric}
                      </text>
                    </g>
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Latest Pulse Footer Ticker */}
        <div className="px-4 py-2.5 bg-slate-900/90 border-t border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0 text-slate-300">
            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 text-[10px] font-bold uppercase shrink-0">
              <Radio size={11} className="animate-pulse" />
              Latest Pulse
            </span>
            {latestAudit ? (
              <span className="truncate">
                <strong className="text-white">{latestAudit.entity}</strong> · {latestAudit.summary}
              </span>
            ) : (
              <span className="text-slate-400">Listening for live farm activity across all 12 modules…</span>
            )}
          </div>
          <span className="text-[11px] text-slate-400 shrink-0">
            Click node to inspect · Double-click to open
          </span>
        </div>
      </div>

      {/* Selected Module Inspector */}
      {selectedNeuron && (
        <div className="bg-slate-900 text-slate-100 rounded-2xl border border-slate-700 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-md animate-in fade-in duration-150">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: selectedNeuron.color }}
              />
              <h3 className="font-bold text-base text-white">{selectedNeuron.title}</h3>
              <span className="px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[11px] font-semibold text-slate-300">
                Layer {selectedNeuron.layer}
              </span>
              <span className="text-xs font-mono text-cyan-300">{selectedNeuron.metric}</span>
            </div>
            <p className="text-xs text-slate-300 max-w-3xl">{selectedNeuron.description}</p>
          </div>

          <button
            type="button"
            onClick={() => navigate(selectedNeuron.route)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold transition-colors shrink-0 self-start sm:self-center"
          >
            Open {selectedNeuron.title}
            <ArrowUpRight size={14} />
          </button>
        </div>
      )}

      {/* Plain-Language System Guide */}
      <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-sage-900 uppercase tracking-wider">
          <Sparkles size={14} className="text-emerald-700" />
          How This Neural System Workflow Works
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white rounded-xl border border-cyan-200/80 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-800">
              <span className="w-2 h-2 rounded-full bg-cyan-500" />
              Layer 1 · Inputs
            </div>
            <p className="text-[11px] text-sage-600 leading-relaxed">
              Your core directories—<strong>Employees, Drivers, Lands, Groups, Plates, Ticket Owners,</strong> and <strong>Mills</strong>—supply clean master data to every operation.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-cyan-200/80 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-cyan-800">
              <span className="w-2 h-2 rounded-full bg-cyan-500" />
              Layer 2 · Operations
            </div>
            <p className="text-[11px] text-sage-600 leading-relaxed">
              Daily field activity runs here: <strong>Travels & Hauling</strong>, fixed-rate <strong>Work (Araw)</strong>, and <strong>Farm Store POS</strong> sales.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-violet-200/80 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-violet-800">
              <span className="w-2 h-2 rounded-full bg-violet-500" />
              Layer 3 · Finance & Alerts
            </div>
            <p className="text-[11px] text-sage-600 leading-relaxed">
              Operations automatically feed <strong>Debts & Loans</strong>, <strong>Expenses & Budgets</strong>, and <strong>Smart Alerts</strong> to flag due dates or low stock.
            </p>
          </div>

          <div className="bg-white rounded-xl border border-amber-200/80 p-3.5 space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Layer 4 · Outputs & DB
            </div>
            <p className="text-[11px] text-sage-600 leading-relaxed">
              Everything rolls up into <strong>Summaries & P&amp;L</strong> exports, an immutable <strong>Audit Trail</strong>, and <strong>Local SQLite / Firebase</strong> backups.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SystemWorkflowTab;
