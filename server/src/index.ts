import express from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './gameEngine';
import { AdminCommandPayload, PawnEmblem } from '../../shared/types';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CLIENT_DIST_DIR = path.resolve(__dirname, '../../client/dist');
const HAS_CLIENT_DIST = fs.existsSync(path.join(CLIENT_DIST_DIR, 'index.html'));

const PORT = Number(process.env.PORT || 3001);
const ALLOWED_ORIGIN = process.env.CLIENT_URL || '*';

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', game: '香港大亨', timestamp: Date.now() });
});

if (HAS_CLIENT_DIST) {
  app.use(express.static(CLIENT_DIST_DIR));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(CLIENT_DIST_DIR, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({ status: 'ok' });
  });
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager((roomId, state) => {
  const room = roomManager.getRoom(roomId);
  if (!room) {
    io.to(roomId).emit('room_state', state);
    return;
  }
  const sentSockets = new Set<string>();
  for (const [playerId, socketId] of room.getSocketEntries()) {
    const sock = io.sockets.sockets.get(socketId);
    if (sock && sock.rooms.has(roomId)) {
      sock.emit('room_state', room.getStateForPlayer(playerId));
      sentSockets.add(socketId);
    }
  }
  // Any spectator sockets in the room receive sanitized state with no private holdings
  const roomSockets = io.sockets.adapter.rooms.get(roomId);
  if (roomSockets) {
    for (const sid of roomSockets) {
      if (!sentSockets.has(sid)) {
        io.to(sid).emit('room_state', room.getStateForPlayer(undefined));
      }
    }
  }
});

