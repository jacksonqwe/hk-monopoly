import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import { RoomManager } from './gameEngine';
import { PawnEmblem, SicBoBetType } from '../../shared/types';

const PORT = Number(process.env.PORT || 3001);
const ALLOWED_ORIGIN = process.env.CLIENT_URL || '*';

const app = express();
app.use(cors({ origin: ALLOWED_ORIGIN }));
app.use(express.json());

app.get('/', (_req, res) => {
  res.json({ status: 'ok' });
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', game: '香江大亨', timestamp: Date.now() });
});

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: ALLOWED_ORIGIN,
    methods: ['GET', 'POST'],
  },
});

const roomManager = new RoomManager((roomId, state) => {
  io.to(roomId).emit('room_state', state);
});

io.on('connection', (socket) => {
  socket.on(
    'create_room',
    (
      payload: { name: string; emblem?: PawnEmblem },
      callback?: (res: { ok: boolean; roomId?: string; playerId?: string; state?: unknown; error?: string }) => void
    ) => {
      try {
        const { room, playerId } = roomManager.createRoom({
          name: payload?.name || '房主',
          emblem: payload?.emblem || 'crown',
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
      payload: { roomId: string; name: string; emblem?: PawnEmblem },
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
    'reconnect_room',
    (
      payload: { roomId: string; playerId: string },
      callback?: (res: { ok: boolean; state?: unknown; error?: string }) => void
    ) => {
      const code = (payload?.roomId || '').trim().toUpperCase();
      const room = roomManager.getRoom(code);
      if (!room) {
        callback?.({ ok: false, error: '房間已不存在' });
        return;
      }
      const reconnected = room.reconnectPlayer(payload.playerId, socket.id);
      if (!reconnected) {
        callback?.({ ok: false, error: '無法恢復座位' });
        return;
      }
      socket.join(room.state.roomId);
      callback?.({ ok: true, state: room.state });
    }
  );

  socket.on('select_emblem', (payload: { roomId: string; playerId: string; emblem: PawnEmblem }) => {
    const room = roomManager.getRoom(payload.roomId);
    room?.selectEmblem(payload.playerId, payload.emblem);
  });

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
      const room = roomManager.getRoom(payload.roomId);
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

  // --- Phase 2: HK Jockey Club & Sic Bo ---
  socket.on(
    'bet_horse_race',
    (
      payload: { roomId: string; playerId: string; horseId: string; stake: number },
      callback?: (res: { ok: boolean; result?: unknown; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.betHorseRace(payload.playerId, payload.horseId, payload.stake));
    }
  );

  socket.on(
    'bet_sic_bo',
    (
      payload: { roomId: string; playerId: string; betType: SicBoBetType; stake: number },
      callback?: (res: { ok: boolean; result?: unknown; error?: string }) => void
    ) => {
      const room = roomManager.getRoom(payload.roomId);
      if (!room) return callback?.({ ok: false, error: '找不到房間' });
      callback?.(room.betSicBo(payload.playerId, payload.betType, payload.stake));
    }
  );

  socket.on('disconnect', () => {
    roomManager.handleSocketDisconnect(socket.id);
  });
});

server.listen(PORT, () => {
  console.log(`[香江大亨] Authoritative server listening on http://localhost:${PORT}`);
});
