import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { PawnEmblem, RoomState, SicBoBetType } from '@shared/types';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || window.location.origin;
const STORAGE_KEY = 'hk_monopoly_session_v1';

interface StoredSession {
  roomId: string;
  playerId: string;
}

function loadSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed.roomId && parsed.playerId) return parsed;
    return null;
  } catch {
    return null;
  }
}

function saveSession(session: StoredSession | null) {
  try {
    if (!session) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reconnecting, setReconnecting] = useState(false);

  useEffect(() => {
    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      const saved = loadSession();
      if (saved) {
        setReconnecting(true);
        socket.emit(
          'reconnect_room',
          { roomId: saved.roomId, playerId: saved.playerId },
          (res: { ok: boolean; state?: RoomState; error?: string }) => {
            setReconnecting(false);
            if (res.ok && res.state) {
              setRoomState(res.state);
              setPlayerId(saved.playerId);
              setError(null);
            } else {
              saveSession(null);
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room_state', (state: RoomState) => {
      setRoomState(state);
    });

    socket.on('kicked_from_room', (payload: { reason?: string }) => {
      saveSession(null);
      setRoomState(null);
      setPlayerId(null);
      setError(payload?.reason || '你已被房主移出房間');
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const createRoom = useCallback((name: string, emblem: PawnEmblem) => {
    setError(null);
    socketRef.current?.emit(
      'create_room',
      { name, emblem },
      (res: { ok: boolean; roomId?: string; playerId?: string; state?: RoomState; error?: string }) => {
        if (res.ok && res.roomId && res.playerId && res.state) {
          saveSession({ roomId: res.roomId, playerId: res.playerId });
          setPlayerId(res.playerId);
          setRoomState(res.state);
        } else {
          setError(res.error || '建立房間失敗');
        }
      }
    );
  }, []);

  const joinRoom = useCallback((roomId: string, name: string, emblem?: PawnEmblem) => {
    setError(null);
    socketRef.current?.emit(
      'join_room',
      { roomId: roomId.trim().toUpperCase(), name, emblem },
      (res: { ok: boolean; roomId?: string; playerId?: string; state?: RoomState; error?: string }) => {
        if (res.ok && res.roomId && res.playerId && res.state) {
          saveSession({ roomId: res.roomId, playerId: res.playerId });
          setPlayerId(res.playerId);
          setRoomState(res.state);
        } else {
          setError(res.error || '加入房間失敗');
        }
      }
    );
  }, []);

  const leaveSession = useCallback(() => {
    if (socketRef.current && roomState && playerId) {
      socketRef.current.emit('leave_room', {
        roomId: roomState.roomId,
        playerId,
      });
    }
    saveSession(null);
    setRoomState(null);
    setPlayerId(null);
    setError(null);
  }, [roomState, playerId]);

  const emitAction = useCallback(
    (event: string, extra?: Record<string, unknown>) => {
      if (!socketRef.current || !roomState || !playerId) return;
      socketRef.current.emit(
        event,
        { roomId: roomState.roomId, playerId, ...extra },
        (res?: { ok: boolean; error?: string }) => {
          if (res && !res.ok && res.error) {
            setError(res.error);
          }
        }
      );
    },
    [roomState, playerId]
  );

  return {
    connected,
    reconnecting,
    roomState,
    playerId,
    error,
    clearError: () => setError(null),
    createRoom,
    joinRoom,
    leaveSession,
    selectEmblem: (emblem: PawnEmblem) => emitAction('select_emblem', { emblem }),
    addBot: () => emitAction('add_bot'),
    removeBot: (botId: string) => emitAction('remove_bot', { botId }),
    kickPlayer: (targetId: string) => emitAction('kick_player', { targetId }),
    startGame: () => emitAction('start_game'),
    rollDice: () => emitAction('roll_dice'),
    payBail: () => emitAction('pay_bail'),
    buyProperty: () => emitAction('buy_property'),
    skipProperty: () => emitAction('skip_property'),
    confirmCard: () => emitAction('confirm_card'),
    buildHouse: (tileId: number) => emitAction('build_house', { tileId }),
    toggleAutoPlay: () => emitAction('toggle_autoplay'),
    // Phase 2 actions
    placeBid: (amount: number) => emitAction('place_bid', { amount }),
    foldAuction: () => emitAction('fold_auction'),
    buyStock: (code: string, shares: number) => emitAction('buy_stock', { code, shares }),
    sellStock: (code: string, shares: number) => emitAction('sell_stock', { code, shares }),
    betHorseRace: (horseId: string, stake: number) => emitAction('bet_horse_race', { horseId, stake }),
    betSicBo: (betType: SicBoBetType, stake: number) => emitAction('bet_sic_bo', { betType, stake }),
  };
}