io.on('connection', (socket) => {
  socket.on(
    'create_room',
    (
      payload: { name: string; emblem?: PawnEmblem; mascotId?: unknown; accentColor?: unknown },
      callback?: (res: { ok: boolean; roomId?: string; playerId?: string; state?: unknown; error?: string }) => void
    ) => {
      try {
        const { room, playerId } = roomManager.createRoom({
          name: payload?.name || '房主',
          emblem: payload?.emblem || 'crown',
          mascotId: payload?.mascotId,
          accentColor: payload?.accentColor,
          socketId: socket.id,
        });
        socket.join(room.state.roomId);
        callback?.({
          ok: true,
          roomId: room.state.roomId,
          playerId,
          state: room.state,
        });
        io.to(room.state.roomId).emit('room_state', room.state);
      } catch (err) {
        callback?.({ ok: false, error: err instanceof Error ? err.message : '建立房間失敗' });
      }
    }
  );

  socket.on(
    'join_room',
    (
      payload: { roomId: string; name: string; emblem?: PawnEmblem; mascotId?: unknown; accentColor?: unknown },
      callback?: (res: { ok: boolean; roomId?: string; playerId?: string; state?: unknown; error?: string }) => void
    ) => {
      const code = (payload?.roomId || '').trim().toUpperCase();
      const room = roomManager.getRoom(code);
      if (!room) {
        callback?.({ ok: false, error: `找不到房間 ${code}` });
        return;
      }
      const playerId = `p_${Math.random().toString(36).slice(2, 10)}`;
      const result = room.addPlayer({
        id: playerId,
        name: payload?.name || '玩家',
        emblem: payload?.emblem,
        mascotId: payload?.mascotId,
        accentColor: payload?.accentColor,
        socketId: socket.id,
      });
      if (!result.ok) {
        callback?.({ ok: false, error: result.error });
        return;
      }
      socket.join(room.state.roomId);
      callback?.({
        ok: true,
        roomId: room.state.roomId,
        playerId,
        state: room.state,
      });
    }
  );

  socket.on(
    'check_session',
    (
      payload: { roomId: string; playerId: string },
      callback?: (res: { valid: boolean; roomId?: string; playerName?: string }) => void
    ) => {
      const code = (payload?.roomId || '').trim().toUpperCase();
      const room = roomManager.getRoom(code);
      if (!room || !payload?.playerId || !room.hasValidSession(payload.playerId)) {
        callback?.({ valid: false });
        return;
      }
      const player = room.state.players.find((p) => p.id === payload.playerId);
      callback?.({
        valid: true,
        roomId: room.state.roomId,
        playerName: player?.name,
      });
    }
  );

  const handleRejoin = (
    payload: { roomId: string; playerId: string },
    callback?: (res: { ok: boolean; state?: unknown; clearSession?: boolean; error?: string }) => void
  ) => {
    const code = (payload?.roomId || '').trim().toUpperCase();
    const room = roomManager.getRoom(code);
    if (!room || !payload?.playerId || !room.hasValidSession(payload.playerId)) {
      callback?.({ ok: false, clearSession: true, error: '對局已結束或你已離開房間' });
      return;
    }
    const reconnected = room.reconnectPlayer(payload.playerId, socket.id);
    if (!reconnected) {
      callback?.({ ok: false, clearSession: true, error: '無法恢復座位，紀錄已清除' });
      return;
    }
    socket.join(room.state.roomId);
    callback?.({ ok: true, state: room.state });
  };

  socket.on('rejoin_room', handleRejoin);
  socket.on('reconnect_room', handleRejoin);

  socket.on('select_emblem', (payload: { roomId: string; playerId?: string; emblem: PawnEmblem }) => {
    const room = roomManager.getRoom(payload?.roomId || '');
    if (!room) return;
    const authPlayerId = room.getPlayerIdBySocket(socket.id);
    if (!authPlayerId) return;
    room.selectEmblem(authPlayerId, payload.emblem);
  });

  socket.on(
    'select_mascot',
    (
      payload: { roomId: string; targetPlayerId?: string; mascotId?: unknown; accentColor?: unknown },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload?.roomId || '');
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      const authPlayerId = room.getPlayerIdBySocket(socket.id);
      if (!authPlayerId) return callback?.({ ok: false, error: '未認證玩家' });
      const res = room.selectMascot(authPlayerId, {
        targetPlayerId: payload?.targetPlayerId,
        mascotId: payload?.mascotId,
        accentColor: payload?.accentColor,
      });
      callback?.(res);
    }
  );

  socket.on(
    'add_bot',
    (payload: { roomId: string; playerId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.addBot(payload.playerId));
    }
  );

  socket.on(
    'remove_bot',
    (payload: { roomId: string; playerId: string; botId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.removeBot(payload.playerId, payload.botId));
    }
  );

  socket.on(
    'kick_player',
    (
      payload: { roomId: string; playerId: string; targetId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      const res = room.kickPlayer(payload.playerId, payload.targetId);
      if (res.ok && res.kickedSocketId) {
        const kickedSocket = io.sockets.sockets.get(res.kickedSocketId);
        if (kickedSocket) {
          kickedSocket.leave(room.state.roomId);
          kickedSocket.emit('kicked_from_room', { reason: '你已被房主移出房間' });
        }
      }
      callback?.({ ok: res.ok, error: res.error });
    }
  );

  socket.on(
    'leave_room',
    (
      payload: { roomId: string; playerId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const code = (payload?.roomId || '').trim().toUpperCase();
      if (code) {
        socket.leave(code);
      }
      const room = roomManager.getRoom(code);
      if (!room) return callback?.({ ok: true });
      socket.leave(room.state.roomId);
      const res = room.leaveRoom(payload.playerId);
      callback?.({ ok: res.ok, error: res.error });
    }
  );

  socket.on(
    'start_game',
    (payload: { roomId: string; playerId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.startGame(payload.playerId));
    }
  );

  socket.on(
    'roll_dice',
    (payload: { roomId: string; playerId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.rollDice(payload.playerId));
    }
  );

  socket.on(
    'choose_path',
    (
      payload: { roomId: string; playerId: string; nextTileId: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.choosePath(payload.playerId, payload.nextTileId));
    }
  );

  socket.on(
    'pay_bail',
    (payload: { roomId: string; playerId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.payBail(payload.playerId));
    }
  );

  socket.on(
    'buy_property',
    (payload: { roomId: string; playerId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.buyProperty(payload.playerId));
    }
  );

  socket.on(
    'skip_property',
    (payload: { roomId: string; playerId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.skipProperty(payload.playerId));
    }
  );

  socket.on(
    'confirm_card',
    (payload: { roomId: string; playerId: string }, callback?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.confirmCard(payload.playerId));
    }
  );

  socket.on(
    'build_house',
    (
      payload: { roomId: string; playerId: string; tileId: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.buildHouse(payload.playerId, payload.tileId));
    }
  );

  socket.on(
    'skip_build',
    (
      payload: { roomId: string; playerId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.skipBuild(payload.playerId));
    }
  );

  socket.on(
    'respond_card_choice',
    (
      payload: { roomId: string; playerId: string; useVoucher: boolean },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.respondCardChoice(payload.playerId, Boolean(payload.useVoucher)));
    }
  );

  socket.on('toggle_autoplay', (payload: { roomId: string; playerId: string; enabled?: boolean }) => {
    const room = roomManager.getRoom(payload.roomId);
    room?.toggleAutoPlay(payload.playerId, payload.enabled);
  });

  // --- Phase 2: Live Auction ---
  socket.on(
    'place_bid',
    (
      payload: { roomId: string; playerId: string; amount: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.placeBid(payload.playerId, payload.amount));
    }
  );

  socket.on(
    'fold_auction',
    (
      payload: { roomId: string; playerId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.foldAuction(payload.playerId));
    }
  );

  // --- Phase 2: HK Stock Market ---
  socket.on(
    'buy_stock',
    (
      payload: { roomId: string; playerId: string; code: string; shares: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.buyStock(payload.playerId, payload.code, payload.shares));
    }
  );

  socket.on(
    'sell_stock',
    (
      payload: { roomId: string; playerId: string; code: string; shares: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.sellStock(payload.playerId, payload.code, payload.shares));
    }
  );

  socket.on(
    'short_stock',
    (
      payload: { roomId: string; playerId: string; code: string; shares: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.openShort(payload.playerId, payload.code, payload.shares));
    }
  );

  socket.on(
    'cover_short',
    (
      payload: { roomId: string; playerId: string; code: string; shares: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.closeShort(payload.playerId, payload.code, payload.shares));
    }
  );

  // --- Manual Debt & Liquidation ---
  socket.on(
    'debt_sell_stock',
    (
      payload: { roomId: string; playerId: string; stockId: string; qty: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.debtSellStock(payload.playerId, payload.stockId, payload.qty));
    }
  );

  socket.on(
    'debt_close_short',
    (
      payload: { roomId: string; playerId: string; stockId: string; qty: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.debtCloseShort(payload.playerId, payload.stockId, payload.qty));
    }
  );

  socket.on(
    'debt_sell_house',
    (
      payload: { roomId: string; playerId: string; tileId: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.debtSellHouse(payload.playerId, payload.tileId));
    }
  );

  socket.on(
    'sell_property',
    (
      payload: { roomId: string; playerId: string; tileId: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.sellProperty(payload.playerId, payload.tileId));
    }
  );

  socket.on(
    'debt_sell_property',
    (
      payload: { roomId: string; playerId: string; tileId: number },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.debtSellProperty(payload.playerId, payload.tileId));
    }
  );

  socket.on(
    'debt_settle',
    (
      payload: { roomId: string; playerId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.debtSettle(payload.playerId));
    }
  );

  socket.on(
    'debt_declare_bankrupt',
    (
      payload: { roomId: string; playerId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.debtDeclareBankrupt(payload.playerId));
    }
  );

  // Ephemeral, volatile per-player cursor gaze relay (~10 Hz, server-authenticated playerId)
  let lastCursorEmitAt = 0;
  socket.on(
    'cursor_look',
    (payload: { roomId: string; nx: number; ny: number }) => {
      if (!payload?.roomId) return;
      const now = Date.now();
      if (now - lastCursorEmitAt < 90) return;
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return;
      const authPlayerId = room.getPlayerIdBySocket(socket.id);
      if (!authPlayerId) return;
      lastCursorEmitAt = now;
      const nx = Math.max(-1, Math.min(1, Number(payload.nx) || 0));
      const ny = Math.max(-1, Math.min(1, Number(payload.ny) || 0));
      socket.to(room.state.roomId).volatile.emit('cursor_look', {
        playerId: authPlayerId,
        nx,
        ny,
      });
    }
  );

  socket.on(
    'market_ready',
    (
      payload: { roomId: string; playerId: string },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.toggleMarketReady(payload.playerId));
    }
  );

  // --- Phase 2: Special Items ---
  socket.on(
    'use_item',
    (
      payload: { roomId: string; playerId: string; itemId: string; tileId?: number },
      callback?: (res: { ok: boolean; message?: string; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.useItem(payload.playerId, payload.itemId, payload.tileId));
    }
  );

  // --- Gated Admin / QA Commands (Dev Mode OR ADMIN_SECRET) ---
  socket.on(
    'duel_offer_action',
    (
      payload: {
        roomId: string;
        action: 'CHALLENGE' | 'SKIP';
        opponentId?: string;
        gameId?: unknown;
        stake?: number;
      },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload?.roomId || '');
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      const authPlayerId = room.getPlayerIdBySocket(socket.id);
      if (!authPlayerId) return callback?.({ ok: false, error: '未認證玩家' });
      callback?.(
        room.duelOfferAction(authPlayerId, {
          action: payload.action,
          opponentId: payload.opponentId,
          stake: payload.stake,
        })
      );
    }
  );

  socket.on(
    'duel_respond',
    (
      payload: { roomId: string; accept: boolean },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload?.roomId || '');
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      const authPlayerId = room.getPlayerIdBySocket(socket.id);
      if (!authPlayerId) return callback?.({ ok: false, error: '未認證玩家' });
      callback?.(room.duelRespond(authPlayerId, Boolean(payload?.accept)));
    }
  );

  socket.on(
    'duel_practice_ready',
    (
      payload: { roomId: string; ready: boolean },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload?.roomId || '');
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      const authPlayerId = room.getPlayerIdBySocket(socket.id);
      if (!authPlayerId) return callback?.({ ok: false, error: '未認證玩家' });
      callback?.(room.duelPracticeReady(authPlayerId, Boolean(payload?.ready)));
    }
  );

  socket.on(
    'duel_action',
    (
      payload: { roomId: string; data?: Record<string, unknown> },
      callback?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload?.roomId || '');
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      const authPlayerId = room.getPlayerIdBySocket(socket.id);
      if (!authPlayerId) return callback?.({ ok: false, error: '未認證玩家' });
      callback?.(room.duelSubmitAction(authPlayerId, payload?.data ?? {}));
    }
  );

  socket.on(
    'admin_command',
    (
      payload: AdminCommandPayload,
      callback?: (res: { ok: boolean; message?: string; error?: string }) => void
    ) => {
      const isDev = process.env.NODE_ENV !== 'production';
      const secretEnv = process.env.ADMIN_SECRET;
      const authorized = isDev || (Boolean(secretEnv) && payload.secret === secretEnv);
      if (!authorized) {
        return callback?.({ ok: false, error: '未獲授權的測試指令' });
      }
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.executeAdminCommand(payload.action, payload.payload));
    }
  );

  socket.on('disconnect', () => {
    roomManager.handleSocketDisconnect(socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`[香港大亨] Authoritative server listening on http://localhost:${PORT}`);
});
