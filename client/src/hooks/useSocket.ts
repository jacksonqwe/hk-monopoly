import { useCallback, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { AdminActionType, MascotId, PawnEmblem, RoomState } from '@shared/types';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || window.location.origin;
const STORAGE_KEY = 'hk_monopoly_session_v1';

export interface PendingReconnectSession {
  roomId: string;
  playerId: string;
  playerName?: string;
}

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
      sessionStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    }
  } catch {
    // ignore storage errors
  }
}

function stripRoomQueryParam() {
  try {
    if (window.location.search.includes('room=')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  } catch {
    // ignore history errors
  }
}

export function useSocket() {
  const socketRef = useRef<Socket | null>(null);
  const activeRoomIdRef = useRef<string | null>(null);
  const intentionalLeaveRef = useRef<boolean>(false);

  const [connected, setConnected] = useState(false);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [pendingReconnect, setPendingReconnect] = useState<PendingReconnectSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const remoteCursorsRef = useRef<Map<string, { nx: number; ny: number; ts: number }>>(new Map());

  useEffect(() => {
    const socket = io(SERVER_URL, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 10,
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      // Do NOT silently auto-rejoin. Only check if a saved session is still valid to show the manual banner.
      if (!activeRoomIdRef.current && !intentionalLeaveRef.current) {
        const saved = loadSession();
        if (saved) {
          socket.emit(
            'check_session',
            { roomId: saved.roomId, playerId: saved.playerId },
            (res: { valid: boolean; roomId?: string; playerName?: string }) => {
              if (res?.valid && res.roomId && !activeRoomIdRef.current && !intentionalLeaveRef.current) {
                setPendingReconnect({
                  roomId: res.roomId,
                  playerId: saved.playerId,
                  playerName: res.playerName,
                });
              } else if (!res?.valid) {
                saveSession(null);
                setPendingReconnect(null);
              }
            }
          );
        }
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room_state', (state: RoomState) => {
      // Strictly ignore any stale broadcasts when in Lobby (!activeRoomId) or after intentional leave
      if (intentionalLeaveRef.current || !activeRoomIdRef.current) return;
      if (state.roomId !== activeRoomIdRef.current) return;
      setRoomState(state);
    });

    socket.on('cursor_look', (payload: { playerId: string; nx: number; ny: number }) => {
      if (!payload?.playerId) return;
      remoteCursorsRef.current.set(payload.playerId, {
        nx: payload.nx,
        ny: payload.ny,
        ts: Date.now(),
      });
    });

    socket.on('kicked_from_room', (payload: { reason?: string }) => {
      intentionalLeaveRef.current = true;
      activeRoomIdRef.current = null;
      saveSession(null);
      stripRoomQueryParam();
      setRoomState(null);
      setPlayerId(null);
      setPendingReconnect(null);
      setError(payload?.reason || '你已被房主移出房間');
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  const createRoom = useCallback(
    (name: string, emblem: PawnEmblem, mascotId?: MascotId, accentColor?: string) => {
      setError(null);
      intentionalLeaveRef.current = false;
      socketRef.current?.emit(
        'create_room',
        { name, emblem, mascotId, accentColor },
        (res: { ok: boolean; roomId?: string; playerId?: string; state?: RoomState; error?: string }) => {
          if (res.ok && res.roomId && res.playerId && res.state) {
            activeRoomIdRef.current = res.roomId;
            saveSession({ roomId: res.roomId, playerId: res.playerId });
            setPendingReconnect(null);
            setPlayerId(res.playerId);
            setRoomState(res.state);
          } else {
            setError(res.error || '建立房間失敗');
          }
        }
      );
    },
    []
  );

  const joinRoom = useCallback(
    (roomId: string, name: string, emblem?: PawnEmblem, mascotId?: MascotId, accentColor?: string) => {
      setError(null);
      intentionalLeaveRef.current = false;
      socketRef.current?.emit(
        'join_room',
        { roomId: roomId.trim().toUpperCase(), name, emblem, mascotId, accentColor },
        (res: { ok: boolean; roomId?: string; playerId?: string; state?: RoomState; error?: string }) => {
          if (res.ok && res.roomId && res.playerId && res.state) {
            activeRoomIdRef.current = res.roomId;
            saveSession({ roomId: res.roomId, playerId: res.playerId });
            setPendingReconnect(null);
            setPlayerId(res.playerId);
            setRoomState(res.state);
          } else {
            setError(res.error || '加入房間失敗');
          }
        }
      );
    },
    []
  );

  const rejoinSession = useCallback(() => {
    if (!pendingReconnect || !socketRef.current) return;
    setError(null);
    intentionalLeaveRef.current = false;
    const { roomId, playerId: savedPlayerId } = pendingReconnect;
    socketRef.current.emit(
      'rejoin_room',
      { roomId, playerId: savedPlayerId },
      (res: { ok: boolean; state?: RoomState; clearSession?: boolean; error?: string }) => {
        if (res.ok && res.state) {
          activeRoomIdRef.current = res.state.roomId;
          setPlayerId(savedPlayerId);
          setRoomState(res.state);
          setPendingReconnect(null);
        } else {
          if (res.clearSession) {
            saveSession(null);
            stripRoomQueryParam();
          }
          setPendingReconnect(null);
          setError(res.error || '無法重新連接該對局');
        }
      }
    );
  }, [pendingReconnect]);

  const dismissReconnect = useCallback(() => {
    if (pendingReconnect && socketRef.current) {
      socketRef.current.emit('leave_room', {
        roomId: pendingReconnect.roomId,
        playerId: pendingReconnect.playerId,
      });
    }
    saveSession(null);
    stripRoomQueryParam();
    setPendingReconnect(null);
    setError(null);
  }, [pendingReconnect]);

  const leaveSession = useCallback(() => {
    const leavingRoomId = activeRoomIdRef.current || roomState?.roomId;
    const leavingPlayerId = playerId;

    // Immediately lock out any further room_state updates
    intentionalLeaveRef.current = true;
    activeRoomIdRef.current = null;

    if (socketRef.current && leavingRoomId && leavingPlayerId) {
      socketRef.current.emit('leave_room', {
        roomId: leavingRoomId,
        playerId: leavingPlayerId,
      });
    }

    saveSession(null);
    stripRoomQueryParam();
    setRoomState(null);
    setPlayerId(null);
    setPendingReconnect(null);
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
    roomState,
    playerId,
    pendingReconnect,
    error,
    clearError: () => setError(null),
    createRoom,
    joinRoom,
    rejoinSession,
    dismissReconnect,
    leaveSession,
    selectEmblem: (emblem: PawnEmblem) => emitAction('select_emblem', { emblem }),
    selectMascot: (opts: { targetPlayerId?: string; mascotId?: MascotId; accentColor?: string }) =>
      emitAction('select_mascot', opts),
    addBot: () => emitAction('add_bot'),
    removeBot: (botId: string) => emitAction('remove_bot', { botId }),
    kickPlayer: (targetId: string) => emitAction('kick_player', { targetId }),
    startGame: () => emitAction('start_game'),
    rollDice: () => emitAction('roll_dice'),
    choosePath: (nextTileId: number) => emitAction('choose_path', { nextTileId }),
    payBail: () => emitAction('pay_bail'),
    buyProperty: () => emitAction('buy_property'),
    skipProperty: () => emitAction('skip_property'),
    confirmCard: () => emitAction('confirm_card'),
    buildHouse: (tileId: number) => emitAction('build_house', { tileId }),
    skipBuild: () => emitAction('skip_build'),
    respondCardChoice: (useVoucher: boolean) =>
      emitAction('respond_card_choice', { useVoucher }),
    toggleAutoPlay: () => emitAction('toggle_autoplay'),
    // Phase 2 actions
    placeBid: (amount: number) => emitAction('place_bid', { amount }),
    foldAuction: () => emitAction('fold_auction'),
    buyStock: (code: string, shares: number) => emitAction('buy_stock', { code, shares }),
    sellStock: (code: string, shares: number) => emitAction('sell_stock', { code, shares }),
    shortStock: (code: string, shares: number) => emitAction('short_stock', { code, shares }),
    coverShort: (code: string, shares: number) => emitAction('cover_short', { code, shares }),
    debtSellStock: (stockId: string, qty: number) => emitAction('debt_sell_stock', { stockId, qty }),
    debtCloseShort: (stockId: string, qty: number) => emitAction('debt_close_short', { stockId, qty }),
    debtSellHouse: (tileId: number) => emitAction('debt_sell_house', { tileId }),
    debtSellProperty: (tileId: number) => emitAction('debt_sell_property', { tileId }),
    sellProperty: (tileId: number) => emitAction('sell_property', { tileId }),
    debtSettle: () => emitAction('debt_settle'),
    debtDeclareBankrupt: () => emitAction('debt_declare_bankrupt'),
    marketReady: () => emitAction('market_ready'),
    useItem: (itemId: string, tileId?: number) => emitAction('use_item', { itemId, tileId }),
    duelOfferAction: (opts: {
      action: 'CHALLENGE' | 'SKIP';
      opponentId?: string;
      stake?: number;
    }) => emitAction('duel_offer_action', opts),
    duelRespond: (accept: boolean) => emitAction('duel_respond', { accept }),
    duelPracticeReady: (ready: boolean) => emitAction('duel_practice_ready', { ready }),
    duelSubmitAction: (data: Record<string, unknown>) => emitAction('duel_action', { data }),
    adminCommand: (action: AdminActionType, payload?: Record<string, unknown>) =>
      emitAction('admin_command', { action, payload }),
    remoteCursorsRef,
    emitCursorLook: (nx: number, ny: number) => {
      if (!socketRef.current || !activeRoomIdRef.current) return;
      socketRef.current.emit('cursor_look', {
        roomId: activeRoomIdRef.current,
        nx,
        ny,
      });
    },
  };
}
