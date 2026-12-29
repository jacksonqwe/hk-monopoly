import {
  BOARD_TILES,
  HK_MAP_VIEWBOX,
  MTR_LINE_META,
  NETWORK_EDGES,
  getTileById,
} from '@shared/boardData';
import { MTRLineCode } from '@shared/types';

export { HK_MAP_VIEWBOX, MTR_LINE_META };

export interface RegionCameraPreset {
  id: 'overview' | 'HKI' | 'KLN' | 'NTE' | 'NTW' | 'LANTAU';
  label: string;
  /** Target center in 2800x1800 SVG coordinates */
  cx: number;
  cy: number;
  zoom: number;
}

export const REGION_PRESETS: RegionCameraPreset[] = [
  { id: 'overview', label: '全景', cx: 1400, cy: 900, zoom: 1.0 },
  { id: 'HKI', label: '港島', cx: 1480, cy: 1380, zoom: 1.85 },
  { id: 'KLN', label: '九龍', cx: 1450, cy: 780, zoom: 1.95 },
  { id: 'NTE', label: '新界東', cx: 1960, cy: 480, zoom: 1.65 },
  { id: 'NTW', label: '新界西', cx: 520, cy: 440, zoom: 1.75 },
  { id: 'LANTAU', label: '大嶼山', cx: 420, cy: 960, zoom: 1.9 },
];

export interface RenderedNetworkEdge {
  id: string;
  fromId: number;
  toId: number;
  d: string;
  lineCode: MTRLineCode;
}

function buildOctilinearPath(x1: number, y1: number, x2: number, y2: number): string {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);

  if (adx < 6 || ady < 6 || Math.abs(adx - ady) < 18) {
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }

  const diag = Math.min(adx, ady);
  const sx = dx >= 0 ? 1 : -1;
  const sy = dy >= 0 ? 1 : -1;

  if (adx > ady) {
    const mx = x2 - sx * diag;
    return `M ${x1} ${y1} L ${mx} ${y1} L ${x2} ${y2}`;
  } else {
    const my = y2 - sy * diag;
    return `M ${x1} ${y1} L ${x1} ${my} L ${x2} ${y2}`;
  }
}

// Custom curved paths for dashed connectors that would otherwise look stark
function buildCustomEdgePath(fromId: number, toId: number, x1: number, y1: number, x2: number, y2: number): string | null {
  const pair = fromId < toId ? `${fromId}-${toId}` : `${toId}-${fromId}`;
  // 荃灣 (31) ↔ 屯門 (59): gentle arc across open NW corridor clear of 兆康/博覽館
  if (pair === '31-59') {
    return `M ${x1} ${y1} Q 340 385 ${x2} ${y2}`;
  }
  // 堅尼地城 (3) ↔ 太平山頂 (98): outer-west curve clear of 香港大學 & right-side Peak label
  if (pair === '3-98') {
    return `M ${x1} ${y1} Q 615 1445 ${x2} ${y2}`;
  }
  // 太平山頂 (98) ↔ 海怡半島 (96): clean short curve into South Horizons
  if (pair === '96-98') {
    return `M ${x1} ${y1} Q 855 1575 ${x2} ${y2}`;
  }
  return null;
}

export function buildNetworkEdges(): RenderedNetworkEdge[] {
  const edges: RenderedNetworkEdge[] = [];
  for (const e of NETWORK_EDGES) {
    const a = getTileById(e.fromId);
    const b = getTileById(e.toId);
    if (!a || !b) continue;
    const customD = buildCustomEdgePath(e.fromId, e.toId, a.x, a.y, b.x, b.y);
    edges.push({
      id: e.id,
      fromId: e.fromId,
      toId: e.toId,
      d: customD ?? buildOctilinearPath(a.x, a.y, b.x, b.y),
      lineCode: e.lineCode,
    });
  }
  return edges;
}

export function getTileCoords(tileId: number): { x: number; y: number } {
  const t = getTileById(tileId) ?? BOARD_TILES[0];
  return { x: t.x, y: t.y };
}
