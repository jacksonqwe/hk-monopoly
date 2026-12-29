import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Dices, KeyRound } from 'lucide-react';
import { BOARD_TILES, JAIL_BAIL, formatHKD } from '@shared/boardData';
import { BoardTileData, RoomState } from '@shared/types';
import { ActionModal } from './ActionModal';
import { BoardSide, BoardTile } from './BoardTile';
import { Dice3D } from './Dice3D';
import { PawnToken } from './PawnToken';
import { BauhiniaWatermark } from './SvgIcons';

interface BoardProps {
  roomState: RoomState;
  playerId: string | null;
  onSelectTile: (tile: BoardTileData) => void;
  onRollDice: () => void;
  onPayBail: () => void;
  onBuyProperty: () => void;
  onSkipProperty: () => void;
  onConfirmCard: () => void;
  onPawnTap: () => void;
  onDiceRattle: () => void;
}

// Track weights match `.monopoly-grid`: 1.42fr repeat(9, 1fr) 1.42fr -> total = 11.84
const TRACK_WEIGHTS = [1.42, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.42];
const TOTAL_WEIGHT = TRACK_WEIGHTS.reduce((a, b) => a + b, 0);

function trackCenterPercent(index1Based: number): number {
  let acc = 0;
  for (let i = 0; i < index1Based - 1; i++) {
    acc += TRACK_WEIGHTS[i];
  }
  acc += TRACK_WEIGHTS[index1Based - 1] / 2;
  return (acc / TOTAL_WEIGHT) * 100;
}

export function getTileGridPosition(tileId: number): {
  gridColumn: number;
  gridRow: number;
  side: BoardSide;
} {
  if (tileId === 0) return { gridColumn: 11, gridRow: 11, side: 'corner' };
  if (tileId > 0 && tileId < 10) return { gridColumn: 11 - tileId, gridRow: 11, side: 'bottom' };
  if (tileId === 10) return { gridColumn: 1, gridRow: 11, side: 'corner' };
  if (tileId > 10 && tileId < 20) return { gridColumn: 1, gridRow: 11 - (tileId - 10), side: 'left' };
  if (tileId === 20) return { gridColumn: 1, gridRow: 1, side: 'corner' };
  if (tileId > 20 && tileId < 30) return { gridColumn: 1 + (tileId - 20), gridRow: 1, side: 'top' };
  if (tileId === 30) return { gridColumn: 11, gridRow: 1, side: 'corner' };
  return { gridColumn: 11, gridRow: 1 + (tileId - 30), side: 'right' };
}

const PAWN_OFFSETS: [number, number][] = [
  [-9, -7],
  [9, -7],
  [-9, 8],
  [9, 8],
];

