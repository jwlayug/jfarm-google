import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  MapPin, Factory, Activity, RotateCcw, Play, Pause, Gauge, Truck, Shuffle
} from 'lucide-react';
import { useFarmData } from '../../context/FarmContext';
import { Travel } from '../../types';

interface LandWorldTabProps {
  travels?: Travel[];
  onSelectTravel?: (travel: Travel) => void;
}

interface Point {
  x: number;
  y: number;
}

interface LandNodeLayout {
  id: string;
  name: string;
  trips: number;
  tons: number;
  x: number;
  y: number;
  w: number;
  h: number;
  port: Point;
}

interface DestNodeLayout {
  id: string;
  name: string;
  color: string;
  trips: number;
  tons: number;
  x: number;
  y: number;
  w: number;
  h: number;
  port: Point;
}

interface ActiveRoute {
  key: string;
  landId: string;
  destId: string;
  color: string;
  travels: Travel[];
  points: Point[];
  cumLengths: number[];
  totalLength: number;
  pathD: string;
}

interface RoamingTruck {
  id: string;
  route: ActiveRoute;
  travel: Travel;
  driverName: string;
  phaseOffset: number;
  speedFactor: number;
}

function chaikinSmooth(pts: Point[], iterations = 2): Point[] {
  if (pts.length <= 2) return pts;
  let current = pts;
  for (let it = 0; it < iterations; it++) {
    const next: Point[] = [current[0]];
    for (let i = 0; i < current.length - 1; i++) {
      const p0 = current[i];
      const p1 = current[i + 1];
      next.push({ x: 0.75 * p0.x + 0.25 * p1.x, y: 0.75 * p0.y + 0.25 * p1.y });
      next.push({ x: 0.25 * p0.x + 0.75 * p1.x, y: 0.25 * p0.y + 0.75 * p1.y });
    }
    next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

function buildPolylineMetrics(points: Point[]): { cumLengths: number[]; totalLength: number; pathD: string } {
  const cumLengths: number[] = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    cumLengths.push(total);
  }
  const pathD =
    points.length > 0
      ? `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)} ` +
        points
          .slice(1)
          .map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
          .join(' ')
      : '';
  return { cumLengths, totalLength: total || 1, pathD };
}

function evalRouteAt(route: ActiveRoute, t: number): { pos: Point; angle: number } {
  const { points, cumLengths, totalLength } = route;
  if (points.length === 0) return { pos: { x: 0, y: 0 }, angle: 0 };
  if (points.length === 1) return { pos: points[0], angle: 0 };

  const targetDist = Math.max(0, Math.min(1, t)) * totalLength;
  let lo = 0;
  let hi = cumLengths.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (cumLengths[mid] <= targetDist) lo = mid;
    else hi = mid;
  }

  const segStart = cumLengths[lo];
  const segEnd = cumLengths[lo + 1] ?? totalLength;
  const segLen = Math.max(0.0001, segEnd - segStart);
  const alpha = (targetDist - segStart) / segLen;

  const pA = points[lo];
  const pB = points[lo + 1] ?? pA;
  const pos = {
    x: pA.x + (pB.x - pA.x) * alpha,
    y: pA.y + (pB.y - pA.y) * alpha,
  };
  const angle = (Math.atan2(pB.y - pA.y, pB.x - pA.x) * 180) / Math.PI;
  return { pos, angle };
}

