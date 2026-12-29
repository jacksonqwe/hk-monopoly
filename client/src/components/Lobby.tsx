import React, { useEffect, useState } from 'react';
import { Bot, Check, Copy, Link2, Play, Plus, UserMinus, Users, WifiOff } from 'lucide-react';
import { PAWN_PRESETS } from '@shared/boardData';
import { PawnEmblem, RoomState } from '@shared/types';
import { BauhiniaWatermark, ChessPawnSvg } from './SvgIcons';

interface LobbyProps {
  connected: boolean;
  roomState: RoomState | null;
  playerId: string | null;
  error: string | null;
  onCreateRoom: (name: string, emblem: PawnEmblem) => void;
  onJoinRoom: (roomId: string, name: string, emblem: PawnEmblem) => void;
  onSelectEmblem: (emblem: PawnEmblem) => void;
  onAddBot: () => void;
  onKickPlayer: (targetId: string) => void;
  onStartGame: () => void;
  onLeave: () => void;
}

export const Lobby: React.FC<LobbyProps> = ({
  connected,
  roomState,
  playerId,
  error,
  onCreateRoom,
  onJoinRoom,
  onSelectEmblem,
  onAddBot,
  onKickPlayer,
  onStartGame,
  onLeave,
}) => {
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [emblem, setEmblem] = useState<PawnEmblem>('crown');
  const [copied, setCopied] = useState(false);

  // Auto-fill room code from URL ?room=XXXX
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code) {
      setRoomCode(code.toUpperCase().slice(0, 4));
    }
  }, []);

  const copyInviteLink = () => {
    if (!roomState) return;
    const url = `${window.location.origin}${window.location.pathname}?room=${roomState.roomId}`;
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Waiting Room View (already inside a room)
  if (roomState && playerId) {
    const isHost = roomState.hostId === playerId;
    const takenEmblems = new Set(roomState.players.filter((p) => p.id !== playerId).map((p) => p.emblem));
    const myPlayer = roomState.players.find((p) => p.id === playerId);

    return (
      <div className="min-h-screen w-full emerald-felt-bg flex items-center justify-center p-4 relative overflow-hidden">
        <BauhiniaWatermark className="pointer-events-none absolute w-[520px] h-[520px] opacity-40" />

        <div className="relative z-10 w-full max-w-xl ivory-paper-bg rounded-xl border-2 border-[#C5A059] p-6 sm:p-8 text-[#1E1B18] shadow-[0_28px_80px_rgba(0,0,0,0.6)]">
          <div className="flex items-start justify-between border-b border-[#C5A059]/50 pb-4">
            <div>
              <div className="text-[10px] uppercase tracking-[0.28em] text-[#7C4D3A] font-semibold">
                PRIVATE SALON · 貴賓大廳
              </div>
              <h1 className="font-serif-hk font-black text-3xl tracking-widest mt-1">香江大亨</h1>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-widest text-[#1E1B18]/60">房間號碼</div>
              <div className="font-sans-ui tabular-nums font-bold text-2xl tracking-[0.18em] text-[#0E2A22]">
                {roomState.roomId}
              </div>
            </div>
          </div>

          {/* Invite Link Bar */}
          <div className="mt-4 flex items-center justify-between gap-2 bg-[#E9E1D2] border border-[#C5A059]/60 rounded-lg px-3.5 py-2.5">
            <div className="flex items-center gap-2 text-xs text-[#1E1B18]/80 truncate">
              <Link2 className="w-4 h-4 text-[#7C4D3A] shrink-0" />
              <span className="truncate font-mono">
                {`${window.location.origin}${window.location.pathname}?room=${roomState.roomId}`}
              </span>
            </div>
            <button
              type="button"
              onClick={copyInviteLink}
              className="shrink-0 px-3 py-1 rounded bg-[#0E2A22] text-[#E5C989] border border-[#C5A059] text-xs font-medium flex items-center gap-1.5 hover:bg-[#163D31] transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? '已複製' : '複製邀請'}</span>
            </button>
          </div>

          {/* Pawn Emblem Picker */}
          <div className="mt-5">
            <div className="text-xs font-serif-hk font-bold text-[#1E1B18]/75 mb-2">選擇你的典藏棋子</div>
            <div className="grid grid-cols-4 gap-2">
              {PAWN_PRESETS.map((preset) => {
                const isMine = myPlayer?.emblem === preset.id;
                const isTaken = takenEmblems.has(preset.id);
                return (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={isTaken}
                    onClick={() => onSelectEmblem(preset.id)}
                    className={`flex flex-col items-center py-2.5 px-2 rounded-lg border transition-all cursor-pointer ${
                      isMine
                        ? 'bg-[#0E2A22] text-[#E5C989] border-[#C5A059] shadow-md'
                        : isTaken
                          ? 'bg-[#1E1B18]/5 border-[#1E1B18]/10 opacity-40 cursor-not-allowed'
                          : 'bg-[#FAF6EE] border-[#C5A059]/45 hover:border-[#C5A059]'
                    }`}
                  >
                    <ChessPawnSvg emblem={preset.id} color={preset.color} className="w-7 h-7" />
                    <span className="text-xs font-serif-hk font-bold mt-1">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Players Roster */}
          <div className="mt-5">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-serif-hk font-bold text-[#1E1B18]/75 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#7C4D3A]" />
                已入座玩家 ({roomState.players.length}/4)
              </span>
              {isHost && roomState.players.length < 4 && (
                <button
                  type="button"
                  onClick={onAddBot}
                  className="text-xs px-2.5 py-1 rounded border border-[#C5A059] text-[#0E2A22] hover:bg-[#C5A059]/20 flex items-center gap-1 font-medium transition-colors cursor-pointer"
                >
                  <Bot className="w-3.5 h-3.5" />
                  <span>加入 AI 對手</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {roomState.players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between bg-[#FAF6EE] border border-[#C5A059]/50 rounded-lg px-3 py-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ChessPawnSvg emblem={p.emblem} color={p.color} className="w-6 h-6 shrink-0" />
                    <div className="min-w-0">
                      <div className="font-serif-hk font-bold text-sm truncate flex items-center gap-1">
                        <span className="truncate">{p.name}</span>
                        {!p.connected && !p.isBot && (
                          <WifiOff className="w-3 h-3 text-[#C0392B] shrink-0" />
                        )}
                      </div>
                      <div className="text-[10px] text-[#1E1B18]/55">
                        {p.id === roomState.hostId
                          ? '房主'
                          : p.isBot
                            ? '電腦托管'
                            : !p.connected
                              ? '已離線（10秒後移出）'
                              : '玩家'}
                      </div>
                    </div>
                  </div>
                  {isHost && p.id !== playerId && (
                    <button
                      type="button"
                      onClick={() => onKickPlayer(p.id)}
                      className="text-[#1E1B18]/50 hover:text-[#C0392B] hover:bg-[#C0392B]/10 rounded px-1.5 py-1 text-[10px] flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
                      title={`移除 ${p.name}`}
                    >
                      <UserMinus className="w-3.5 h-3.5" />
                      <span>移除</span>
                    </button>
                  )}
                </div>
              ))}
              {Array.from({ length: 4 - roomState.players.length }).map((_, idx) => (
                <div
                  key={`empty-${idx}`}
                  className="flex items-center justify-center border border-dashed border-[#C5A059]/45 rounded-lg px-3 py-3 text-xs text-[#1E1B18]/40"
                >
                  等待入座...
                </div>
              ))}
            </div>
          </div>

          {error && (
            <div className="mt-4 px-3 py-2 rounded bg-[#C0392B]/12 border border-[#C0392B]/40 text-xs text-[#A93226]">
              {error}
            </div>
          )}

          {/* Footer Actions */}
          <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-[#C5A059]/40">
            <button
              type="button"
              onClick={onLeave}
              className="px-4 py-2 rounded-lg border border-[#1E1B18]/25 text-xs font-medium text-[#1E1B18]/70 hover:bg-[#1E1B18]/10 transition-colors cursor-pointer"
            >
              離開房間
            </button>

            {isHost ? (
              <button
                type="button"
                disabled={roomState.players.length < 2}
                onClick={onStartGame}
                className="px-6 py-2.5 rounded-lg bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-45 text-[#E5C989] border border-[#C5A059] font-serif-hk font-bold text-sm tracking-widest flex items-center gap-2 shadow-lg transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>開始遊戲</span>
              </button>
            ) : (
              <div className="text-xs text-[#1E1B18]/65 font-serif-hk">等待房主點擊「開始遊戲」...</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Entry View (Create or Join)
  return (
    <div className="min-h-screen w-full emerald-felt-bg flex items-center justify-center p-4 relative overflow-hidden">
      <BauhiniaWatermark className="pointer-events-none absolute w-[560px] h-[560px] opacity-40" />

      <div className="relative z-10 w-full max-w-md ivory-paper-bg rounded-xl border-2 border-[#C5A059] p-7 text-[#1E1B18] shadow-[0_28px_80px_rgba(0,0,0,0.6)]">
        <div className="text-center border-b border-[#C5A059]/50 pb-5">
          <div className="text-[10px] uppercase tracking-[0.34em] text-[#7C4D3A] font-semibold">
            HONG KONG COLLECTOR&apos;S EDITION
          </div>
          <h1 className="font-serif-hk font-black text-4xl tracking-[0.22em] pl-[0.22em] text-[#1E1B18] mt-1.5">
            香江大亨
          </h1>
          <p className="text-xs text-[#1E1B18]/65 mt-2">多人實時線上香港地產大亨 · 權威伺服器同步</p>
        </div>

        <div className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-serif-hk font-bold text-[#1E1B18]/80 mb-1.5">
              玩家稱號
            </label>
            <input
              type="text"
              maxLength={12}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="例如：中環陳生"
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#FAF6EE] border border-[#C5A059]/60 text-sm text-[#1E1B18] placeholder:text-[#1E1B18]/35 focus:outline-none focus:border-[#0E2A22]"
            />
          </div>

          <div>
            <label className="block text-xs font-serif-hk font-bold text-[#1E1B18]/80 mb-1.5">
              選擇棋子徽章
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PAWN_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setEmblem(p.id)}
                  className={`flex flex-col items-center py-2 rounded-lg border transition-all cursor-pointer ${
                    emblem === p.id
                      ? 'bg-[#0E2A22] text-[#E5C989] border-[#C5A059] shadow-md'
                      : 'bg-[#FAF6EE] border-[#C5A059]/40 hover:border-[#C5A059]'
                  }`}
                >
                  <ChessPawnSvg emblem={p.id} color={p.color} className="w-6 h-6" />
                  <span className="text-[11px] font-serif-hk font-bold mt-1">{p.label}</span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div className="px-3 py-2 rounded bg-[#C0392B]/12 border border-[#C0392B]/40 text-xs text-[#A93226]">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={!connected}
            onClick={() => onCreateRoom(name || '香江大亨', emblem)}
            className="w-full py-3 rounded-lg bg-[#0E2A22] hover:bg-[#163D31] disabled:opacity-50 text-[#E5C989] border border-[#C5A059] font-serif-hk font-bold text-sm tracking-widest flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>開設新房間</span>
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#C5A059]/40" />
            <span className="mx-3 text-[11px] text-[#1E1B18]/50">或輸入 4 位房號加入</span>
            <div className="flex-grow border-t border-[#C5A059]/40" />
          </div>

          <div className="flex gap-2">
            <input
              type="text"
              maxLength={4}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="房號 (如 AB12)"
              className="flex-1 px-3.5 py-2.5 rounded-lg bg-[#FAF6EE] border border-[#C5A059]/60 text-sm font-sans-ui tabular-nums uppercase tracking-[0.2em] text-center text-[#1E1B18] placeholder:tracking-normal placeholder:text-[#1E1B18]/35 focus:outline-none focus:border-[#0E2A22]"
            />
            <button
              type="button"
              disabled={!connected || roomCode.trim().length < 4}
              onClick={() => onJoinRoom(roomCode, name || '香江玩家', emblem)}
              className="px-5 py-2.5 rounded-lg bg-[#7C4D3A] hover:bg-[#6A4030] disabled:opacity-45 text-[#F4EFE6] border border-[#C5A059] font-serif-hk font-bold text-sm tracking-wider transition-colors cursor-pointer"
            >
              加入房間
            </button>
          </div>
        </div>

        <div className="mt-5 text-center text-[11px] text-[#1E1B18]/50">
          {connected ? '已連接權威遊戲伺服器' : '正在連接伺服器...'}
        </div>
      </div>
    </div>
  );
};
