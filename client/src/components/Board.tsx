import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, useReducedMotion } from 'framer-motion';
import {
  ArrowRight,
  Coffee,
  Compass,
  Crosshair,
  Dices,
  Droplets,
  Focus,
  Gavel,
  HelpCircle,
  KeyRound,
  Landmark,
  Lock,
  Maximize2,
  Minus,
  Percent,
  Plus,
  Sparkles,
  Star,
  Tag,
  Trees,
  X,
  Zap,
} from 'lucide-react';
import {
  BOARD_TILES,
  COLOR_GROUP_HEX,
  COLOR_GROUP_NAMES,
  JAIL_BAIL,
  MTR_LINE_META,
  START_TILE_ID,
  STAR_FIRST_SPAWN_DAY,
  TARGET_MAX_REWARD,
  formatHKD,
  getBuildEligibility,
  getPassingTollAmount,
  getTileById,
  getWeeklyPropertyIncome,
} from '@shared/boardData';
import { BoardTileData, PlayerState, PropertyColorGroup, PropertyState, RoomState } from '@shared/types';
import {
  HK_MAP_VIEWBOX,
  REGION_PRESETS,
  buildNetworkEdges,
  getTileCoords,
} from '../data/tileCoordinates';
import { ActionModal } from './ActionModal';
import { Dice3D } from './Dice3D';
import { IsometricBuilding } from './IsometricBuilding';
import { BoardToken } from './BoardToken';
import { MtrEmblem } from './SvgIcons';

interface BoardProps {
  roomState: RoomState;
  playerId: string | null;
  highlightedPlayerId?: string | null;
  onClearPlayerHighlight?: () => void;
  selectedTileGroup?: PropertyColorGroup | null;
  focusTileRequest?: { tileId: number; nonce: number } | null;
  onSelectTile: (tile: BoardTileData) => void;
  onRollDice: () => void;
  onChoosePath: (nextTileId: number) => void;
  onPayBail: () => void;
  onBuyProperty: () => void;
  onSkipProperty: () => void;
  onConfirmCard: () => void;
  onBuildHouse: (tileId: number) => void;
  onSkipBuild: () => void;
  onRespondCardChoice: (useVoucher: boolean) => void;
  onPawnTap: () => void;
  onDiceRattle: () => void;
}

const LABEL_CLASSES: Record<'top' | 'bottom' | 'left' | 'right', string> = {
  top: 'bottom-full mb-1 left-1/2 -translate-x-1/2 text-center items-center',
  bottom: 'top-full mt-1 left-1/2 -translate-x-1/2 text-center items-center',
  left: 'right-full mr-1.5 top-1/2 -translate-y-1/2 text-right items-end',
  right: 'left-full ml-1.5 top-1/2 -translate-y-1/2 text-left items-start',
};

interface GroupDotStatus {
  tileId: number;
  ownerColor: string | null;
}