function findObstacleAwarePath(
  start: Point,
  end: Point,
  obstacles: { id: string; x: number; y: number; w: number; h: number }[],
  startId: string,
  endId: string,
  svgWidth: number,
  svgHeight: number,
  roadUsage: Float32Array
): Point[] {
  const cell = 20;
  const cols = Math.ceil(svgWidth / cell);
  const rows = Math.ceil(svgHeight / cell);
  const totalCells = cols * rows;

  const blocked = new Uint8Array(totalCells);
  const pad = 8;

  for (const obs of obstacles) {
    if (obs.id === startId || obs.id === endId) continue;
    const c0 = Math.max(0, Math.floor((obs.x - pad) / cell));
    const c1 = Math.min(cols - 1, Math.floor((obs.x + obs.w + pad) / cell));
    const r0 = Math.max(0, Math.floor((obs.y - pad) / cell));
    const r1 = Math.min(rows - 1, Math.floor((obs.y + obs.h + pad) / cell));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        blocked[r * cols + c] = 1;
      }
    }
  }

  const sc = Math.max(0, Math.min(cols - 1, Math.floor(start.x / cell)));
  const sr = Math.max(0, Math.min(rows - 1, Math.floor(start.y / cell)));
  const ec = Math.max(0, Math.min(cols - 1, Math.floor(end.x / cell)));
  const er = Math.max(0, Math.min(rows - 1, Math.floor(end.y / cell)));

  const startIdx = sr * cols + sc;
  const endIdx = er * cols + ec;
  blocked[startIdx] = 0;
  blocked[endIdx] = 0;

  const gScore = new Float32Array(totalCells).fill(Infinity);
  const cameFrom = new Int32Array(totalCells).fill(-1);
  const closed = new Uint8Array(totalCells);
  gScore[startIdx] = 0;

  // Lightweight min-heap for A*
  const heap: { idx: number; f: number }[] = [
    { idx: startIdx, f: Math.hypot(ec - sc, er - sr) },
  ];

  const pushHeap = (node: { idx: number; f: number }) => {
    heap.push(node);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p].f <= heap[i].f) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };

  const popHeap = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      const n = heap.length;
      while (true) {
        let best = i;
        const l = 2 * i + 1;
        const r = 2 * i + 2;
        if (l < n && heap[l].f < heap[best].f) best = l;
        if (r < n && heap[r].f < heap[best].f) best = r;
        if (best === i) break;
        [heap[i], heap[best]] = [heap[best], heap[i]];
        i = best;
      }
    }
    return top;
  };

  const dirs = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, 1.414],
    [1, -1, 1.414],
    [-1, 1, 1.414],
    [-1, -1, 1.414],
  ];

  let found = false;
  while (heap.length > 0) {
    const curr = popHeap();
    if (curr.idx === endIdx) {
      found = true;
      break;
    }
    if (closed[curr.idx]) continue;
    closed[curr.idx] = 1;

    const cr = Math.floor(curr.idx / cols);
    const cc = curr.idx % cols;

    for (const [dc, dr, stepCost] of dirs) {
      const nc = cc + dc;
      const nr = cr + dr;
      if (nc < 0 || nc >= cols || nr < 0 || nr >= rows) continue;
      const nIdx = nr * cols + nc;
      if (closed[nIdx] || blocked[nIdx]) continue;

      // Prevent diagonal corner-cutting into blocked cells
      if (dc !== 0 && dr !== 0) {
        if (blocked[cr * cols + nc] || blocked[nr * cols + cc]) continue;
      }

      // Soft penalty for cells already used by other roads so roads separate cleanly
      const trafficPenalty = roadUsage[nIdx] * 1.4;
      const tentativeG = gScore[curr.idx] + stepCost + trafficPenalty;
      if (tentativeG < gScore[nIdx]) {
        cameFrom[nIdx] = curr.idx;
        gScore[nIdx] = tentativeG;
        const h = Math.hypot(ec - nc, er - nr);
        pushHeap({ idx: nIdx, f: tentativeG + h });
      }
    }
  }

  if (!found) {
    // Fallback gentle arc if completely boxed in
    const midX = (start.x + end.x) / 2 - (end.y - start.y) * 0.15;
    const midY = (start.y + end.y) / 2 + (end.x - start.x) * 0.15;
    return chaikinSmooth([start, { x: midX, y: midY }, end], 2);
  }

  const rawCells: number[] = [];
  let trace = endIdx;
  while (trace !== -1) {
    rawCells.push(trace);
    roadUsage[trace] += 1;
    if (trace === startIdx) break;
    trace = cameFrom[trace];
  }
  rawCells.reverse();

  const rawPoints: Point[] = rawCells.map((idx, i) => {
    if (i === 0) return start;
    if (i === rawCells.length - 1) return end;
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    return { x: c * cell + cell / 2, y: r * cell + cell / 2 };
  });

  // Simplify collinear points before Chaikin smoothing
  const simplified: Point[] = [rawPoints[0]];
  for (let i = 1; i < rawPoints.length - 1; i++) {
    const prev = simplified[simplified.length - 1];
    const curr = rawPoints[i];
    const next = rawPoints[i + 1];
    const cross = Math.abs((curr.x - prev.x) * (next.y - curr.y) - (curr.y - prev.y) * (next.x - curr.x));
    if (cross > 0.5) {
      simplified.push(curr);
    }
  }
  simplified.push(rawPoints[rawPoints.length - 1]);

  return chaikinSmooth(simplified, 2);
}

