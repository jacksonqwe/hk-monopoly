import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bot,
  Check,
  Copy,
  Gavel,
  Link2,
  Play,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserMinus,
  Users,
  WifiOff,
} from 'lucide-react';
import { PAWN_PRESETS } from '@shared/boardData';
import { PawnEmblem, RoomState } from '@shared/types';
import { PendingReconnectSession } from '../hooks/useSocket';
import { BauhiniaWatermark, ChessPawnSvg } from './SvgIcons';

interface LobbyProps {
  connected: boolean;
  roomState: RoomState | null;
  playerId: string | null;
  pendingReconnect: PendingReconnectSession | null;
  error: string | null;
  onCreateRoom: (name: string, emblem: PawnEmblem) => void;
  onJoinRoom: (roomId: string, name: string, emblem: PawnEmblem) => void;
  onReconnect: () => void;
  onDismissReconnect: () => void;
  onSelectEmblem: (emblem: PawnEmblem) => void;
  onAddBot: () => void;
  onKickPlayer: (targetId: string) => void;
  onStartGame: () => void;
  onLeave: () => void;
}

const SHOWCASE_PIPS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const MiniShowcaseDie: React.FC<{ className: string }> = ({ className }) => (
  <div className={`absolute w-[46px] h-[46px] ${className}`}>
    {[1, 2, 3, 4, 5, 6].map((face) => (
      <div
        key={face}
        className={`dice-face dice-face-${face}`}
        style={{
          background: 'linear-gradient(145deg, #FCEBB6 0%, #D4AF37 55%, #9B7420 100%)',
          borderColor: '#FFF5D6',
        }}
      >
        {Array.from({ length: 9 }).map((_, idx) => (
          <div key={idx} className="flex items-center justify-center">
            {SHOWCASE_PIPS[face].includes(idx) && (
              <span
                className="w-[6.5px] h-[6.5px] rounded-full"
                style={{
                  background: face === 1 || face === 4 ? '#8E1D17' : '#1E1B18',
                  boxShadow: 'inset 0 1px 1.5px rgba(0,0,0,0.7)',
                }}
              />
            )}
          </div>
        ))}
      </div>
    ))}
  </div>
);