export const Board: React.FC<BoardProps> = ({
  roomState,
  playerId,
  onSelectTile,
  onRollDice,
  onPayBail,
  onBuyProperty,
  onSkipProperty,
  onConfirmCard,
  onPawnTap,
  onDiceRattle,
}) => {
  const [visualPositions, setVisualPositions] = useState<Record<string, number>>({});
  const [hoppingPlayerId, setHoppingPlayerId] = useState<string | null>(null);
  const [hopTick, setHopTick] = useState(0);
  const lastAnimatedMoveId = useRef<string | null>(null);

  // Sync baseline positions for players not currently hopping
  useEffect(() => {
    setVisualPositions((prev) => {
      const next = { ...prev };
      for (const p of roomState.players) {
        if (p.id !== hoppingPlayerId) {
          next[p.id] = p.position;
        }
      }
      return next;
    });
  }, [roomState.players, hoppingPlayerId]);

  // Execute tile-by-tile hopping animation when a new server move arrives
  useEffect(() => {
    const mv = roomState.lastMove;
    if (!mv || mv.id === lastAnimatedMoveId.current) return;
    lastAnimatedMoveId.current = mv.id;

    onDiceRattle();

    const timers: ReturnType<typeof setTimeout>[] = [];
    // Wait for dice tumble (~780ms), then hop step-by-step
    const startDelay = mv.path.length > 0 ? 780 : 0;
    const stepMs = 185;

    // Reset visual position to `from` right before hopping
    setVisualPositions((prev) => ({ ...prev, [mv.playerId]: mv.from }));

    mv.path.forEach((tileId, idx) => {
      const t = setTimeout(() => {
        setHoppingPlayerId(mv.playerId);
        setVisualPositions((prev) => ({ ...prev, [mv.playerId]: tileId }));
        setHopTick((k) => k + 1);
        onPawnTap();
      }, startDelay + idx * stepMs);
      timers.push(t);
    });

    const endTimer = setTimeout(() => {
      setHoppingPlayerId(null);
      setVisualPositions((prev) => ({ ...prev, [mv.playerId]: mv.to }));
    }, startDelay + mv.path.length * stepMs + 160);
    timers.push(endTimer);

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [roomState.lastMove, onDiceRattle, onPawnTap]);

  const activePlayer = roomState.players[roomState.currentTurnIndex];
  const isMyTurn = activePlayer?.id === playerId;
  const playersById = useMemo(
    () => Object.fromEntries(roomState.players.map((p) => [p.id, p])),
    [roomState.players]
  );

  // Group players by visual tile to compute clean non-overlapping offsets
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

  return (
    <div
      className="relative rounded-xl p-1.5 bg-gradient-to-br from-[#C5A059] via-[#9C7A3C] to-[#C5A059] shadow-[0_24px_70px_rgba(0,0,0,0.65)]"
      style={{
        width: 'min(82vh, 80vw, 820px)',
        height: 'min(82vh, 80vw, 820px)',
      }}
    >
      <div className="relative w-full h-full rounded-[9px] overflow-hidden ivory-paper-bg monopoly-grid border border-[#1E1B18]/20">
        {/* 40 Outer Track Tiles */}
        {BOARD_TILES.map((tile) => {
          const { gridColumn, gridRow, side } = getTileGridPosition(tile.id);
          const propState = roomState.properties[tile.id];
          const owner = propState ? playersById[propState.ownerId] : undefined;
          const isHighlighted =
            roomState.pendingAction?.tileId === tile.id ||
            (activePlayer && (visualPositions[activePlayer.id] ?? activePlayer.position) === tile.id);

          return (
            <BoardTile
              key={tile.id}
              tile={tile}
              side={side}
              gridColumn={gridColumn}
              gridRow={gridRow}
              propertyState={propState}
              owner={owner}
              isHighlighted={Boolean(isHighlighted)}
              onClick={onSelectTile}
            />
          );
        })}

        {/* Center Board Sanctuary (Cols 2..10, Rows 2..10) */}
        <div
          style={{ gridColumn: '2 / 11', gridRow: '2 / 11' }}
          className="relative ivory-paper-bg flex flex-col items-center justify-between p-4 sm:p-6 overflow-hidden select-none"
        >
          {/* Decorative Double Gold Hairline Inner Border */}
          <div className="pointer-events-none absolute inset-2.5 border border-[#C5A059]/60 rounded-sm" />
          <div className="pointer-events-none absolute inset-3.5 border border-[#C5A059]/30 rounded-sm" />

          {/* Minimalist Bauhinia Watermark */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <BauhiniaWatermark className="w-[74%] h-[74%]" />
          </div>

          {/* Top Title Crest */}
          <div className="relative z-10 text-center pt-1">
            <div className="text-[9px] sm:text-[10px] uppercase tracking-[0.34em] text-[#7C4D3A] font-semibold">
              HONG KONG COLLECTOR&apos;S EDITION
            </div>
            <h1 className="font-serif-hk font-black text-3xl sm:text-4xl tracking-[0.22em] text-[#1E1B18] mt-1 pl-[0.22em]">
              香江大亨
            </h1>
            <div className="w-24 h-[1px] bg-gradient-to-r from-transparent via-[#C5A059] to-transparent mx-auto mt-1.5" />
          </div>

          {/* Center Interactive Stage: Action Card OR 3D Dice + Roll Controls */}
          <div className="relative z-10 flex flex-col items-center justify-center gap-3 my-auto w-full">
            {roomState.phase === 'ACTION_REQUIRED' && roomState.pendingAction ? (
              <ActionModal
                pendingAction={roomState.pendingAction}
                isMyTurn={isMyTurn}
                activePlayerName={activePlayer?.name ?? ''}
                onBuy={onBuyProperty}
                onSkip={onSkipProperty}
                onConfirmCard={onConfirmCard}
              />
            ) : (
              <>
                <Dice3D
                  values={roomState.lastDice}
                  rollKey={roomState.lastMove?.id ?? 0}
                  rolling={roomState.phase === 'MOVING'}
                />

                {roomState.phase === 'WAITING_ROLL' && activePlayer && (
                  <div className="flex flex-col items-center gap-2 mt-1">
                    {isMyTurn ? (
                      <div className="flex items-center gap-2">
                        {activePlayer.inJail && activePlayer.cash >= JAIL_BAIL && (
                          <button
                            type="button"
                            onClick={onPayBail}
                            className="px-3.5 py-2 rounded-lg bg-[#7C4D3A] hover:bg-[#6A4030] text-[#F4EFE6] border border-[#C5A059] text-xs font-serif-hk font-bold flex items-center gap-1.5 shadow-md transition-all cursor-pointer"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                            <span>保釋 ({formatHKD(JAIL_BAIL)})</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={onRollDice}
                          className="px-6 py-2.5 rounded-lg bg-[#0E2A22] hover:bg-[#153D31] active:scale-[0.98] text-[#E5C989] border border-[#C5A059] font-serif-hk font-bold text-sm sm:text-base tracking-widest flex items-center gap-2 shadow-[0_8px_24px_rgba(14,42,34,0.35)] transition-all cursor-pointer"
                        >
                          <Dices className="w-4 h-4 text-[#C5A059]" />
                          <span>{activePlayer.inJail ? '擲雙骰出獄' : '擲骰前進'}</span>
                        </button>
                      </div>
                    ) : (
                      <div className="px-4 py-1.5 rounded-full bg-[#1E1B18]/8 border border-[#C5A059]/45 text-xs text-[#1E1B18]/75 font-medium">
                        等待 <span className="font-serif-hk font-bold text-[#1E1B18]">{activePlayer.name}</span> 擲骰...
                      </div>
                    )}
                  </div>
                )}

                {roomState.phase === 'MOVING' && activePlayer && (
                  <div className="px-4 py-1 rounded-full bg-[#C5A059]/18 border border-[#C5A059]/50 text-xs text-[#1E1B18] font-medium">
                    {activePlayer.name} 正在移動...
                  </div>
                )}
              </>
            )}
          </div>

          {/* Subtle Bottom Room Meta */}
          <div className="relative z-10 flex items-center gap-3 text-[10px] text-[#1E1B18]/55 tracking-widest uppercase tabular-nums">
            <span>房號 {roomState.roomId}</span>
            <span>·</span>
            <span>第 {roomState.turnNumber} 回合</span>
            <span>·</span>
            <span>點擊地格查閱地契</span>
          </div>
        </div>

        {/* Hopping Pawn Tokens Layer */}
        {roomState.players.map((player) => {
          if (player.isBankrupt) return null;
          const pos = visualPositions[player.id] ?? player.position;
          const { gridColumn, gridRow } = getTileGridPosition(pos);
          const xPercent = trackCenterPercent(gridColumn);
          const yPercent = trackCenterPercent(gridRow);

          const occupants = tileOccupants.get(pos) ?? [player.id];
          const idxInTile = occupants.indexOf(player.id);
          const [offsetX, offsetY] =
            occupants.length === 1 ? [0, 0] : PAWN_OFFSETS[idxInTile % PAWN_OFFSETS.length];

          return (
            <PawnToken
              key={`${player.id}-${hoppingPlayerId === player.id ? hopTick : 'idle'}`}
              player={player}
              xPercent={xPercent}
              yPercent={yPercent}
              isHopping={hoppingPlayerId === player.id}
              isActive={activePlayer?.id === player.id}
              offsetX={offsetX}
              offsetY={offsetY}
            />
          );
        })}
      </div>
    </div>
  );
};