function truncateText(text: string, maxLen: number): string {
  if (!text) return '';
  return text.length > maxLen ? text.slice(0, maxLen - 1) + '…' : text;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed: number): () => number {
  let s = seed || 123456789;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function boxesOverlap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  pad: number
): boolean {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

const LandWorldTab: React.FC<LandWorldTabProps> = ({ travels: propTravels, onSelectTravel }) => {
  const { lands, destinations, employees, travels: contextTravels } = useFarmData();
  const sourceTravels = propTravels ?? contextTravels;

  const [selectedLandId, setSelectedLandId] = useState<string | null>(null);
  const [selectedDestId, setSelectedDestId] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(true);
  const [speedMultiplier, setSpeedMultiplier] = useState<1 | 2>(1);
  const [layoutSeed, setLayoutSeed] = useState(1);
  const [animTime, setAnimTime] = useState(0);

  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isRunning) {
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
  }, [isRunning, speedMultiplier]);

  const resolveLandId = (val: string): string | null => {
    if (!val) return null;
    const byId = lands.find((l) => l.id === val);
    if (byId) return byId.id;
    const byName = lands.find((l) => l.name.toLowerCase() === val.toLowerCase());
    return byName ? byName.id : null;
  };

  const resolveDestId = (val: string): string | null => {
    if (!val) return null;
    const byId = destinations.find((d) => d.id === val);
    if (byId) return byId.id;
    const byName = destinations.find((d) => d.name.toLowerCase() === val.toLowerCase());
    return byName ? byName.id : null;
  };

  const getLandName = (val: string) =>
    lands.find((l) => l.id === val || l.name === val)?.name || val || 'Unknown Land';

  const getDestName = (val: string) =>
    destinations.find((d) => d.id === val || d.name === val)?.name || val || 'Unknown Mill';

  const getDriverName = (driverId: string) =>
    employees.find((e) => e.id === driverId)?.name || driverId || 'Driver';

  const filteredTravels = useMemo(() => {
    return sourceTravels.filter((t) => {
      const lId = resolveLandId(t.land);
      const dId = resolveDestId(t.destination);
      if (selectedLandId && lId !== selectedLandId) return false;
      if (selectedDestId && dId !== selectedDestId) return false;
      return true;
    });
  }, [sourceTravels, lands, destinations, selectedLandId, selectedDestId]);

  const totalTons = useMemo(
    () => filteredTravels.reduce((sum, t) => sum + (t.tons || 0), 0),
    [filteredTravels]
  );

  // --- Organic Scattered Layout: Lands placed naturally around Central Mill Destinations ---
  const { landNodes, destNodes, svgHeight } = useMemo(() => {
    const landStats: Record<string, { trips: number; tons: number }> = {};
    const destStats: Record<string, { trips: number; tons: number }> = {};

    filteredTravels.forEach((t) => {
      const lId = resolveLandId(t.land);
      const dId = resolveDestId(t.destination);
      if (lId) {
        if (!landStats[lId]) landStats[lId] = { trips: 0, tons: 0 };
        landStats[lId].trips += 1;
        landStats[lId].tons += t.tons || 0;
      }
      if (dId) {
        if (!destStats[dId]) destStats[dId] = { trips: 0, tons: 0 };
        destStats[dId].trips += 1;
        destStats[dId].tons += t.tons || 0;
      }
    });

    const sortedLands = [...lands].sort((a, b) => a.name.localeCompare(b.name));
    const sortedDests = [...destinations].sort((a, b) => a.name.localeCompare(b.name));

    const landCount = sortedLands.length;
    const landW = landCount > 16 ? 126 : 138;
    const landH = 54;
    const computedHeight = Math.max(580, landCount > 14 ? 660 : 580);
    const cx = 500;
    const cy = computedHeight / 2 + 12;

    // 1. Center Hub: Mill Destinations (with slight organic stagger if >1)
    const destW = 152;
    const destH = 54;
    const destCount = sortedDests.length;

    const dNodes: DestNodeLayout[] = sortedDests.map((dest, idx) => {
      const stats = destStats[dest.id] || { trips: 0, tons: 0 };
      let x = cx - destW / 2;
      let y = cy - destH / 2;

      if (destCount === 2) {
        const gap = 22;
        x = cx - destW - gap / 2 + idx * (destW + gap);
        y += idx === 0 ? -10 : 12;
      } else if (destCount > 2) {
        const cols = destCount <= 4 ? 2 : 3;
        const rows = Math.ceil(destCount / cols);
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const gapX = 18;
        const gapY = 18;
        const totalW = cols * destW + (cols - 1) * gapX;
        const totalH = rows * destH + (rows - 1) * gapY;
        x = cx - totalW / 2 + col * (destW + gapX);
        y = cy - totalH / 2 + row * (destH + gapY);
      }

      return {
        id: dest.id,
        name: dest.name,
        color: dest.color || '#059669',
        trips: stats.trips,
        tons: stats.tons,
        x,
        y,
        w: destW,
        h: destH,
        port: { x: x + destW / 2, y: y + destH / 2 },
      };
    });

    // 2. Collision-Free Random / Organic Placement for Land Plots
    const occupied: { x: number; y: number; w: number; h: number }[] = dNodes.map((d) => ({
      x: d.x - 16,
      y: d.y - 16,
      w: d.w + 32,
      h: d.h + 32,
    }));

    const minX = 20;
    const maxX = 1000 - landW - 20;
    const minY = 50;
    const maxY = computedHeight - landH - 20;

    const lNodes: LandNodeLayout[] = sortedLands.map((land, idx) => {
      const rand = createPrng(hashString(`${land.id}-${layoutSeed}-${idx}`));
      let chosenX = minX + rand() * (maxX - minX);
      let chosenY = minY + rand() * (maxY - minY);

      // Try up to 140 candidate positions for a clean non-overlapping spot
      let found = false;
      for (let attempt = 0; attempt < 140; attempt++) {
        const candX = minX + rand() * (maxX - minX);
        const candY = minY + rand() * (maxY - minY);
        const cand = { x: candX, y: candY, w: landW, h: landH };
        const collides = occupied.some((box) => boxesOverlap(cand, box, 14));
        if (!collides) {
          chosenX = candX;
          chosenY = candY;
          found = true;
          break;
        }
      }

      if (!found) {
        // Fallback with smaller padding if canvas is very dense
        for (let attempt = 0; attempt < 80; attempt++) {
          const candX = minX + rand() * (maxX - minX);
          const candY = minY + rand() * (maxY - minY);
          const cand = { x: candX, y: candY, w: landW, h: landH };
          if (!occupied.some((box) => boxesOverlap(cand, box, 4))) {
            chosenX = candX;
            chosenY = candY;
            break;
          }
        }
      }

      occupied.push({ x: chosenX, y: chosenY, w: landW, h: landH });

      const pt = { x: chosenX + landW / 2, y: chosenY + landH / 2 };
      const stats = landStats[land.id] || { trips: 0, tons: 0 };

      const dirX = cx - pt.x;
      const dirY = cy - pt.y;
      const len = Math.hypot(dirX, dirY) || 1;
      const ux = dirX / len;
      const uy = dirY / len;
      const edgeScale = Math.min(
        Math.abs(ux) > 0.001 ? (landW / 2) / Math.abs(ux) : Infinity,
        Math.abs(uy) > 0.001 ? (landH / 2) / Math.abs(uy) : Infinity
      );

      return {
        id: land.id,
        name: land.name,
        trips: stats.trips,
        tons: stats.tons,
        x: chosenX,
        y: chosenY,
        w: landW,
        h: landH,
        port: {
          x: pt.x + ux * edgeScale,
          y: pt.y + uy * edgeScale,
        },
      };
    });

    return {
      landNodes: lNodes,
      destNodes: dNodes,
      svgHeight: computedHeight,
    };
  }, [lands, destinations, filteredTravels, layoutSeed]);

  // --- Active Obstacle-Aware Routes (Avoids crossing cards & separates roads) ---
  const activeRoutes = useMemo<ActiveRoute[]>(() => {
    const landMap = new Map<string, LandNodeLayout>(landNodes.map((n) => [n.id, n]));
    const destMap = new Map<string, DestNodeLayout>(destNodes.map((n) => [n.id, n]));
    const routeGroups = new Map<string, { landId: string; destId: string; travels: Travel[] }>();

    filteredTravels.forEach((t) => {
      const lId = resolveLandId(t.land);
      const dId = resolveDestId(t.destination);
      if (!lId || !dId) return;
      if (!landMap.has(lId) || !destMap.has(dId)) return;
      const key = `${lId}__${dId}`;
      const existing = routeGroups.get(key);
      if (existing) existing.travels.push(t);
      else routeGroups.set(key, { landId: lId, destId: dId, travels: [t] });
    });

    const obstacles = [
      ...landNodes.map((n) => ({ id: n.id, x: n.x, y: n.y, w: n.w, h: n.h })),
      ...destNodes.map((n) => ({ id: n.id, x: n.x, y: n.y, w: n.w, h: n.h })),
    ];

    const cell = 20;
    const roadUsage = new Float32Array(Math.ceil(1000 / cell) * Math.ceil(svgHeight / cell));

    const routes: ActiveRoute[] = [];
    routeGroups.forEach((group, key) => {
      const lNode = landMap.get(group.landId)!;
      const dNode = destMap.get(group.destId)!;
      const p0 = lNode.port;

      const dCx = dNode.x + dNode.w / 2;
      const dCy = dNode.y + dNode.h / 2;
      const dx = p0.x - dCx;
      const dy = p0.y - dCy;
      const len = Math.hypot(dx, dy) || 1;
      const ux = dx / len;
      const uy = dy / len;
      const dEdgeScale = Math.min(
        Math.abs(ux) > 0.001 ? (dNode.w / 2) / Math.abs(ux) : Infinity,
        Math.abs(uy) > 0.001 ? (dNode.h / 2) / Math.abs(uy) : Infinity
      );
      const p3 = {
        x: dCx + ux * dEdgeScale,
        y: dCy + uy * dEdgeScale,
      };

      const points = findObstacleAwarePath(
        p0,
        p3,
        obstacles,
        lNode.id,
        dNode.id,
        1000,
        svgHeight,
        roadUsage
      );
      const { cumLengths, totalLength, pathD } = buildPolylineMetrics(points);

      routes.push({
        key,
        landId: group.landId,
        destId: group.destId,
        color: dNode.color,
        travels: group.travels,
        points,
        cumLengths,
        totalLength,
        pathD,
      });
    });

    return routes;
  }, [filteredTravels, landNodes, destNodes, svgHeight]);

  // --- Up to 18 Simultaneous Moving Pulses ---
  const roamingTrucks = useMemo<RoamingTruck[]>(() => {
    if (activeRoutes.length === 0) return [];
    const MAX_PULSES = 18;
    const sortedRoutes = [...activeRoutes].sort((a, b) => b.travels.length - a.travels.length);

    const allocations = new Map<string, number>();
    if (sortedRoutes.length <= MAX_PULSES) {
      sortedRoutes.forEach((r) => allocations.set(r.key, 1));
      let remaining = MAX_PULSES - sortedRoutes.length;
      const totalDeliveries = sortedRoutes.reduce((sum, r) => sum + r.travels.length, 0);

      if (remaining > 0 && totalDeliveries > 0) {
        for (const r of sortedRoutes) {
          if (remaining <= 0) break;
          const share = Math.floor((r.travels.length / totalDeliveries) * (MAX_PULSES - sortedRoutes.length));
          const add = Math.min(remaining, share, Math.max(0, r.travels.length - 1));
          if (add > 0) {
            allocations.set(r.key, (allocations.get(r.key) || 1) + add);
            remaining -= add;
          }
        }
        let guard = 0;
        while (remaining > 0 && guard < 30) {
          let addedAny = false;
          for (const r of sortedRoutes) {
            if (remaining <= 0) break;
            const current = allocations.get(r.key) || 0;
            if (current < r.travels.length) {
              allocations.set(r.key, current + 1);
              remaining -= 1;
              addedAny = true;
            }
          }
          if (!addedAny) break;
          guard++;
        }
      }
    } else {
      sortedRoutes.slice(0, MAX_PULSES).forEach((r) => allocations.set(r.key, 1));
    }

    const pulses: RoamingTruck[] = [];
    sortedRoutes.forEach((route, rIdx) => {
      const count = allocations.get(route.key) || 0;
      for (let i = 0; i < count; i++) {
        const travel = route.travels[i % route.travels.length];
        const firstName = getDriverName(travel.driver).split(' ')[0];
        pulses.push({
          id: `${route.key}-${i}`,
          route,
          travel,
          driverName: truncateText(firstName, 12),
          phaseOffset: (i / Math.max(1, count)) + rIdx * 0.17,
          speedFactor: 0.14 + (rIdx % 3) * 0.018,
        });
      }
    });

    return pulses;
  }, [activeRoutes, employees]);

  const recentDeliveries = useMemo(() => {
    return [...filteredTravels]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .slice(0, 9);
  }, [filteredTravels]);

  const hasFilter = Boolean(selectedLandId || selectedDestId);

  return (
    <div className="space-y-4">
      {/* Top Workflow HUD Strip */}
      <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sage-200 text-xs font-semibold text-sage-800 shadow-2xs tabular-nums">
            <MapPin size={13} className="text-emerald-600" />
            {landNodes.length} Land Nodes
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white border border-sage-200 text-xs font-semibold text-sage-800 shadow-2xs tabular-nums">
            <Factory size={13} className="text-emerald-700" />
            {destNodes.length} Mill Nodes
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 shadow-2xs tabular-nums">
            <Activity size={13} className="text-emerald-600" />
            {roamingTrucks.length} Active Pulses · {filteredTravels.length} Deliveries ({totalTons.toFixed(2)} t)
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasFilter && (
            <button
              type="button"
              onClick={() => {
                setSelectedLandId(null);
                setSelectedDestId(null);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-semibold transition-colors"
            >
              <RotateCcw size={13} />
              Reset Filter
            </button>
          )}

          <button
            type="button"
            onClick={() => setLayoutSeed((s) => s + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-sage-100 border border-sage-200 text-sage-700 text-xs font-semibold transition-colors"
            title="Shuffle land positions"
          >
            <Shuffle size={13} className="text-emerald-700" />
            Shuffle
          </button>

          <button
            type="button"
            onClick={() => setSpeedMultiplier((s) => (s === 1 ? 2 : 1))}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-sage-100 border border-sage-200 text-sage-700 text-xs font-semibold transition-colors tabular-nums"
          >
            <Gauge size={13} className="text-emerald-700" />
            {speedMultiplier}x Speed
          </button>

          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              isRunning
                ? 'bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-700'
                : 'bg-white hover:bg-sage-100 text-sage-700 border-sage-200'
            }`}
          >
            {isRunning ? <Pause size={13} /> : <Play size={13} />}
            {isRunning ? 'Pause' : 'Run'}
          </button>
        </div>
      </div>

      {/* Light Emerald-Sage Dot-Matrix Orbital Canvas */}
      <div className="rounded-2xl border border-sage-300/80 bg-gradient-to-br from-[#F7FAF3] via-[#F1F6EA] to-[#E9F1DF] shadow-xs overflow-x-auto">
        <svg
          viewBox={`0 0 1000 ${svgHeight}`}
          className="w-full max-h-[640px] min-w-[700px] block select-none"
        >
          <defs>
            <pattern id="jfarm-dot-grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.15" fill="#9BB08F" fillOpacity="0.45" />
            </pattern>
            <filter id="jfarm-card-shadow" x="-10%" y="-10%" width="120%" height="125%">
              <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#1E293B" floodOpacity="0.07" />
            </filter>
            <filter id="jfarm-pulse-glow" x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="3" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Dot-Matrix Background */}
          <rect width="1000" height={svgHeight} fill="url(#jfarm-dot-grid)" />

          {/* Stage Header Pills */}
          <g transform="translate(20, 12)">
            <rect width="172" height="24" rx="12" fill="#FFFFFF" fillOpacity="0.9" stroke="#C5D5B9" />
            <text x="86" y="16" textAnchor="middle" fill="#3F513B" fontSize="9.5" fontWeight="700" letterSpacing="0.8">
              ORBIT · LAND PLOTS
            </text>
          </g>

          <g transform="translate(415, 12)">
            <rect width="170" height="24" rx="12" fill="#ECFDF5" stroke="#A7F3D0" />
            <text x="85" y="16" textAnchor="middle" fill="#047857" fontSize="9.5" fontWeight="700" letterSpacing="0.8">
              HUB · MILL DESTINATIONS
            </text>
          </g>

          {/* Radial Cubic Bezier Cables & Animated Flow */}
          <g>
            {activeRoutes.map((route) => (
              <g key={route.key}>
                <path
                  d={route.pathD}
                  fill="none"
                  stroke="#CBD5E1"
                  strokeOpacity="0.55"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <path
                  d={route.pathD}
                  fill="none"
                  stroke={route.color}
                  strokeOpacity="0.75"
                  strokeWidth="2.1"
                  strokeDasharray="7 9"
                  strokeDashoffset={-animTime * 48}
                  strokeLinecap="round"
                />
              </g>
            ))}
          </g>

          {/* Outer Orbit Land Plot Nodes */}
          <g>
            {landNodes.map((node) => {
              const isSelected = selectedLandId === node.id;
              const isDimmed = Boolean(selectedLandId && !isSelected);
              const isActive = node.trips > 0;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  opacity={isDimmed ? 0.35 : 1}
                  onClick={() => setSelectedLandId((prev) => (prev === node.id ? null : node.id))}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    width={node.w}
                    height={node.h}
                    rx="11"
                    fill="#FFFFFF"
                    fillOpacity="0.96"
                    stroke={isSelected ? '#059669' : isActive ? '#A7F3D0' : '#D5DEC9'}
                    strokeWidth={isSelected ? 2 : 1.2}
                    filter="url(#jfarm-card-shadow)"
                  />
                  {/* Left Emerald Accent Strip */}
                  <rect
                    x="0"
                    y="6"
                    width="4.5"
                    height={node.h - 12}
                    rx="2.25"
                    fill={isActive ? '#10B981' : '#94A3B8'}
                  />
                  <text
                    x="12"
                    y="22"
                    fill="#1E293B"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {truncateText(node.name, 16)}
                  </text>
                  <text
                    x="12"
                    y="39"
                    fill={isActive ? '#047857' : '#64748B'}
                    fontSize="9.5"
                    fontWeight="600"
                  >
                    {node.trips} {node.trips === 1 ? 'run' : 'runs'} · {node.tons.toFixed(1)}t
                  </text>
                  {/* Facing Output Port */}
                  <circle
                    cx={node.port.x - node.x}
                    cy={node.port.y - node.y}
                    r={isActive ? 4.5 : 3.5}
                    fill={isActive ? '#10B981' : '#CBD5E1'}
                    stroke="#FFFFFF"
                    strokeWidth="1.8"
                    filter={isActive ? 'url(#jfarm-pulse-glow)' : undefined}
                  />
                </g>
              );
            })}
          </g>

          {/* Central Hub Mill Nodes */}
          <g>
            {destNodes.map((node) => {
              const isSelected = selectedDestId === node.id;
              const isDimmed = Boolean(selectedDestId && !isSelected);
              const isActive = node.trips > 0;
              return (
                <g
                  key={node.id}
                  transform={`translate(${node.x}, ${node.y})`}
                  opacity={isDimmed ? 0.35 : 1}
                  onClick={() => setSelectedDestId((prev) => (prev === node.id ? null : node.id))}
                  className="cursor-pointer transition-opacity duration-200"
                >
                  <rect
                    width={node.w}
                    height={node.h}
                    rx="11"
                    fill="#FFFFFF"
                    fillOpacity="0.98"
                    stroke={isSelected ? node.color : isActive ? '#C5D5B9' : '#D5DEC9'}
                    strokeWidth={isSelected ? 2.2 : 1.3}
                    filter="url(#jfarm-card-shadow)"
                  />
                  {/* Right Destination Color Accent Strip */}
                  <rect
                    x={node.w - 4.5}
                    y="6"
                    width="4.5"
                    height={node.h - 12}
                    rx="2.25"
                    fill={node.color}
                  />
                  <text
                    x="12"
                    y="21"
                    fill="#1E293B"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {truncateText(node.name, 18)}
                  </text>
                  <g transform="translate(12, 28)">
                    <rect
                      width={node.w - 24}
                      height="17"
                      rx="8.5"
                      fill={isActive ? '#ECFDF5' : '#F1F5F9'}
                    />
                    <text
                      x="7"
                      y="11.5"
                      fill={isActive ? '#047857' : '#64748B'}
                      fontSize="9"
                      fontWeight="600"
                    >
                      {node.trips} deliveries · {node.tons.toFixed(1)}t
                    </text>
                  </g>
                </g>
              );
            })}
          </g>

          {/* Moving Pulses / Driver Badges */}
          <g>
            {roamingTrucks.map((pulse) => {
              const t = (animTime * pulse.speedFactor + pulse.phaseOffset) % 1;
              const { pos, angle } = evalRouteAt(pulse.route, t);
              const pillW = Math.max(54, pulse.driverName.length * 6.2 + 16);

              return (
                <g
                  key={pulse.id}
                  transform={`translate(${pos.x}, ${pos.y})`}
                  onClick={() => onSelectTravel?.(pulse.travel)}
                  className="cursor-pointer"
                >
                  {/* Glow Halo */}
                  <circle
                    r="13"
                    fill={pulse.route.color}
                    fillOpacity="0.18"
                    filter="url(#jfarm-pulse-glow)"
                  />

                  {/* Rotated Mini Sugarcane Truck */}
                  <g transform={`rotate(${angle})`}>
                    <rect
                      x="-10"
                      y="-6"
                      width="20"
                      height="12"
                      rx="3.5"
                      fill="#FFFFFF"
                      stroke={pulse.route.color}
                      strokeWidth="1.6"
                    />
                    <rect x="-8" y="-4" width="10" height="8" rx="1.5" fill={pulse.route.color} fillOpacity="0.85" />
                    <circle cx="5.5" cy="0" r="2" fill="#0F172A" />
                  </g>

                  {/* Floating Driver Name Pill */}
                  <g transform={`translate(${-pillW / 2}, -25)`}>
                    <rect
                      width={pillW}
                      height="16"
                      rx="8"
                      fill="#0F172A"
                      fillOpacity="0.86"
                    />
                    <text
                      x={pillW / 2}
                      y="11"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="8.5"
                      fontWeight="600"
                    >
                      {pulse.driverName}
                    </text>
                  </g>
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Active Deliveries Grid */}
      <div className="bg-[#F3F6F0] rounded-2xl border border-sage-300/70 p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-sage-800 uppercase tracking-wider">
            <Truck size={14} className="text-emerald-700" />
            Active Deliveries
            <span className="font-normal normal-case text-sage-500">
              (showing {recentDeliveries.length} of {filteredTravels.length})
            </span>
          </div>
        </div>

        {recentDeliveries.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {recentDeliveries.map((travel) => (
              <button
                key={travel.id}
                type="button"
                onClick={() => onSelectTravel?.(travel)}
                className="text-left bg-white hover:bg-emerald-50/50 rounded-xl border border-sage-200 hover:border-emerald-300 p-3.5 transition-all flex items-center justify-between gap-3 shadow-2xs"
              >
                <div className="min-w-0">
                  <div className="font-bold text-xs text-sage-900 truncate">
                    {travel.name || travel.date || 'Unnamed Travel'}
                  </div>
                  <div className="text-[11px] text-sage-600 mt-0.5 truncate">
                    {getLandName(travel.land)} → {getDestName(travel.destination)}
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-mono font-bold shrink-0 tabular-nums">
                  {(travel.tons || 0).toFixed(2)} t
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-dashed border-sage-200 py-8 text-center text-xs text-sage-500">
            No deliveries match the current selection.
          </div>
        )}
      </div>
    </div>
  );
};

export default LandWorldTab;