const MtrStationNode: React.FC<{
  tile: BoardTileData;
  xPct: number;
  yPct: number;
  propertyState?: PropertyState;
  owner?: PlayerState;
  groupDots: GroupDotStatus[];
  isHighlighted: boolean;
  isPathOption: boolean;
  isGroupMatch: boolean;
  isPlayerMatch: boolean;
  isDimmed: boolean;
  isOverviewLOD: boolean;
  labelMode: 'hover' | 'all';
  isHoveredSelf: boolean;
  isLandingRipple: boolean;
  canUpgrade: boolean;
  onHoverGroup: (group: PropertyColorGroup | null) => void;
  onHoverStation: (tile: BoardTileData | null, anchorRect?: DOMRect) => void;
  onClick: (tile: BoardTileData) => void;
}> = ({
  tile,
  xPct,
  yPct,
  propertyState,
  owner,
  groupDots,
  isHighlighted,
  isPathOption,
  isGroupMatch,
  isPlayerMatch,
  isDimmed,
  isOverviewLOD,
  labelMode,
  isHoveredSelf,
  isLandingRipple,
  canUpgrade,
  onHoverGroup,
  onHoverStation,
  onClick,
}) => {
  const isInterchange = Boolean(tile.isInterchange);
  const lineColor = MTR_LINE_META[tile.line]?.color ?? '#D4AF37';
  const groupColor = tile.colorGroup ? COLOR_GROUP_HEX[tile.colorGroup] : null;
  const ringColor = isGroupMatch && groupColor ? groupColor : lineColor;
  const secondLineColor =
    tile.lines.length >= 2 ? MTR_LINE_META[tile.lines[1]]?.color ?? '#FCEBB6' : ringColor;
  const labelSide = tile.labelSide ?? 'top';
  const ownerInitial = owner?.name?.trim().charAt(0) || '業';

  // In 'hover' mode (default): hide all permanent labels at rest; show compact contextual name pill
  // ONLY on the hovered node, sister group stations, player-territory matches, path options, or the active player's tile.
  const showLabel =
    labelMode === 'all'
      ? !isOverviewLOD ||
        isInterchange ||
        isHighlighted ||
        isPathOption ||
        isGroupMatch ||
        isPlayerMatch ||
        tile.type === 'go' ||
        tile.type === 'jail'
      : isHoveredSelf || isGroupMatch || isPlayerMatch || isPathOption || isHighlighted;

  const showPrice =
    labelMode === 'all' && (!isOverviewLOD || isGroupMatch || isPlayerMatch);

  return (
    <button
      type="button"
      onMouseEnter={(e) => {
        if (tile.colorGroup) onHoverGroup(tile.colorGroup);
        onHoverStation(tile, e.currentTarget.getBoundingClientRect());
      }}
      onMouseLeave={() => {
        if (tile.colorGroup) onHoverGroup(null);
        onHoverStation(null);
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick(tile);
      }}
      style={{
        left: `${xPct}%`,
        top: `${yPct}%`,
        opacity: isDimmed ? 0.28 : 1,
      }}
      className={`group absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-150 focus:outline-none cursor-pointer select-none before:content-[''] before:absolute before:-inset-2.5 before:rounded-full ${
        isPathOption
          ? 'z-35 scale-[1.25]'
          : isPlayerMatch
            ? 'z-35 scale-[1.22]'
            : isGroupMatch
              ? 'z-30 scale-[1.2]'
              : isHighlighted
                ? 'z-25 scale-[1.16]'
                : isInterchange
                  ? 'z-20 hover:z-35 hover:scale-[1.15]'
                  : 'z-15 hover:z-35 hover:scale-[1.18]'
      }`}
    >
      {/* Crisp Expanding On-Map Station Ripple Ring when Pawn Lands */}
      {isLandingRipple && (
        <span
          className="pointer-events-none absolute -inset-5 rounded-full animate-ping"
          style={{
            border: `2.5px solid ${owner?.color ?? groupColor ?? lineColor}`,
            boxShadow: `0 0 18px ${owner?.color ?? groupColor ?? lineColor}`,
          }}
        />
      )}

      {/* Pulsing Aura for Active / Path / Group / Player Territory Highlight */}
      {(isHighlighted || isPathOption || isGroupMatch || isPlayerMatch) && (
        <span
          className="pointer-events-none absolute -inset-2.5 rounded-full animate-ping"
          style={{
            backgroundColor: isPathOption
              ? 'rgba(52,211,153,0.55)'
              : isPlayerMatch && owner
                ? `${owner.color}70`
                : isGroupMatch && groupColor
                  ? `${groupColor}75`
                  : 'rgba(212,175,55,0.45)',
          }}
        />
      )}

      {/* Owner Territory Halo & Bold Glowing Plinth (Visible even at Overview LOD!) */}
      {owner && (
        <>
          <span
            className="pointer-events-none absolute -inset-[7px] rounded-full"
            style={{
              background: `radial-gradient(circle, ${owner.color}42 0%, ${owner.color}14 55%, transparent 75%)`,
            }}
          />
          <span
            className="pointer-events-none absolute -inset-[3.5px] rounded-full"
            style={{
              border: `2.2px solid ${owner.color}`,
              boxShadow: `0 0 11px ${owner.color}, inset 0 0 4px ${owner.color}`,
            }}
          />
        </>
      )}

      {/* Pulsing Upgradeable Badge on Eligible Owned Stations during Player's Turn */}
      {canUpgrade && (
        <span
          className="pointer-events-none absolute -top-2.5 -right-2.5 z-35 px-1 py-[0.5px] rounded-full bg-gradient-to-r from-[#10B981] to-[#D4AF37] text-[#041411] border border-[#FFF8DC] shadow-[0_0_10px_rgba(52,211,153,0.9)] font-serif-hk font-black text-[7px] leading-none animate-pulse whitespace-nowrap"
        >
          {isOverviewLOD ? '▲' : '▲可升級'}
        </span>
      )}

      {/* 2.5D Isometric SVG Miniature Building / Owner Flag Rising Above Owned Station */}
      {owner && propertyState && (
        <div
          className="pointer-events-none absolute left-1/2 -translate-x-1/2 z-25"
          style={{
            bottom: isOverviewLOD ? '85%' : '92%',
          }}
        >
          <IsometricBuilding
            houses={propertyState.houses}
            ownerColor={owner.color}
            ownerInitial={ownerInitial}
            compact={isOverviewLOD}
          />
        </div>
      )}

      {/* Iconic MTR Double-Ring Interchange Capsule OR Compact Station Circle */}
      {isInterchange ? (
        <div
          className="relative flex items-center justify-center rounded-full bg-[#FAF7F0] px-1 h-[18px] min-w-[28px] gap-0.5"
          style={{
            border: `2px solid ${
              isPathOption
                ? '#34D399'
                : isGroupMatch && groupColor
                  ? groupColor
                  : '#FCEBB6'
            }`,
            boxShadow:
              isGroupMatch && groupColor
                ? `0 0 14px ${groupColor}, 0 2px 4px rgba(0,0,0,0.8)`
                : isHighlighted || isPathOption
                  ? '0 0 14px rgba(212,175,55,0.95), 0 2px 4px rgba(0,0,0,0.8)'
                  : '0 2px 0 rgba(0,0,0,0.7), 0 3px 6px rgba(0,0,0,0.6)',
          }}
        >
          <span
            className="w-2.5 h-2.5 rounded-full border-[2px] bg-[#FAF7F0]"
            style={{ borderColor: lineColor }}
          />
          <span
            className="w-2.5 h-2.5 rounded-full border-[2px] bg-[#FAF7F0]"
            style={{ borderColor: secondLineColor }}
          />
        </div>
      ) : (
        <div
          className="relative rounded-full flex items-center justify-center bg-[#FAF7F0]"
          style={{
            width: isOverviewLOD ? '12px' : '16px',
            height: isOverviewLOD ? '12px' : '16px',
            border: `2.5px solid ${isPathOption ? '#34D399' : ringColor}`,
            boxShadow:
              isGroupMatch && groupColor
                ? `0 0 13px ${groupColor}`
                : isHighlighted || isPathOption
                  ? `0 0 12px ${isPathOption ? 'rgba(52,211,153,0.95)' : 'rgba(212,175,55,0.9)'}`
                  : '0 1.5px 0 rgba(0,0,0,0.65)',
          }}
        >
          {!isOverviewLOD && (
            <div style={{ color: ringColor }}>
              {tile.type === 'go' && <Compass className="w-2.5 h-2.5" strokeWidth={2.5} />}
              {tile.type === 'jail' && <Lock className="w-2.5 h-2.5" strokeWidth={2.5} />}
              {tile.type === 'freeParking' && <Trees className="w-2.5 h-2.5" strokeWidth={2.5} />}
              {tile.type === 'mtr' && <MtrEmblem className="w-2.5 h-2.5" />}
              {tile.type === 'utility' &&
                (tile.id === 40 ? (
                  <Zap className="w-2.5 h-2.5" strokeWidth={2.5} />
                ) : (
                  <Droplets className="w-2.5 h-2.5" strokeWidth={2.5} />
                ))}
              {tile.type === 'chance' && <HelpCircle className="w-2.5 h-2.5" strokeWidth={2.5} />}
              {tile.type === 'fate' && <Sparkles className="w-2.5 h-2.5" strokeWidth={2.5} />}
              {tile.type === 'tax' && <Landmark className="w-2.5 h-2.5" strokeWidth={2.5} />}
              {tile.type === 'dividend_boost' && <Percent className="w-2.5 h-2.5" strokeWidth={2.6} />}
              {tile.type === 'mini_auction' && <Gavel className="w-2.5 h-2.5" strokeWidth={2.5} />}
              {tile.type === 'supply_choice' && <Coffee className="w-2.5 h-2.5" strokeWidth={2.5} />}
              {tile.type === 'property' && (
                <span className="block w-1.5 h-1.5 rounded-full" style={{ backgroundColor: ringColor }} />
              )}
            </div>
          )}
        </div>
      )}

      {/* Crisp Station Label with Left-Side Group Color Accent Bar & Mini Group Ownership Dots */}
      {showLabel && (
        <div
          className={`pointer-events-none absolute flex flex-col whitespace-nowrap rounded bg-[#041210]/92 shadow-[0_1.5px_5px_rgba(0,0,0,0.9)] ${
            groupColor ? 'pl-1.5 pr-1 py-[1.5px]' : 'px-1 py-[1px]'
          } ${LABEL_CLASSES[labelSide]}`}
          style={{
            border:
              isGroupMatch && groupColor
                ? `1px solid ${groupColor}`
                : '1px solid rgba(212,175,55,0.26)',
            borderLeft: groupColor ? `4px solid ${groupColor}` : undefined,
            boxShadow:
              isGroupMatch && groupColor
                ? `0 0 8px ${groupColor}55, 0 1.5px 4px rgba(0,0,0,0.9)`
                : undefined,
          }}
        >
          <span
            className={`font-serif-hk font-bold leading-tight tracking-tight ${
              isInterchange ? 'text-[10px]' : 'text-[8.5px]'
            } ${
              isPathOption
                ? 'text-[#6EE7B7]'
                : isHighlighted || isInterchange || isGroupMatch
                  ? 'text-[#FCEBB6]'
                  : 'text-[#FAF7F0]'
            }`}
          >
            {tile.name}
          </span>
          {showPrice && (tile.price || tile.taxAmount || tile.type === 'go') && (
            <div className="flex items-center gap-1 mt-[1px]">
              <span className="font-sans-ui tabular-nums text-[7px] font-semibold text-[#E8C663] leading-none">
                {tile.type === 'go'
                  ? '起點樞紐'
                  : tile.price
                    ? formatHKD(tile.price)
                    : formatHKD(tile.taxAmount!)}
              </span>
              {groupDots.length > 0 && (
                <span className="inline-flex items-center gap-[2px]">
                  {groupDots.map((dot) => (
                    <span
                      key={dot.tileId}
                      className="inline-block w-[4.5px] h-[4.5px] rounded-full"
                      style={
                        dot.ownerColor
                          ? {
                              backgroundColor: dot.ownerColor,
                              border: '0.6px solid rgba(255,255,255,0.75)',
                            }
                          : {
                              backgroundColor: 'transparent',
                              border: `0.8px solid ${groupColor ?? '#94A3B8'}`,
                              opacity: 0.75,
                            }
                      }
                    />
                  ))}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </button>
  );
};

const PAWN_OFFSETS: [number, number][] = [
  [-11, -12],
  [11, -12],
  [-10, 4],
  [10, 4],
];

export const Board: React.FC<BoardProps> = ({
  roomState,
  playerId,
  highlightedPlayerId = null,
  onClearPlayerHighlight,
  selectedTileGroup = null,
  focusTileRequest = null,
  onSelectTile,
  onRollDice,
  onChoosePath,
  onPayBail,
  onBuyProperty,
  onSkipProperty,
  onConfirmCard,
  onBuildHouse,
  onSkipBuild,
  onRespondCardChoice,
  onPawnTap,
  onDiceRattle,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [visualPositions, setVisualPositions] = useState<Record<string, number>>(() =>
    Object.fromEntries(roomState.players.map((p) => [p.id, p.position]))
  );
  const [hoppingPlayerId, setHoppingPlayerId] = useState<string | null>(null);
  const [hopTick, setHopTick] = useState(0);
  const [landedRippleTileId, setLandedRippleTileId] = useState<number | null>(null);
  const [submittingPath, setSubmittingPath] = useState(false);

  // Map Label Mode & Hover/Territory Highlighting
  const [labelMode, setLabelMode] = useState<'hover' | 'all'>('hover');
  const [hoveredGroup, setHoveredGroup] = useState<PropertyColorGroup | null>(null);
  const [hoveredStation, setHoveredStation] = useState<{
    tile: BoardTileData;
    anchorRect: DOMRect;
  } | null>(null);
  const hoverCardRef = useRef<HTMLDivElement | null>(null);
  const [hoverCardSize, setHoverCardSize] = useState<{ w: number; h: number }>({ w: 248, h: 215 });
  const [isDraggingMap, setIsDraggingMap] = useState(false);

  // Camera System: Smooth Follow Mode (default) + Free Zoom/Pan + Quick Region Jumps
  const [followMode, setFollowMode] = useState(true);
  const [zoom, setZoom] = useState(1.85);
  const [cameraCenter, setCameraCenter] = useState({ x: 1220, y: 1270 }); // starts at 金鐘
  const [activeRegion, setActiveRegion] = useState<string>('follow');

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origCx: number; origCy: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origCx: 1400,
    origCy: 900,
  });

  const animatingPlayerIdRef = useRef<string | null>(null);
  const lastAnimatedMoveId = useRef<string | null>(roomState.lastMove?.id ?? null);
  const moveTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const onPawnTapRef = useRef(onPawnTap);
  const onDiceRattleRef = useRef(onDiceRattle);
  onPawnTapRef.current = onPawnTap;
  onDiceRattleRef.current = onDiceRattle;

  const networkEdges = useMemo(() => buildNetworkEdges(), []);

  useEffect(() => {
    setSubmittingPath(false);
  }, [roomState.pendingPathChoice?.fromTileId, roomState.pendingPathChoice?.remainingSteps, roomState.phase]);

  useEffect(() => {
    setVisualPositions((prev) => {
      const next = { ...prev };
      for (const p of roomState.players) {
        if (p.id !== animatingPlayerIdRef.current) {
          next[p.id] = p.position;
        }
      }
      return next;
    });
  }, [roomState.players]);

  const lastMoveId = roomState.lastMove?.id ?? null;
  useEffect(() => {
    const mv = roomState.lastMove;
    if (!mv || !lastMoveId || lastMoveId === lastAnimatedMoveId.current) return;
    lastAnimatedMoveId.current = lastMoveId;

    moveTimersRef.current.forEach(clearTimeout);
    moveTimersRef.current = [];

    if (mv.isInitialRoll) {
      onDiceRattleRef.current();
    }

    const steps = mv.path;
    if (steps.length === 0) {
      animatingPlayerIdRef.current = null;
      setHoppingPlayerId(null);
      setVisualPositions((prev) => ({ ...prev, [mv.playerId]: mv.to }));
      return;
    }

    animatingPlayerIdRef.current = mv.playerId;
    setVisualPositions((prev) => ({ ...prev, [mv.playerId]: mv.from }));

    const startDelay = mv.isInitialRoll ? 680 : 60;
    const stepMs = 175;

    steps.forEach((tileId, idx) => {
      const t = setTimeout(() => {
        setHoppingPlayerId(mv.playerId);
        setVisualPositions((prev) => ({ ...prev, [mv.playerId]: tileId }));
        setHopTick((k) => k + 1);
        onPawnTapRef.current();
      }, startDelay + idx * stepMs);
      moveTimersRef.current.push(t);
    });

    const endTimer = setTimeout(() => {
      animatingPlayerIdRef.current = null;
      setHoppingPlayerId(null);
      setVisualPositions((prev) => ({ ...prev, [mv.playerId]: mv.to }));
      setLandedRippleTileId(mv.to);
      const clearRipple = setTimeout(() => {
        setLandedRippleTileId((cur) => (cur === mv.to ? null : cur));
      }, 1600);
      moveTimersRef.current.push(clearRipple);
    }, startDelay + steps.length * stepMs + 130);
    moveTimersRef.current.push(endTimer);
  }, [lastMoveId]);

  useEffect(() => {
    return () => {
      moveTimersRef.current.forEach(clearTimeout);
    };
  }, []);

  const activePlayer = roomState.players[roomState.currentTurnIndex];
  const isMyTurn = activePlayer?.id === playerId;

  // Smooth Follow Camera tracks active player's visual hopping position
  const activeVisualPos = activePlayer
    ? visualPositions[activePlayer.id] ?? activePlayer.position
    : START_TILE_ID;

  useEffect(() => {
    if (!followMode) return;
    const coords = getTileCoords(activeVisualPos);
    setCameraCenter(coords);
  }, [followMode, activeVisualPos]);

  const clampCenter = (cx: number, cy: number) => ({
    x: Math.max(180, Math.min(HK_MAP_VIEWBOX.width - 180, cx)),
    y: Math.max(140, Math.min(HK_MAP_VIEWBOX.height - 140, cy)),
  });

  const applyZoom = (nextZoom: number) => {
    setHoveredStation(null);
    const clamped = Math.max(0.55, Math.min(3.0, Math.round(nextZoom * 100) / 100));
    setZoom(clamped);
    if (clamped <= 1.0) {
      setFollowMode(false);
      setActiveRegion('overview');
      setCameraCenter({ x: HK_MAP_VIEWBOX.width / 2, y: HK_MAP_VIEWBOX.height / 2 });
    }
  };

  const handleWheelZoom = (e: React.WheelEvent) => {
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    applyZoom(zoom + delta);
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return;
    setFollowMode(false);
    setActiveRegion('custom');
    setIsDraggingMap(true);
    setHoveredStation(null);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origCx: cameraCenter.x,
      origCy: cameraCenter.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current.active || !viewportRef.current) return;
    const rect = viewportRef.current.getBoundingClientRect();
    const scaleX = HK_MAP_VIEWBOX.width / (rect.width * zoom);
    const scaleY = HK_MAP_VIEWBOX.height / (rect.height * zoom);
    const nx = dragRef.current.origCx - (e.clientX - dragRef.current.startX) * scaleX;
    const ny = dragRef.current.origCy - (e.clientY - dragRef.current.startY) * scaleY;
    setCameraCenter(clampCenter(nx, ny));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
    setIsDraggingMap(false);
  };

  const jumpToRegion = (presetId: string) => {
    if (presetId === 'follow') {
      setFollowMode(true);
      setActiveRegion('follow');
      setZoom(1.85);
      const targetPos = activePlayer
        ? visualPositions[activePlayer.id] ?? activePlayer.position
        : START_TILE_ID;
      setCameraCenter(getTileCoords(targetPos));
      return;
    }
    const preset = REGION_PRESETS.find((r) => r.id === presetId);
    if (!preset) return;
    setFollowMode(false);
    setActiveRegion(preset.id);
    setZoom(preset.zoom);
    setCameraCenter({ x: preset.cx, y: preset.cy });
  };

  const handleChoosePathOnce = (nextTileId: number) => {
    if (submittingPath) return;
    setSubmittingPath(true);
    onChoosePath(nextTileId);
  };

  useEffect(() => {
    if (!focusTileRequest) return;
    const coords = getTileCoords(focusTileRequest.tileId);
    setFollowMode(false);
    setActiveRegion('custom');
    setZoom(2.15);
    setCameraCenter(coords);
  }, [focusTileRequest]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setHoveredStation(null);
        onClearPlayerHighlight?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClearPlayerHighlight]);

  useLayoutEffect(() => {
    if (!hoveredStation || !hoverCardRef.current) return;
    const r = hoverCardRef.current.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      setHoverCardSize((prev) =>
        Math.abs(prev.w - r.width) > 2 || Math.abs(prev.h - r.height) > 2
          ? { w: r.width, h: r.height }
          : prev
      );
    }
  }, [hoveredStation?.tile.id]);

  const playersById = useMemo(
    () => Object.fromEntries(roomState.players.map((p) => [p.id, p])),
    [roomState.players]
  );

  const groupSummaries = useMemo(() => {
    const map = new Map<PropertyColorGroup, BoardTileData[]>();
    for (const t of BOARD_TILES) {
      if (!t.colorGroup) continue;
      const list = map.get(t.colorGroup) ?? [];
      list.push(t);
      map.set(t.colorGroup, list);
    }
    return (Object.keys(COLOR_GROUP_NAMES) as PropertyColorGroup[])
      .filter((g) => (map.get(g)?.length ?? 0) > 0)
      .map((group) => {
        const tiles = map.get(group)!;
        const cx = tiles.reduce((s, t) => s + t.x, 0) / tiles.length;
        const cy = tiles.reduce((s, t) => s + t.y, 0) / tiles.length;
        const dots: GroupDotStatus[] = tiles.map((t) => {
          const prop = roomState.properties[t.id];
          const o = prop ? playersById[prop.ownerId] : undefined;
          return { tileId: t.id, ownerColor: o?.color ?? null };
        });
        const firstOwnerId = roomState.properties[tiles[0].id]?.ownerId;
        const isMonopoly =
          Boolean(firstOwnerId) &&
          tiles.every((t) => roomState.properties[t.id]?.ownerId === firstOwnerId);
        const monopolyOwner = isMonopoly && firstOwnerId ? playersById[firstOwnerId] : undefined;
        return {
          group,
          name: COLOR_GROUP_NAMES[group],
          hex: COLOR_GROUP_HEX[group],
          tiles,
          cx,
          cy,
          dots,
          isMonopoly,
          monopolyOwner,
        };
      });
  }, [roomState.properties, playersById]);

  const groupDotsByGroup = useMemo(() => {
    const rec: Partial<Record<PropertyColorGroup, GroupDotStatus[]>> = {};
    for (const g of groupSummaries) {
      rec[g.group] = g.dots;
    }
    return rec;
  }, [groupSummaries]);

  const activeGroupHighlight = hoveredGroup ?? selectedTileGroup;
  const highlightedPlayer = highlightedPlayerId ? playersById[highlightedPlayerId] : null;

  const tileOccupants = useMemo(() => {
    const map = new Map<number, string[]>();
    roomState.players.forEach((p) => {
      if (p.isBankrupt) return;
      const pos = visualPositions[p.id] ?? p.position;
      const list = map.get(pos) ?? [];
      list.push(p.id);
      map.set(pos, list);
    });
    return map;
  }, [roomState.players, visualPositions]);

  const pathChoice =
    roomState.phase === 'CHOOSING_PATH' && roomState.pendingPathChoice
      ? roomState.pendingPathChoice
      : null;

  // Convert SVG cameraCenter into CSS percentage translation relative to center (50%, 50%)
  const txPct = 50 - (cameraCenter.x / HK_MAP_VIEWBOX.width) * 100;
  const tyPct = 50 - (cameraCenter.y / HK_MAP_VIEWBOX.height) * 100;
  const isOverviewLOD = zoom < 1.15;

  return (
    <div
      onWheel={handleWheelZoom}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      className="relative w-full h-full flex items-center justify-center p-1 pb-12 sm:pb-14 overflow-hidden cursor-grab active:cursor-grabbing"
    >
      <div
        className="board-2d-flat relative rounded-2xl p-[5px] bg-gradient-to-br from-[#E8C663] via-[#A98233] to-[#5C4312]"
        style={{
          width: 'min(98.5%, 1260px, calc((100vh - 96px) * 1.555))',
          aspectRatio: `${HK_MAP_VIEWBOX.width} / ${HK_MAP_VIEWBOX.height}`,
        }}
      >
        {/* Clipped Map Tabletop Viewport */}
        <div
          ref={viewportRef}
          className="relative w-full h-full rounded-[11px] overflow-hidden border border-[#D4AF37]/45"
          style={{
            background:
              'radial-gradient(ellipse 80% 72% at 50% 50%, #0D2D27 0%, #071D1A 55%, #041210 100%)',
          }}
        >
          {/* Smooth Follow / Pan / Zoom Vector Layer */}
          <div
            className="relative w-full h-full"
            style={{
              transform: `scale(${zoom}) translate(${txPct.toFixed(2)}%, ${tyPct.toFixed(2)}%)`,
              transformOrigin: 'center center',
              transition: dragRef.current.active
                ? 'none'
                : 'transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)',
              transformStyle: 'preserve-3d',
            }}
          >
            {/* SVG Layer: 2800x1800 Multi-Line Full Hong Kong MTR Network */}
            <svg
              viewBox={`0 0 ${HK_MAP_VIEWBOX.width} ${HK_MAP_VIEWBOX.height}`}
              className="absolute inset-0 w-full h-full select-none pointer-events-none"
              preserveAspectRatio="none"
            >
              <defs>
                <linearGradient id="harbour-band-full" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#051E26" stopOpacity="0.45" />
                  <stop offset="50%" stopColor="#0E4250" stopOpacity="0.82" />
                  <stop offset="100%" stopColor="#051E26" stopOpacity="0.45" />
                </linearGradient>

                <pattern id="mtr-full-grid" width="80" height="80" patternUnits="userSpaceOnUse">
                  <path
                    d="M 80 0 L 0 0 0 80"
                    fill="none"
                    stroke="rgba(212, 175, 55, 0.045)"
                    strokeWidth="1"
                  />
                </pattern>
              </defs>

              <rect width="2800" height="1800" fill="url(#mtr-full-grid)" />

              {/* Victoria Harbour Schematic Band */}
              <g>
                <path
                  d="M 0 1070 L 820 1070 L 940 1045 L 1850 1045 L 2000 1095 L 2800 1095 L 2800 1205 L 2000 1205 L 1850 1165 L 940 1165 L 820 1190 L 0 1190 Z"
                  fill="url(#harbour-band-full)"
                />
                <line x1="0" y1="1070" x2="820" y2="1070" stroke="#53B7E8" strokeOpacity="0.22" strokeWidth="1.5" />
                <line x1="940" y1="1045" x2="1850" y2="1045" stroke="#53B7E8" strokeOpacity="0.22" strokeWidth="1.5" />
                <line x1="940" y1="1165" x2="1850" y2="1165" stroke="#53B7E8" strokeOpacity="0.22" strokeWidth="1.5" />
                <text
                  x="1660"
                  y="1115"
                  textAnchor="middle"
                  fill="#FCEBB6"
                  fillOpacity="0.25"
                  fontSize="24"
                  letterSpacing="12"
                  fontFamily="'Noto Serif TC', serif"
                  fontWeight="700"
                >
                  維多利亞港
                </text>
              </g>

              {/* Subtle Zone Watermarks */}
              <g fill="#FCEBB6" fillOpacity="0.14" fontFamily="'Noto Serif TC', serif" fontWeight="700">
                <text x="370" y="135" fontSize="26" letterSpacing="10">新界西</text>
                <text x="1950" y="135" fontSize="26" letterSpacing="10">新界東</text>
                <text x="1550" y="715" fontSize="24" letterSpacing="10">九龍核心</text>
                <text x="290" y="1205" fontSize="24" letterSpacing="10">大嶼山</text>
                <text x="2080" y="1520" fontSize="26" letterSpacing="10">香港島</text>
              </g>

              {/* All Heavy-Rail MTR Lines + Landmark Spurs + Pedestrian Interchanges */}
              <g
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
                style={{
                  opacity: highlightedPlayerId || activeGroupHighlight ? 0.34 : 1,
                  transition: 'opacity 180ms ease',
                }}
              >
                {networkEdges.map((edge) => {
                  const meta = MTR_LINE_META[edge.lineCode];
                  const isChoiceEdge = Boolean(
                    pathChoice &&
                      ((pathChoice.fromTileId === edge.fromId && pathChoice.options.includes(edge.toId)) ||
                        (pathChoice.fromTileId === edge.toId && pathChoice.options.includes(edge.fromId)))
                  );
                  if (edge.lineCode === 'LINK') {
                    return (
                      <path
                        key={edge.id}
                        d={edge.d}
                        stroke={isChoiceEdge ? '#34D399' : '#38BDF8'}
                        strokeWidth={isChoiceEdge ? 10 : 6}
                        strokeDasharray="16 12"
                        strokeOpacity={0.82}
                      />
                    );
                  }
                  if (edge.lineCode === 'WALK') {
                    return (
                      <path
                        key={edge.id}
                        d={edge.d}
                        stroke={isChoiceEdge ? '#34D399' : '#FCEBB6'}
                        strokeWidth={isChoiceEdge ? 10 : 6}
                        strokeDasharray="10 10"
                        strokeOpacity={0.85}
                      />
                    );
                  }
                  if (meta.style === 'double') {
                    return (
                      <g key={edge.id}>
                        <path d={edge.d} stroke={meta.color} strokeWidth={isChoiceEdge ? 16 : 12} />
                        <path
                          d={edge.d}
                          stroke={isChoiceEdge ? '#34D399' : meta.secondaryColor ?? '#FCEBB6'}
                          strokeWidth="4"
                        />
                      </g>
                    );
                  }
                  if (meta.style === 'dashed') {
                    return (
                      <path
                        key={edge.id}
                        d={edge.d}
                        stroke={isChoiceEdge ? '#34D399' : meta.color}
                        strokeWidth={isChoiceEdge ? 11 : 7.5}
                        strokeDasharray="16 12"
                        strokeOpacity={0.9}
                      />
                    );
                  }
                  return (
                    <path
                      key={edge.id}
                      d={edge.d}
                      stroke={isChoiceEdge ? '#34D399' : meta.color}
                      strokeWidth={isChoiceEdge ? 14 : 9.5}
                      strokeOpacity={0.92}
                    />
                  );
                })}
              </g>
            </svg>

            {/* All 104 Unified MTR & Landmark Station Nodes */}
            {BOARD_TILES.map((tile) => {
              const xPct = (tile.x / HK_MAP_VIEWBOX.width) * 100;
              const yPct = (tile.y / HK_MAP_VIEWBOX.height) * 100;
              const propState = roomState.properties[tile.id];
              const owner = propState ? playersById[propState.ownerId] : undefined;
              const isHighlighted =
                roomState.pendingAction?.tileId === tile.id ||
                (activePlayer && activeVisualPos === tile.id);
              const isPathOption = Boolean(isMyTurn && pathChoice && pathChoice.options.includes(tile.id));
              const isPlayerMatch = Boolean(highlightedPlayerId && propState?.ownerId === highlightedPlayerId);
              const isGroupMatch = Boolean(!highlightedPlayerId && activeGroupHighlight && tile.colorGroup === activeGroupHighlight);
              const isDimmed = Boolean(
                (highlightedPlayerId && !isPlayerMatch && !isPathOption) ||
                  (!highlightedPlayerId && activeGroupHighlight && !isGroupMatch && !isPathOption)
              );
              const groupDots = tile.colorGroup ? groupDotsByGroup[tile.colorGroup] ?? [] : [];
              const canUpgrade =
                Boolean(playerId && propState?.ownerId === playerId) &&
                getBuildEligibility(roomState, playerId, tile.id).canBuild;

              return (
                <MtrStationNode
                  key={tile.id}
                  tile={tile}
                  xPct={xPct}
                  yPct={yPct}
                  propertyState={propState}
                  owner={owner}
                  groupDots={groupDots}
                  isHighlighted={Boolean(isHighlighted)}
                  isPathOption={isPathOption}
                  isGroupMatch={isGroupMatch}
                  isPlayerMatch={isPlayerMatch}
                  isDimmed={isDimmed}
                  isOverviewLOD={isOverviewLOD}
                  labelMode={labelMode}
                  isHoveredSelf={hoveredStation?.tile.id === tile.id}
                  isLandingRipple={landedRippleTileId === tile.id}
                  canUpgrade={canUpgrade}
                  onHoverGroup={setHoveredGroup}
                  onHoverStation={(t, rect) => {
                    if (!t || !rect || isDraggingMap) {
                      setHoveredStation(null);
                    } else {
                      setHoveredStation({ tile: t, anchorRect: rect });
                    }
                  }}
                  onClick={(clickedTile) => {
                    if (isPathOption) {
                      handleChoosePathOnce(clickedTile.id);
                    } else {
                      onSelectTile(clickedTile);
                    }
                  }}
                />
              );
            })}

            {/* Glowing Mario Party Directional Branch Arrows on Map */}
            {pathChoice &&
              isMyTurn &&
              pathChoice.options.map((targetId) => {
                const fromTile = getTileById(pathChoice.fromTileId);
                const toTile = getTileById(targetId);
                if (!fromTile || !toTile) return null;

                const midX = ((fromTile.x * 0.40 + toTile.x * 0.60) / HK_MAP_VIEWBOX.width) * 100;
                const midY = ((fromTile.y * 0.40 + toTile.y * 0.60) / HK_MAP_VIEWBOX.height) * 100;
                const angleDeg =
                  (Math.atan2(toTile.y - fromTile.y, toTile.x - fromTile.x) * 180) / Math.PI;

                return (
                  <motion.button
                    key={`arrow-${targetId}`}
                    type="button"
                    disabled={submittingPath}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleChoosePathOnce(targetId);
                    }}
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: [1, 1.12, 1], opacity: 1 }}
                    transition={{ scale: { repeat: Infinity, duration: 1.1 }, opacity: { duration: 0.2 } }}
                    style={{ left: `${midX}%`, top: `${midY}%` }}
                    className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 z-50 flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-gradient-to-r from-[#10B981] to-[#D4AF37] text-[#081A14] border border-[#FFF8DC] shadow-[0_0_18px_rgba(52,211,153,0.95)] font-serif-hk font-black text-[9.5px] whitespace-nowrap cursor-pointer"
                  >
                    <span>{toTile.name}</span>
                    <ArrowRight
                      className="w-3 h-3 stroke-[3]"
                      style={{ transform: `rotate(${angleDeg}deg)` }}
                    />
                  </motion.button>
                );
              })}

            {/* Sculpted 3D-Style Luxury Board Tokens (depth-sorted so front pieces overlap back pieces) */}
            {roomState.players
              .filter((p) => !p.isBankrupt)
              .map((player) => {
                const pos = visualPositions[player.id] ?? player.position;
                const coord = getTileCoords(pos);
                const xPercent = (coord.x / HK_MAP_VIEWBOX.width) * 100;
                const yPercent = (coord.y / HK_MAP_VIEWBOX.height) * 100;

                const occupants = tileOccupants.get(pos) ?? [player.id];
                const idxInTile = occupants.indexOf(player.id);
                const tileProp = roomState.properties[pos];
                const hasTallBuilding = Boolean(tileProp && tileProp.houses > 0);
                const [offsetX, offsetY] =
                  occupants.length === 1
                    ? hasTallBuilding
                      ? [13, -12]
                      : [0, -10]
                    : PAWN_OFFSETS[idxInTile % PAWN_OFFSETS.length];
                const isActive = activePlayer?.id === player.id;
                const sortY = coord.y + offsetY * 3;
                const tokenZIndex = 30 + Math.round((sortY / HK_MAP_VIEWBOX.height) * 15) + (isActive ? 5 : 0);

                return {
                  player,
                  xPercent,
                  yPercent,
                  offsetX,
                  offsetY,
                  isActive,
                  tokenZIndex,
                };
              })
              .sort((a, b) => a.tokenZIndex - b.tokenZIndex)
              .map(({ player, xPercent, yPercent, offsetX, offsetY, isActive, tokenZIndex }) => (
                <BoardToken
                  key={player.id}
                  player={player}
                  xPercent={xPercent}
                  yPercent={yPercent}
                  hopTick={hoppingPlayerId === player.id ? hopTick : 0}
                  isHopping={hoppingPlayerId === player.id}
                  isActive={isActive}
                  offsetX={offsetX}
                  offsetY={offsetY}
                  zIndex={tokenZIndex}
                />
              ))}
            {/* Pulsing Gold Target Station Bounty Beacon (Visible even in hover label mode) */}
            {roomState.phase === 'CHOOSING_PATH' && pathChoice && activePlayer && (
              <div className="px-2.5 py-1 rounded-lg text-[11px] font-serif-hk font-black bg-[#10B981]/25 border border-[#34D399]/80 text-[#A7F3D0] tabular-nums flex items-center gap-1.5 shadow-sm">
                <span className="w-2 h-2 rounded-full bg-[#34D399] animate-pulse" />
                <span>
                  {isMyTurn ? '揀路線' : `${activePlayer.name} 揀路線`} · 剩餘 {pathChoice.remainingSteps} 步
                </span>
              </div>
            )}
            {/* 1. Star Station Marker (Warm-Gold Pulsing 5-Point Star) */}
            {roomState.starStation && (() => {
              const sCoord = getTileCoords(roomState.starStation.tileId);
              const sx = (sCoord.x / HK_MAP_VIEWBOX.width) * 100;
              const sy = (sCoord.y / HK_MAP_VIEWBOX.height) * 100;
              return (
                <div
                  data-marker="star-station"
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10"
                  style={{ left: `${sx}%`, top: `${sy}%` }}
                >
                  <div className="w-8 h-8 rounded-full border-2 border-[#F5C542] animate-ping opacity-75" />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="w-5 h-5 rounded-full bg-[#071D17]/92 border border-[#F5C542] shadow-[0_0_14px_#F5C542] flex items-center justify-center">
                      <Star className="w-3 h-3 fill-[#F5C542] text-[#FFF6DC]" />
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* 2. Target Bounty Marker (Emerald Target-Reticle, Gold Boost when Rolled Over) */}
            {roomState.targetStation && (() => {
              const tCoord = getTileCoords(roomState.targetStation.tileId);
              const tx = (tCoord.x / HK_MAP_VIEWBOX.width) * 100;
              const ty = (tCoord.y / HK_MAP_VIEWBOX.height) * 100;
              const boosted =
                (roomState.targetStation.unclaimedDays ?? 0) >= 1 ||
                roomState.targetStation.reward >= TARGET_MAX_REWARD;
              return (
                <div
                  data-marker="target-station"
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 z-10"
                  style={{ left: `${tx}%`, top: `${ty}%` }}
                >
                  <div
                    className={`w-8 h-8 rounded-full border-2 animate-ping opacity-70 ${
                      boosted ? 'border-[#F5D77A]' : 'border-[#34D399]'
                    }`}
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div
                      className={`w-5 h-5 rounded-full bg-[#041813]/92 border flex items-center justify-center ${
                        boosted
                          ? 'border-[#F5D77A] shadow-[0_0_14px_rgba(245,215,122,0.85)]'
                          : 'border-[#34D399] shadow-[0_0_12px_rgba(52,211,153,0.85)]'
                      }`}
                    >
                      <Crosshair className="w-3 h-3 text-[#34D399]" strokeWidth={2.4} />
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* Row 1 (Top-Left): Compact Side-by-Side Objective Pills (Star + Bounty) */}
          <div className="pointer-events-auto absolute top-2.5 left-2.5 z-30 flex items-center gap-1.5 rounded-xl bg-[#041411]/92 border border-[#D4AF37]/45 backdrop-blur-md p-1 shadow-lg">
            {roomState.phase === 'CHOOSING_PATH' && pathChoice && activePlayer && (
              <div className="px-2 py-1 rounded-lg text-[11px] font-serif-hk font-black bg-[#10B981]/25 border border-[#34D399]/80 text-[#A7F3D0] tabular-nums flex items-center gap-1 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-[#34D399] animate-pulse" />
                <span>
                  {isMyTurn ? '揀路線' : `${activePlayer.name}`} · {pathChoice.remainingSteps}步
                </span>
              </div>
            )}

            {/* Star Station Pill (Warm Gold Active OR Dimmed Cooldown Countdown) */}
            {roomState.starStation ? (() => {
              const sTile = getTileById(roomState.starStation.tileId);
              if (!sTile) return null;
              return (
                <motion.button
                  key={`star-${sTile.id}`}
                  type="button"
                  data-pill="star-station"
                  title={`星星站：${sTile.name}（停在即得 +1 星）`}
                  initial={prefersReducedMotion ? false : { scale: 1.09 }}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 20 }}
                  onClick={() => {
                    const coords = getTileCoords(sTile.id);
                    setFollowMode(false);
                    setActiveRegion('custom');
                    setZoom(2.15);
                    setCameraCenter(coords);
                  }}
                  className="px-2 py-1 rounded-lg text-[11px] font-serif-hk font-black bg-[#F5C542]/18 border border-[#F5C542]/80 text-[#FFF6DC] hover:bg-[#F5C542]/30 transition-colors cursor-pointer flex items-center gap-1 whitespace-nowrap shadow-[0_0_10px_rgba(245,197,66,0.22)]"
                >
                  <Star className="w-3 h-3 fill-[#F5C542] text-[#F5C542] shrink-0" />
                  <span>{sTile.name}</span>
                </motion.button>
              );
            })() : roomState.starRespawnDay != null ? (() => {
              const daysLeft = Math.max(1, roomState.starRespawnDay - roomState.dayNumber);
              const tip =
                roomState.lastStarTileId == null
                  ? `第 ${STAR_FIRST_SPAWN_DAY} 日起登場`
                  : `冷卻中 · 第 ${roomState.starRespawnDay} 日登場`;
              return (
                <div
                  data-pill="star-station-cooldown"
                  title={tip}
                  className="px-2 py-1 rounded-lg text-[11px] font-serif-hk font-bold bg-[#081F19]/80 border border-[#C5A059]/35 text-[#F4EFE6]/65 tabular-nums flex items-center gap-1 whitespace-nowrap select-none cursor-default"
                >
                  <Star className="w-3 h-3 text-[#C5A059]/65 shrink-0" />
                  <span>{daysLeft}日後</span>
                </div>
              );
            })() : null}

            {/* Target Bounty Pill (Emerald / Gold Rollover) */}
            {roomState.targetStation && (() => {
              const target = roomState.targetStation;
              const tTile = getTileById(target.tileId);
              if (!tTile) return null;
              const unclaimedDays = target.unclaimedDays ?? 0;
              const isCapped = target.reward >= TARGET_MAX_REWARD;
              const isBoosted = unclaimedDays >= 1 || isCapped;
              return (
                <motion.button
                  key={`target-${target.tileId}-${target.reward}`}
                  type="button"
                  data-pill="target-station"
                  title={`目標賞金：${tTile.name}（停在即獎 +${formatHKD(target.reward)}）`}
                  initial={isBoosted ? { scale: 1.07 } : false}
                  animate={{ scale: 1 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 22 }}
                  onClick={() => {
                    const coords = getTileCoords(tTile.id);
                    setFollowMode(false);
                    setActiveRegion('custom');
                    setZoom(2.15);
                    setCameraCenter(coords);
                  }}
                  className={`px-2 py-1 rounded-lg text-[11px] font-serif-hk font-black transition-colors cursor-pointer tabular-nums flex items-center gap-1 whitespace-nowrap ${
                    isCapped
                      ? 'bg-gradient-to-r from-[#10B981]/30 to-[#D4AF37]/30 border border-[#F5D77A] text-[#FFF6DC] shadow-[0_0_14px_rgba(245,215,122,0.45)] hover:brightness-110'
                      : isBoosted
                        ? 'bg-[#10B981]/22 border border-[#F5D77A]/80 text-[#ECFDF5] shadow-[0_0_10px_rgba(52,211,153,0.3)] hover:bg-[#10B981]/32'
                        : 'bg-[#10B981]/16 border border-[#34D399]/65 text-[#D1FAE5] hover:bg-[#10B981]/28'
                  }`}
                >
                  <Crosshair className="w-3 h-3 text-[#34D399] shrink-0" />
                  <span>{tTile.name}</span>
                  <span className="text-[#34D399]">+{formatHKD(target.reward)}</span>
                  {isCapped ? (
                    <span className="px-1 py-0.5 rounded bg-[#D4AF37] text-[#14100A] text-[9px] font-black leading-none">
                      滿額
                    </span>
                  ) : unclaimedDays >= 1 ? (
                    <span className="px-1 py-0.5 rounded bg-[#D4AF37]/30 border border-[#F5D77A]/60 text-[#FCEBB6] text-[9px] font-bold leading-none">
                      疊{unclaimedDays}日
                    </span>
                  ) : null}
                </motion.button>
              );
            })()}
          </div>

          {/* Row 2 (Top-Left, Below Objectives): Quick Region Jump Bar — zero collision with Right Toolbar */}
          <div className="pointer-events-auto absolute top-12 left-2.5 z-25 flex items-center gap-0.5 rounded-xl bg-[#041411]/86 border border-[#D4AF37]/35 backdrop-blur-md p-1 shadow-md">
            {REGION_PRESETS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => jumpToRegion(r.id)}
                className={`px-2 py-0.5 rounded-lg text-[10.5px] font-serif-hk font-bold transition-colors cursor-pointer whitespace-nowrap ${
                  activeRegion === r.id
                    ? 'bg-[#D4AF37] text-[#14100A]'
                    : 'text-[#F4EFE6]/80 hover:text-[#FCEBB6] hover:bg-[#D4AF37]/15'
                }`}
              >
                {r.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => jumpToRegion('follow')}
              className={`px-2 py-0.5 rounded-lg text-[10.5px] font-serif-hk font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                followMode
                  ? 'bg-[#2E7D5B] text-[#F4EFE6]'
                  : 'text-[#6EE7B7] hover:bg-[#2E7D5B]/25'
              }`}
            >
              <Focus className="w-3 h-3" />
              <span>跟隨我</span>
            </button>
          </div>

          {/* Active Filter Banner (Player Territory) */}
          {highlightedPlayer && (
            <div className="pointer-events-auto absolute top-14 left-1/2 -translate-x-1/2 z-35 flex items-center gap-2 rounded-full bg-[#041411]/95 border border-[#D4AF37]/70 px-3 py-1 shadow-[0_6px_24px_rgba(0,0,0,0.75)] backdrop-blur-md">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: highlightedPlayer.color }}
              />
              <span className="font-serif-hk font-bold text-[11px] text-[#FCEBB6] whitespace-nowrap">
                領地高亮：{highlightedPlayer.name}
              </span>
              <button
                type="button"
                onClick={() => onClearPlayerHighlight?.()}
                className="px-1.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[10px] text-[#FAF7F0] flex items-center gap-0.5 cursor-pointer"
              >
                <X className="w-2.5 h-2.5" />
                <span>重設</span>
              </button>
            </div>
          )}

          {/* Right Map Controls: Station Label Mode + Zoom (Top-Right — Unscaled) */}
          <div className="pointer-events-auto absolute top-2.5 right-2.5 z-35 flex flex-col items-end gap-1.5">
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {/* Hover-Only vs Show-All Station Labels Toggle */}
              <button
                type="button"
                onClick={() => setLabelMode((m) => (m === 'hover' ? 'all' : 'hover'))}
                title="切換站名顯示方式（預設懸停顯示，保持地圖整潔）"
                className={`px-2.5 py-1.5 rounded-xl border text-[10.5px] font-serif-hk font-bold flex items-center gap-1 shadow-lg backdrop-blur-md transition-colors cursor-pointer ${
                  labelMode === 'all'
                    ? 'bg-[#D4AF37] text-[#14100A] border-[#FFF3C4]'
                    : 'bg-[#041411]/92 text-[#FCEBB6] border-[#D4AF37]/45 hover:bg-[#0D2B22]'
                }`}
              >
                <Tag className="w-3 h-3" />
                <span>{labelMode === 'hover' ? '站名：懸停' : '站名：全顯'}</span>
              </button>

              {/* Zoom Controls */}
              <div className="flex items-center gap-0.5 rounded-xl bg-[#041411]/92 border border-[#D4AF37]/40 backdrop-blur-md p-1 shadow-lg">
                <button
                  type="button"
                  onClick={() => applyZoom(zoom + 0.3)}
                  disabled={zoom >= 3.0}
                  title="放大地圖"
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-[#FCEBB6] hover:bg-[#D4AF37]/20 disabled:opacity-35 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
                <span className="font-sans-ui tabular-nums text-[10px] text-[#FCEBB6]/80 px-1">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => applyZoom(zoom - 0.3)}
                  disabled={zoom <= 0.55}
                  title="縮小地圖"
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-[#FCEBB6] hover:bg-[#D4AF37]/20 disabled:opacity-35 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => jumpToRegion('overview')}
                  title="全景地圖"
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-[#FCEBB6] hover:bg-[#D4AF37]/20 cursor-pointer"
                >
                  <Maximize2 className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Center Pinned Dock (Outside Pan/Zoom/3D Transform — Always Crisp & Clickable) */}
      <div className="pointer-events-auto absolute bottom-2 left-1/2 -translate-x-1/2 z-50 max-w-[96%]">
        {roomState.phase === 'CHOOSING_PATH' && pathChoice && activePlayer ? null : roomState.phase === 'ACTION_REQUIRED' && roomState.pendingAction ? (
          <ActionModal
            pendingAction={roomState.pendingAction}
            isMyTurn={isMyTurn}
            activePlayerName={activePlayer?.name ?? ''}
            properties={roomState.properties}
            onBuy={onBuyProperty}
            onSkip={onSkipProperty}
            onConfirmCard={onConfirmCard}
            onBuildHouse={onBuildHouse}
            onSkipBuild={onSkipBuild}
            onRespondCardChoice={onRespondCardChoice}
          />
        ) : (
          <div className="glass-emerald rounded-2xl px-4 py-1.5 shadow-[0_18px_48px_rgba(0,0,0,0.8)] flex items-center gap-3.5">
            <Dice3D
              value={roomState.lastDice}
              rollKey={roomState.lastMove?.id ?? 0}
              rolling={roomState.phase === 'MOVING'}
            />

            <div className="h-9 w-[1px] bg-[#D4AF37]/25" />

            <div className="min-w-[148px] flex flex-col items-center justify-center">
              {roomState.phase === 'WAITING_ROLL' && activePlayer && (
                isMyTurn ? (
                  <div className="flex items-center gap-2">
                    {activePlayer.inJail && activePlayer.cash >= JAIL_BAIL && (
                      <button
                        type="button"
                        onClick={onPayBail}
                        className="px-3 py-2 rounded-xl bg-[#7C4D3A] hover:bg-[#6A4030] text-[#F4EFE6] border border-[#D4AF37] text-xs font-serif-hk font-bold flex items-center gap-1 shadow-md transition-all cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>保釋</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onRollDice}
                      title={activePlayer.inJail ? '擲出 ≥10 點可免費出獄，或繳付 $500 保釋金' : '擲骰前進'}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#E8C663] via-[#D4AF37] to-[#B38928] hover:brightness-110 active:scale-[0.98] text-[#14100A] font-serif-hk font-black text-sm tracking-widest flex items-center gap-2 shadow-[0_8px_24px_rgba(212,175,55,0.35)] transition-all cursor-pointer"
                    >
                      <Dices className="w-4 h-4" />
                      <span>{activePlayer.inJail ? '≥10 點出獄' : '擲骰'}</span>
                    </button>
                  </div>
                ) : (
                  <div className="px-3.5 py-1.5 rounded-full bg-[#061511]/85 border border-[#D4AF37]/35 text-xs text-[#F4EFE6]/80 font-medium whitespace-nowrap">
                    等待 <span className="font-serif-hk font-bold text-[#FCEBB6]">{activePlayer.name}</span> 擲骰...
                  </div>
                )
              )}

              {roomState.phase === 'MARKET_SESSION' && (
                <div className="px-3.5 py-1.5 rounded-full bg-[#34D399]/20 border border-[#34D399]/55 text-xs text-[#A7F3D0] font-serif-hk font-bold whitespace-nowrap">
                  星期一港股集體開市中
                </div>
              )}

              {roomState.phase === 'MOVING' && activePlayer && (
                <div className="px-3.5 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/55 text-xs text-[#FCEBB6] font-medium whitespace-nowrap">
                  {activePlayer.name} 正在前進...
                </div>
              )}

              {roomState.phase === 'AUCTION' && (
                <div className="px-3.5 py-1 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37] text-xs text-[#FCEBB6] font-serif-hk font-bold whitespace-nowrap">
                  拍賣廳競投進行中
                </div>
              )}

              {roomState.phase === 'END_TURN' && (
                <div className="px-3.5 py-1 rounded-full bg-[#061511]/80 border border-[#D4AF37]/30 text-xs text-[#F4EFE6]/70 whitespace-nowrap">
                  切換下一回合...
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Crisp Node-Anchored Portal Hover Card (Rendered on document.body — Immune to 3D perspective/transform!) */}
      {hoveredStation &&
        !isDraggingMap &&
        typeof document !== 'undefined' &&
        createPortal(
          (() => {
            const t = hoveredStation.tile;
            const rect = hoveredStation.anchorRect;
            const prop = roomState.properties[t.id];
            const owner = prop ? playersById[prop.ownerId] : undefined;
            const groupColor = t.colorGroup ? COLOR_GROUP_HEX[t.colorGroup] : null;
            const groupName = t.colorGroup ? COLOR_GROUP_NAMES[t.colorGroup] : null;
            const gSummary = t.colorGroup
              ? groupSummaries.find((g) => g.group === t.colorGroup)
              : undefined;
            const ownedCount = gSummary
              ? gSummary.dots.filter((d) => d.ownerColor !== null).length
              : 0;
            const totalInGroup = gSummary?.dots.length ?? 0;
            const currentRent =
              t.type === 'property' && t.rents
                ? prop
                  ? prop.houses === 0 && gSummary?.isMonopoly
                    ? t.rents[0] * 2
                    : t.rents[Math.min(5, prop.houses)]
                  : t.rents[0]
                : null;
            const canUpgradeHovered =
              Boolean(playerId && prop?.ownerId === playerId) &&
              getBuildEligibility(roomState, playerId, t.id).canBuild;

            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const pad = 12;
            const gap = 16;
            const cardW = hoverCardSize.w || 248;
            const cardH = hoverCardSize.h || 215;

            const preferRight = rect.right + gap;
            const rawLeft =
              preferRight + cardW > vw - pad
                ? rect.left - gap - cardW
                : preferRight;
            const left = Math.max(pad, Math.min(vw - cardW - pad, rawLeft));

            const anchorCenterY = rect.top + rect.height / 2;
            const rawTop = anchorCenterY - cardH / 2;
            const top = Math.max(pad, Math.min(vh - cardH - pad, rawTop));

            const specialLabel =
              t.type === 'go'
                ? '起點 · 週一派薪息'
                : t.type === 'jail'
                  ? '赤柱監獄（探監／收押擲 ≥10 點免費出獄）'
                  : t.type === 'freeParking'
                    ? '維多利亞公園（免費泊車休息）'
                    : t.type === 'chance'
                      ? '機會事件格（抽取香港機會卡）'
                      : t.type === 'fate'
                        ? '命運事件格（抽取香港命運卡）'
                        : t.type === 'tax'
                          ? `庫房稅項（繳納 ${formatHKD(t.taxAmount ?? 1000)}）`
                          : t.type === 'dividend_boost'
                            ? '股息快閃站（派發持股 2% 特別股息，最低 $200、最高 $1,200）'
                            : t.type === 'mini_auction'
                              ? '迷你拍賣站（隨機拍賣 1 幅無主地產；售罄改發 $400）'
                              : t.type === 'supply_choice'
                                ? '休憩補給站（選擇領取 $400 現金或抽 1 張機會卡）'
                                : t.type === 'utility'
                                  ? '公用事業（租金依骰子點數計算）'
                                  : null;

            return (
              <div
                ref={hoverCardRef}
                style={{ left: `${Math.round(left)}px`, top: `${Math.round(top)}px`, width: '248px' }}
                className="pointer-events-none fixed z-[9999] rounded-xl bg-[#051813]/96 border border-[#D4AF37]/75 shadow-[0_18px_50px_rgba(0,0,0,0.85)] backdrop-blur-xl overflow-hidden text-[#F4EFE6]"
              >
                {/* Top Group Color Accent Bar */}
                {groupColor && (
                  <div className="h-1.5 w-full" style={{ backgroundColor: groupColor }} />
                )}

                <div className="p-3 space-y-2">
                  {/* Station Name + MTR Line Badges */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-serif-hk font-black text-base text-[#FCEBB6] leading-tight truncate">
                        {t.name}
                        {t.isInterchange && (
                          <span className="ml-1.5 text-[9.5px] font-normal px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#E8C663] align-middle">
                            轉車站
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[#F4EFE6]/55 truncate">{t.englishName}</div>
                    </div>
                  </div>

                  {/* MTR Line Color Pills */}
                  <div className="flex flex-wrap gap-1">
                    {t.lines.map((code) => {
                      const meta = MTR_LINE_META[code];
                      if (!meta) return null;
                      return (
                        <span
                          key={code}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9.5px] font-serif-hk font-bold bg-white/[0.06] border border-white/10 text-[#FAF7F0]"
                        >
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: meta.color }}
                          />
                          <span>{meta.label}</span>
                        </span>
                      );
                    })}
                  </div>

                  {/* Active Star Station Callout */}
                  {roomState.starStation && roomState.starStation.tileId === t.id && (
                    <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#F5C542]/18 border border-[#F5C542]/70 text-[10.5px] font-serif-hk font-bold tabular-nums">
                      <span className="inline-flex items-center gap-1 text-[#FFF6DC]">
                        <Star className="w-3 h-3 fill-[#F5C542] text-[#F5C542]" />
                        <span>星星站</span>
                      </span>
                      <span className="text-[#F5C542] font-black">+1 星</span>
                    </div>
                  )}

                  {/* Active Target Station Bounty Callout */}
                  {roomState.targetStation && roomState.targetStation.tileId === t.id && (() => {
                    const tgt = roomState.targetStation;
                    const days = tgt.unclaimedDays ?? 0;
                    const capped = tgt.reward >= TARGET_MAX_REWARD;
                    return (
                      <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[#10B981]/16 border border-[#34D399]/65 text-[10.5px] font-serif-hk font-bold tabular-nums">
                        <span className="inline-flex items-center gap-1 text-[#D1FAE5]">
                          <Crosshair className="w-3 h-3 text-[#34D399]" />
                          <span>目標賞金</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="text-[#34D399] font-black">+{formatHKD(tgt.reward)}</span>
                          {capped ? (
                            <span className="px-1 py-0.5 rounded bg-[#D4AF37] text-[#14100A] text-[9px] font-black leading-none">
                              滿額
                            </span>
                          ) : days >= 1 ? (
                            <span className="px-1 py-0.5 rounded bg-[#D4AF37]/30 border border-[#F5D77A]/60 text-[#FCEBB6] text-[9px] leading-none">
                              疊{days}日
                            </span>
                          ) : null}
                        </span>
                      </div>
                    );
                  })()}

                  {/* Property Group Strip */}
                  {groupColor && groupName && (
                    <div className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-white/[0.04] border border-white/[0.07]">
                      <span className="inline-flex items-center gap-1.5 text-[10.5px] font-serif-hk font-bold text-[#FAF7F0] truncate">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: groupColor }}
                        />
                        <span className="truncate">{groupName}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-sans-ui tabular-nums text-[10px] text-[#F4EFE6]/70 shrink-0">
                        {gSummary?.dots.map((d) => (
                          <span
                            key={d.tileId}
                            className="w-2 h-2 rounded-full"
                            style={
                              d.ownerColor
                                ? { backgroundColor: d.ownerColor, border: '0.6px solid #FFF' }
                                : { border: `1px solid ${groupColor}`, opacity: 0.75 }
                            }
                          />
                        ))}
                        <span className="ml-0.5">
                          {ownedCount}/{totalInGroup}
                        </span>
                      </span>
                    </div>
                  )}

                  {/* Price / Rent / Toll / Weekly Income OR Special Effect */}
                  {t.type === 'property' ? (
                    <div className="grid grid-cols-4 gap-1 text-center font-sans-ui tabular-nums bg-[#04120F] rounded-lg py-1.5 px-1 border border-[#D4AF37]/20">
                      <div>
                        <div className="text-[9px] text-[#F4EFE6]/50">地價</div>
                        <div className="text-[10.5px] font-bold text-[#FCEBB6]">
                          {formatHKD(t.price ?? 0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-[#F4EFE6]/50">租金</div>
                        <div className="text-[10.5px] font-bold text-[#E8C663]">
                          {owner?.inJail ? '$0' : formatHKD(currentRent ?? 0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-[#F4EFE6]/50">過路</div>
                        <div className="text-[10.5px] font-bold text-[#FAF7F0]">
                          {owner?.inJail || !prop || prop.houses < 1
                            ? '—'
                            : formatHKD(getPassingTollAmount(t, prop.houses, Boolean(owner && ownedCount === totalInGroup && totalInGroup > 0)))}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-[#F4EFE6]/50">週息</div>
                        <div className="text-[10.5px] font-bold text-[#34D399]">
                          {owner?.inJail ? '$0' : `+${formatHKD(getWeeklyPropertyIncome(t, prop?.houses ?? 0))}`}
                        </div>
                      </div>
                    </div>
                  ) : (
                    specialLabel && (
                      <div className="text-[11px] text-[#FCEBB6]/90 bg-[#04120F] rounded-lg px-2.5 py-1.5 border border-[#D4AF37]/20 leading-snug">
                        {specialLabel}
                      </div>
                    )
                  )}

                  {/* Owner + Level Status Row */}
                  {(t.type === 'property' || t.type === 'utility') && (
                    <div className="flex items-center justify-between text-[11px] pt-0.5">
                      <span className="text-[#F4EFE6]/60">業權</span>
                      {owner && prop ? (
                        <span className="inline-flex items-center gap-1.5 font-serif-hk font-bold text-[#FAF7F0]">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-white/60"
                            style={{ backgroundColor: owner.color }}
                          />
                          <span>{owner.name}</span>
                          {owner.inJail && (
                            <span className="font-sans-ui text-[9.5px] px-1.5 py-0.5 rounded bg-slate-700/80 text-slate-200">
                              坐監停租
                            </span>
                          )}
                          <span className="font-sans-ui text-[10px] px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#FCEBB6]">
                            {prop.houses >= 5
                              ? '五星酒店'
                              : prop.houses > 0
                                ? `Lv.${prop.houses}`
                                : '空地'}
                          </span>
                        </span>
                      ) : (
                        <span className="text-[#34D399] font-serif-hk font-bold">官地待售</span>
                      )}
                    </div>
                  )}

                  {/* Footer Hint */}
                  <div className="pt-1.5 border-t border-[#D4AF37]/20 flex items-center justify-between text-[9.5px] text-[#F4EFE6]/55">
                    <span>
                      {t.type === 'property' ? '查看地契' : '特殊格'}
                    </span>
                    {canUpgradeHovered && (
                      <span className="px-1.5 py-0.5 rounded bg-[#10B981]/25 border border-[#34D399]/60 text-[#6EE7B7] font-bold">
                        ▲ 目前可加建
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })(),
          document.body
        )}
    </div>
  );
};