const IsometricShowcase: React.FC = () => {
  const perimeterColors = [
    '#7C4D3A', '#5B9BD5', '#B84A7F', '#D97736',
    '#C0392B', '#D4AC0D', '#2E7D5B', '#1F3A68',
  ];

  return (
    <div
      className="relative w-full h-[330px] sm:h-[380px] flex items-center justify-center select-none"
      style={{ perspective: '1100px' }}
    >
      {/* Ambient golden floor glow */}
      <div
        className="pointer-events-none absolute w-[360px] h-[180px] rounded-full blur-3xl opacity-35"
        style={{
          background: 'radial-gradient(circle, rgba(212,175,55,0.65) 0%, rgba(14,42,34,0) 70%)',
          transform: 'translateY(48px)',
        }}
      />

      {/* Floating Isometric 3D Miniature Board */}
      <div
        className="lobby-iso-board relative w-[270px] h-[270px] sm:w-[310px] sm:h-[310px] rounded-xl p-2"
        style={{
          background: 'linear-gradient(145deg, #E2C06B 0%, #9E7829 55%, #5C4312 100%)',
          boxShadow:
            '0 14px 0 #3D2B0D, 0 22px 0 #1F1507, 0 42px 70px rgba(0,0,0,0.8)',
        }}
      >
        {/* Ivory inner tabletop */}
        <div
          className="relative w-full h-full rounded-lg ivory-paper-bg border border-[#1E1B18]/25 p-3 flex flex-col justify-between"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Top color bands */}
          <div className="grid grid-cols-8 gap-1 h-4">
            {perimeterColors.map((c, i) => (
              <div key={`t-${i}`} className="rounded-[2px] border border-[#C5A059]/60" style={{ backgroundColor: c }} />
            ))}
          </div>

          {/* Center Sanctuary + Rising Golden HK Skyline */}
          <div
            className="relative flex-1 my-2 border border-[#C5A059]/65 rounded flex items-center justify-center overflow-visible"
            style={{ transformStyle: 'preserve-3d' }}
          >
            <BauhiniaWatermark className="w-32 h-32 opacity-70" />

            {/* Extruded Golden Victoria Harbour Towers (3D CSS prisms rising upward) */}
            <div
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* IFC-inspired Tall Golden Tower */}
              <div
                className="absolute w-7 h-7"
                style={{
                  transform: 'translate3d(-34px, -10px, 24px)',
                  background: 'linear-gradient(135deg, #FCEBB6 0%, #C5A059 100%)',
                  boxShadow: '6px 6px 0 #7E5E24, 12px 12px 18px rgba(0,0,0,0.45)',
                  border: '1px solid #FFF3CD',
                }}
              />
              {/* Bank of China Geometric Spire */}
              <div
                className="absolute w-6 h-6"
                style={{
                  transform: 'translate3d(28px, -24px, 34px) rotateZ(45deg)',
                  background: 'linear-gradient(135deg, #2E7D5B 0%, #D4AF37 100%)',
                  boxShadow: '5px 5px 0 #123326, 10px 10px 18px rgba(0,0,0,0.45)',
                  border: '1px solid #F6E2A8',
                }}
              />
              {/* Peak Pavilion Block */}
              <div
                className="absolute w-5 h-5"
                style={{
                  transform: 'translate3d(38px, 28px, 16px)',
                  background: 'linear-gradient(135deg, #D4AF37 0%, #7C4D3A 100%)',
                  boxShadow: '4px 4px 0 #3D2419, 8px 8px 14px rgba(0,0,0,0.4)',
                  border: '1px solid #F6E2A8',
                }}
              />
            </div>

            {/* Two Floating 3D Metallic Gold Dice */}
            <MiniShowcaseDie className="lobby-die-a left-[26%] top-[34%]" />
            <MiniShowcaseDie className="lobby-die-b right-[22%] bottom-[26%]" />
          </div>

          {/* Bottom color bands */}
          <div className="grid grid-cols-8 gap-1 h-4">
            {[...perimeterColors].reverse().map((c, i) => (
              <div key={`b-${i}`} className="rounded-[2px] border border-[#C5A059]/60" style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export const Lobby: React.FC<LobbyProps> = ({
  connected,
  roomState,
  playerId,
  pendingReconnect,
  error,
  onCreateRoom,
  onJoinRoom,
  onReconnect,
  onDismissReconnect,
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

  const isInWaitingRoom = Boolean(roomState && playerId);
  const isHost = Boolean(roomState && playerId && roomState.hostId === playerId);
  const takenEmblems = new Set(
    roomState?.players.filter((p) => p.id !== playerId).map((p) => p.emblem) ?? []
  );
  const myPlayer = roomState?.players.find((p) => p.id === playerId);

  return (
    <div className="h-screen w-screen overflow-hidden salon-velvet-bg flex flex-col lg:flex-row">
      {/* LEFT SHOWCASE (58% width) */}
      <div className="relative flex-1 lg:flex-none lg:w-[58%] h-full flex flex-col justify-between p-8 sm:p-12 overflow-hidden">
        {/* Top Salon Crest */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-[#D4AF37] shadow-[0_0_10px_#D4AF37]" />
            <span className="text-[11px] uppercase tracking-[0.34em] text-[#D4AF37]/90 font-semibold">
              VICTORIA HARBOUR PRIVATE SALON
            </span>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#F4EFE6]/60 px-3 py-1 rounded-full border border-[#D4AF37]/25 bg-[#081C16]/70">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                connected ? 'bg-[#34D399] shadow-[0_0_8px_#34D399]' : 'bg-[#F59E0B] animate-pulse'
              }`}
            />
            {connected ? '權威伺服器已連線' : '正在連線伺服器...'}
          </span>
        </div>

        {/* Center Editorial Title + 3D Miniature Showcase */}
        <div className="relative z-10 my-auto flex flex-col items-center text-center">
          <div className="text-[11px] sm:text-xs uppercase tracking-[0.42em] text-[#D4AF37]/85 font-semibold">
            HONG KONG COLLECTOR&apos;S EDITION
          </div>
          <h1 className="font-serif-hk font-black text-5xl sm:text-6xl xl:text-7xl tracking-[0.24em] pl-[0.24em] text-gold-metallic mt-2 drop-shadow-[0_6px_28px_rgba(212,175,55,0.22)]">
            香港大亨
          </h1>
          <div className="w-40 h-[1px] bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent mt-3" />

          {/* Live 3D Isometric Board & Skyline Showcase */}
          <IsometricShowcase />
        </div>

        {/* Bottom Feature Pillars */}
        <div className="relative z-10 grid grid-cols-3 gap-4 border-t border-[#D4AF37]/20 pt-5 max-w-xl mx-auto w-full">
          <div className="flex items-center gap-2.5 text-xs text-[#F4EFE6]/75">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <div>
              <div className="font-serif-hk font-bold text-[#F4EFE6]">權威同步</div>
              <div className="text-[10px] text-[#F4EFE6]/50">實時斷線重連與托管</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-[#F4EFE6]/75">
            <Gavel className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <div>
              <div className="font-serif-hk font-bold text-[#F4EFE6]">香港拍賣廳</div>
              <div className="text-[10px] text-[#F4EFE6]/50">10 秒實時公開競投</div>
            </div>
          </div>
          <div className="flex items-center gap-2.5 text-xs text-[#F4EFE6]/75">
            <TrendingUp className="w-4 h-4 text-[#D4AF37] shrink-0" />
            <div>
              <div className="font-serif-hk font-bold text-[#F4EFE6]">港股交易所</div>
              <div className="text-[10px] text-[#F4EFE6]/50">週一至五藍籌交易</div>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT COMMAND PANEL (42% width) */}
      <div className="relative lg:w-[42%] h-full glass-emerald border-t lg:border-t-0 lg:border-l border-[#D4AF37]/35 flex flex-col justify-center p-6 sm:p-10 xl:p-12 overflow-y-auto luxury-scroll">
        {isInWaitingRoom && roomState ? (
          /* WAITING ROOM COMMAND VIEW */
          <div className="w-full max-w-md mx-auto space-y-5">
            <div className="flex items-end justify-between border-b border-[#D4AF37]/30 pb-4">
              <div>
                <h2 className="font-serif-hk font-black text-2xl text-[#F4EFE6]">
                  等待入座
                </h2>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-widest text-[#F4EFE6]/50">房號</div>
                <div className="font-sans-ui tabular-nums font-black text-3xl tracking-[0.18em] text-gold-metallic">
                  {roomState.roomId}
                </div>
              </div>
            </div>

            {/* Copyable Invite Link */}
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[#051410]/85 border border-[#D4AF37]/35 px-3.5 py-2.5">
              <div className="flex items-center gap-2 text-xs text-[#F4EFE6]/75 truncate">
                <Link2 className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span className="truncate font-mono text-[11px]">
                  {`${window.location.origin}${window.location.pathname}?room=${roomState.roomId}`}
                </span>
              </div>
              <button
                type="button"
                onClick={copyInviteLink}
                className="shrink-0 px-3 py-1.5 rounded bg-gradient-to-r from-[#D4AF37] to-[#B0892B] text-[#14110C] text-xs font-bold flex items-center gap-1.5 hover:brightness-110 transition-all cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? '已複製' : '複製'}</span>
              </button>
            </div>

            {/* 3D Metallic Token Picker */}
            <div>
              <div className="text-xs font-serif-hk font-bold text-[#F4EFE6]/80 mb-2">棋子</div>
              <div className="grid grid-cols-4 gap-2.5">
                {PAWN_PRESETS.map((preset) => {
                  const isMine = myPlayer?.emblem === preset.id;
                  const isTaken = takenEmblems.has(preset.id);
                  return (
                    <motion.button
                      key={preset.id}
                      type="button"
                      disabled={isTaken}
                      whileHover={isTaken ? undefined : { y: -3, scale: 1.03 }}
                      whileTap={isTaken ? undefined : { scale: 0.97 }}
                      onClick={() => onSelectEmblem(preset.id)}
                      className={`flex flex-col items-center py-2.5 px-2 rounded-xl border transition-all cursor-pointer ${
                        isMine
                          ? 'bg-gradient-to-b from-[#D4AF37]/25 to-[#0B221B] text-[#FCEBB6] border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.28)]'
                          : isTaken
                            ? 'bg-white/[0.02] border-white/10 opacity-35 cursor-not-allowed'
                            : 'bg-[#081C16]/80 border-[#D4AF37]/25 hover:border-[#D4AF37]/70 text-[#F4EFE6]/80'
                      }`}
                    >
                      <ChessPawnSvg emblem={preset.id} color={preset.color} className="w-7 h-7 drop-shadow-md" />
                      <span className="text-[11px] font-serif-hk font-bold mt-1.5">{preset.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Players Roster */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-serif-hk font-bold text-[#F4EFE6]/80 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
                  玩家 ({roomState.players.length}/4)
                </span>
                {isHost && roomState.players.length < 4 && (
                  <button
                    type="button"
                    onClick={onAddBot}
                    className="text-xs px-2.5 py-1 rounded-md border border-[#D4AF37]/50 text-[#FCEBB6] hover:bg-[#D4AF37]/15 flex items-center gap-1 font-medium transition-colors cursor-pointer"
                  >
                    <Bot className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>+ AI</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {roomState.players.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between bg-[#071A14]/90 border border-[#D4AF37]/30 rounded-lg px-3 py-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#F4EFE6]/95 flex items-center justify-center border border-[#D4AF37]/70 shrink-0">
                        <ChessPawnSvg emblem={p.emblem} color={p.color} className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="font-serif-hk font-bold text-sm text-[#F4EFE6] truncate flex items-center gap-1">
                          <span className="truncate">{p.name}</span>
                          {!p.connected && !p.isBot && (
                            <WifiOff className="w-3 h-3 text-[#F87171] shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] text-[#F4EFE6]/55">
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
                        className="text-[#F4EFE6]/50 hover:text-[#FECACA] hover:bg-[#C0392B]/25 rounded px-1.5 py-1 text-[10px] flex items-center gap-0.5 transition-colors cursor-pointer shrink-0"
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
                    className="flex items-center justify-center border border-dashed border-[#D4AF37]/25 rounded-lg px-3 py-3.5 text-xs text-[#F4EFE6]/35"
                  >
                    空位
                  </div>
                ))}
              </div>
            </div>

            {error && (
              <div className="px-3.5 py-2 rounded-lg bg-[#C0392B]/20 border border-[#F87171]/45 text-xs text-[#FECACA]">
                {error}
              </div>
            )}

            {/* Footer Actions */}
            <div className="flex items-center justify-between gap-3 pt-4 border-t border-[#D4AF37]/25">
              <button
                type="button"
                onClick={onLeave}
                className="px-4 py-2.5 rounded-lg border border-[#F4EFE6]/20 text-xs font-medium text-[#F4EFE6]/70 hover:bg-white/5 hover:text-[#F4EFE6] transition-colors cursor-pointer"
              >
                離開房間
              </button>

              {isHost ? (
                <button
                  type="button"
                  disabled={roomState.players.length < 2}
                  onClick={onStartGame}
                  className="px-7 py-2.5 rounded-lg bg-gradient-to-r from-[#E5C158] via-[#D4AF37] to-[#B68D2C] hover:brightness-110 disabled:opacity-40 text-[#16120B] font-serif-hk font-black text-sm tracking-widest flex items-center gap-2 shadow-[0_10px_28px_rgba(212,175,55,0.3)] transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>開始遊戲</span>
                </button>
              ) : (
                <div className="text-xs text-[#D4AF37]/80 font-serif-hk">等待房主點擊「開始遊戲」...</div>
              )}
            </div>
          </div>
        ) : (
          /* ENTRY COMMAND PANEL */
          <div className="w-full max-w-md mx-auto space-y-5">
            {/* Manual Reconnect Banner when a valid saved session is detected */}
            {pendingReconnect && (
              <div className="rounded-xl bg-gradient-to-br from-[#163D31]/95 to-[#0A221B]/95 border border-[#D4AF37] p-4 shadow-[0_10px_28px_rgba(212,175,55,0.22)]">
                <div className="text-[10px] uppercase tracking-[0.26em] text-[#D4AF37] font-semibold">
                  ACTIVE SESSION DETECTED
                </div>
                <div className="font-serif-hk font-bold text-sm text-[#FCEBB6] mt-1">
                  偵測到未完結對局（房號{' '}
                  <span className="font-sans-ui tabular-nums tracking-widest">
                    {pendingReconnect.roomId}
                  </span>
                  ）
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={onReconnect}
                    className="py-2 px-3 rounded-lg bg-gradient-to-r from-[#E8C663] via-[#D4AF37] to-[#B38928] hover:brightness-110 text-[#14100A] font-serif-hk font-black text-xs tracking-wider flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>重新連接</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDismissReconnect}
                    className="py-2 px-3 rounded-lg bg-[#061511]/80 hover:bg-[#C0392B]/25 border border-[#D4AF37]/35 hover:border-[#F87171]/60 text-[#F4EFE6]/80 hover:text-[#FECACA] font-serif-hk font-medium text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>放棄紀錄</span>
                  </button>
                </div>
              </div>
            )}

            <div className="border-b border-[#D4AF37]/30 pb-3">
              <h2 className="font-serif-hk font-black text-2xl sm:text-3xl text-[#F4EFE6]">
                進入遊戲
              </h2>
            </div>

            {/* Nickname Input */}
            <div>
              <label className="block text-xs font-serif-hk font-bold text-[#FCEBB6]/90 mb-2">
                稱號
              </label>
              <input
                type="text"
                maxLength={12}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：中環陳生"
                className="w-full px-4 py-3 rounded-xl bg-[#051410]/90 border border-[#D4AF37]/35 text-sm text-[#F4EFE6] placeholder:text-[#F4EFE6]/30 focus:outline-none focus:border-[#D4AF37] focus:shadow-[0_0_16px_rgba(212,175,55,0.2)] transition-all"
              />
            </div>

            {/* 3D Metallic Token Cards */}
            <div>
              <label className="block text-xs font-serif-hk font-bold text-[#FCEBB6]/90 mb-2">
                棋子
              </label>
              <div className="grid grid-cols-4 gap-2.5" style={{ perspective: '600px' }}>
                {PAWN_PRESETS.map((p) => {
                  const active = emblem === p.id;
                  return (
                    <motion.button
                      key={p.id}
                      type="button"
                      whileHover={{ rotateX: -8, rotateY: 8, y: -4, scale: 1.04 }}
                      whileTap={{ scale: 0.96 }}
                      onClick={() => setEmblem(p.id)}
                      className={`relative flex flex-col items-center py-3 px-2 rounded-xl border transition-all cursor-pointer ${
                        active
                          ? 'bg-gradient-to-b from-[#D4AF37]/28 via-[#12362B] to-[#081C16] text-[#FCEBB6] border-[#D4AF37] shadow-[0_10px_24px_rgba(212,175,55,0.25)]'
                          : 'bg-[#071A14]/85 border-[#D4AF37]/25 hover:border-[#D4AF37]/65 text-[#F4EFE6]/75'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-full bg-[#F4EFE6]/95 border border-[#D4AF37]/70 flex items-center justify-center shadow-inner">
                        <ChessPawnSvg emblem={p.id} color={p.color} className="w-6 h-6" />
                      </div>
                      <span className="text-xs font-serif-hk font-bold mt-2">{p.label}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="px-3.5 py-2.5 rounded-lg bg-[#C0392B]/20 border border-[#F87171]/45 text-xs text-[#FECACA]">
                {error}
              </div>
            )}

            {/* Primary Gold CTA: Create Room */}
            <button
              type="button"
              disabled={!connected}
              onClick={() => onCreateRoom(name || '香港大亨', emblem)}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#E8C663] via-[#D4AF37] to-[#B38928] hover:brightness-110 active:scale-[0.99] disabled:opacity-45 text-[#14100A] font-serif-hk font-black text-base tracking-[0.2em] flex items-center justify-center gap-2 shadow-[0_12px_32px_rgba(212,175,55,0.3)] transition-all cursor-pointer"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>+ 開房</span>
            </button>

            <div className="relative flex items-center py-0.5">
              <div className="flex-grow border-t border-[#D4AF37]/25" />
              <span className="mx-3 text-[11px] text-[#F4EFE6]/45 tracking-wider">或輸入房號加入包廂</span>
              <div className="flex-grow border-t border-[#D4AF37]/25" />
            </div>

            {/* Compact Join Room Bar */}
            <div className="flex gap-2.5">
              <input
                type="text"
                maxLength={4}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="房號"
                className="flex-1 px-4 py-3 rounded-xl bg-[#051410]/90 border border-[#D4AF37]/35 text-sm font-sans-ui tabular-nums uppercase tracking-[0.25em] text-center text-[#FCEBB6] placeholder:tracking-normal placeholder:text-[#F4EFE6]/30 focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                disabled={!connected || roomCode.trim().length < 4}
                onClick={() => onJoinRoom(roomCode, name || '香港玩家', emblem)}
                className="px-6 py-3 rounded-xl bg-[#11352A] hover:bg-[#184839] disabled:opacity-40 text-[#FCEBB6] border border-[#D4AF37]/60 font-serif-hk font-bold text-sm tracking-widest transition-all cursor-pointer"
              >
                加入房間
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
