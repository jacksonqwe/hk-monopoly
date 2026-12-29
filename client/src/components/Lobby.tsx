import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Banknote,
  Bot,
  Check,
  ChevronUp,
  ChevronsUp,
  Copy,
  Crosshair,
  HelpCircle,
  Link2,
  Palette,
  Play,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  UserMinus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  MASCOT_COLORS,
  MASCOT_PRESETS,
  PAWN_PRESETS,
  STAR_FIRST_SPAWN_DAY,
  STAR_RESPAWN_COOLDOWN_DAYS,
  TARGET_STARS_TO_WIN,
  getMascotLabel,
  isValidMascotId,
  normalizeAccentColor,
  resolvePlayerMascotId,
} from '@shared/boardData';
import { MascotId, PawnEmblem, RoomState } from '@shared/types';
import { PendingReconnectSession } from '../hooks/useSocket';
import { BauhiniaWatermark, ChessPawnSvg } from './SvgIcons';
import { RemoteCursorMapRef, TycoonMascot } from './TycoonMascot';

const MASCOT_PREF_KEY = 'hk_monopoly_mascot_pref_v1';

function loadSavedMascotPref(): { mascotId: MascotId; accentColor: string } {
  try {
    const raw = localStorage.getItem(MASCOT_PREF_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { mascotId?: unknown; accentColor?: unknown };
      const mascotId = isValidMascotId(parsed.mascotId) ? parsed.mascotId : 'tycoon';
      const accentColor = normalizeAccentColor(parsed.accentColor) ?? MASCOT_COLORS[0].hex;
      return { mascotId, accentColor };
    }
  } catch {
    // ignore storage errors
  }
  return { mascotId: 'tycoon', accentColor: MASCOT_COLORS[0].hex };
}

function saveMascotPref(mascotId: MascotId, accentColor: string): void {
  try {
    localStorage.setItem(MASCOT_PREF_KEY, JSON.stringify({ mascotId, accentColor }));
  } catch {
    // ignore storage errors
  }
}

interface LobbyProps {
  connected: boolean;
  roomState: RoomState | null;
  playerId: string | null;
  pendingReconnect: PendingReconnectSession | null;
  error: string | null;
  remoteCursorsRef?: RemoteCursorMapRef;
  onEmitCursorLook?: (nx: number, ny: number) => void;
  onCreateRoom: (name: string, emblem: PawnEmblem, mascotId?: MascotId, accentColor?: string) => void;
  onJoinRoom: (roomId: string, name: string, emblem?: PawnEmblem, mascotId?: MascotId, accentColor?: string) => void;
  onReconnect: () => void;
  onDismissReconnect: () => void;
  onSelectEmblem: (emblem: PawnEmblem) => void;
  onSelectMascot: (opts: { targetPlayerId?: string; mascotId?: MascotId; accentColor?: string }) => void;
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
  remoteCursorsRef,
  onEmitCursorLook,
  onCreateRoom,
  onJoinRoom,
  onReconnect,
  onDismissReconnect,
  onSelectEmblem,
  onSelectMascot,
  onAddBot,
  onKickPlayer,
  onStartGame,
  onLeave,
}) => {
  const initialPref = loadSavedMascotPref();
  const [name, setName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [emblem, setEmblem] = useState<PawnEmblem>('crown');
  const [mascotId, setMascotId] = useState<MascotId>(initialPref.mascotId);
  const [accentColor, setAccentColor] = useState<string>(initialPref.accentColor);
  const [editingBotId, setEditingBotId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [winRulesOpen, setWinRulesOpen] = useState(false);
  const winRulesRef = useRef<HTMLDivElement | null>(null);

  // Two-page vertical curtain state: 0 = Full-Screen Cover, 1 = Entry Salon
  const [page, setPage] = useState<0 | 1>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('room')) return 1;
    }
    return 0;
  });
  const [isDragging, setIsDragging] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const curtainRef = useRef<HTMLDivElement | null>(null);
  const page2Ref = useRef<HTMLDivElement | null>(null);
  const wheelCooldownRef = useRef<number>(0);
  const didDragRef = useRef<boolean>(false);
  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number;
    originPage: 0 | 1;
    startY: number;
    lastY: number;
    lastTime: number;
    velocityY: number;
    currentDy: number;
  }>({
    active: false,
    pointerId: -1,
    originPage: 0,
    startY: 0,
    lastY: 0,
    lastTime: 0,
    velocityY: 0,
    currentDy: 0,
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const handler = (ev: MediaQueryListEvent) => setPrefersReducedMotion(ev.matches);
    mq.addEventListener?.('change', handler);
    return () => mq.removeEventListener?.('change', handler);
  }, []);

  // Skip Page 1 automatically when entering a room or when a reconnect banner is detected
  useEffect(() => {
    if ((roomState && playerId) || pendingReconnect) {
      setPage(1);
    }
  }, [roomState, playerId, pendingReconnect]);

  // Apply inert attribute to offscreen curtain page so Tab focus never hits hidden controls
  useEffect(() => {
    const cEl = curtainRef.current;
    const p2El = page2Ref.current;
    if (cEl) {
      if (page === 1 && !isDragging) cEl.setAttribute('inert', '');
      else cEl.removeAttribute('inert');
    }
    if (p2El) {
      if (page === 0 && !isDragging) p2El.setAttribute('inert', '');
      else p2El.removeAttribute('inert');
    }
    return () => {
      cEl?.removeAttribute('inert');
      p2El?.removeAttribute('inert');
    };
  }, [page, isDragging, roomState, playerId]);

  const applyCurtainProgress = useCallback(
    (progress: number, immediate: boolean) => {
      // progress: 0 = Page 1 fully covering, 1 = Page 1 fully lifted offscreen revealing Page 2
      const clamped = Math.max(-0.08, Math.min(1, progress));
      const curtainEl = curtainRef.current;
      const p2El = page2Ref.current;
      const transition = immediate
        ? 'none'
        : prefersReducedMotion
          ? 'opacity 180ms ease'
          : 'transform 650ms cubic-bezier(0.22, 1, 0.36, 1), opacity 500ms ease';

      if (curtainEl) {
        curtainEl.style.transition = transition;
        if (prefersReducedMotion && !immediate) {
          curtainEl.style.transform = clamped >= 0.5 ? 'translate3d(0, -100%, 0)' : 'translate3d(0, 0, 0)';
          curtainEl.style.opacity = clamped >= 0.5 ? '0' : '1';
        } else {
          curtainEl.style.transform = `translate3d(0, ${-clamped * 100}%, 0)`;
          curtainEl.style.opacity = '1';
        }
      }
      if (p2El) {
        p2El.style.transition = transition;
        const pNorm = Math.max(0, Math.min(1, clamped));
        if (prefersReducedMotion) {
          p2El.style.transform = 'translate3d(0, 0, 0) scale(1)';
          p2El.style.opacity = pNorm >= 0.5 ? '1' : '0';
        } else {
          const scale = 0.96 + 0.04 * pNorm;
          const ty = (1 - pNorm) * 20;
          const op = 0.58 + 0.42 * pNorm;
          p2El.style.transform = `translate3d(0, ${ty.toFixed(1)}px, 0) scale(${scale.toFixed(4)})`;
          p2El.style.opacity = op.toFixed(3);
        }
      }
    },
    [prefersReducedMotion]
  );

  // Sync visual position whenever settled page changes
  useEffect(() => {
    if (!isDragging) {
      applyCurtainProgress(page, false);
    }
  }, [page, isDragging, applyCurtainProgress]);

  const goToPage = useCallback((nextPage: 0 | 1) => {
    wheelCooldownRef.current = Date.now() + 700;
    setPage(nextPage);
  }, []);

  // Keyboard navigation (ArrowDown/PageDown on Page 1 -> Page 2; ArrowUp/PageUp on Page 2 -> Page 1)
  useEffect(() => {
    if (roomState && playerId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (document.activeElement?.tagName ?? '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (page === 0 && (e.key === 'ArrowDown' || e.key === 'PageDown')) {
        e.preventDefault();
        goToPage(1);
      } else if (page === 1 && (e.key === 'ArrowUp' || e.key === 'PageUp')) {
        e.preventDefault();
        goToPage(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, roomState, playerId, goToPage]);

  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      if (roomState && playerId) return;
      const now = Date.now();
      if (now < wheelCooldownRef.current) return;
      if (page === 0 && e.deltaY > 18) {
        goToPage(1);
      } else if (page === 1 && e.deltaY < -18) {
        // Only slide back to Page 1 if not scrolling inside a scrolled sub-container
        let el = e.target as HTMLElement | null;
        while (el && el !== e.currentTarget) {
          if (el.scrollTop > 0) return;
          el = el.parentElement;
        }
        goToPage(0);
      }
    },
    [page, roomState, playerId, goToPage]
  );

  const isInteractiveTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) return false;
    return Boolean(target.closest('input, textarea, button, a, [role="button"], [data-no-curtain-drag="true"]'));
  };

  const handleCurtainPointerDown = (e: React.PointerEvent<HTMLDivElement>, originPage: 0 | 1) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (originPage === 1 && isInteractiveTarget(e.target)) return;
    // On Page 1, allow clicking top-right status or interactive controls, but still allow dragging from the bottom pull cue
    if (originPage === 0 && e.target instanceof HTMLElement && e.target.closest('a, input')) return;

    const now = performance.now();
    didDragRef.current = false;
    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      originPage,
      startY: e.clientY,
      lastY: e.clientY,
      lastTime: now,
      velocityY: 0,
      currentDy: 0,
    };
  };

  const handleCurtainPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;

    const dy = e.clientY - st.startY;
    const now = performance.now();
    const dt = Math.max(1, now - st.lastTime);
    st.velocityY = (e.clientY - st.lastY) / dt;
    st.lastY = e.clientY;
    st.lastTime = now;
    st.currentDy = dy;

    if (Math.abs(dy) > 6) {
      if (!didDragRef.current) {
        didDragRef.current = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore pointer capture failure
        }
      }
    } else {
      return;
    }

    const vh = Math.max(300, window.innerHeight);
    if (st.originPage === 0) {
      // Dragging upward (dy < 0) moves curtain 1:1; dragging downward applies gentle rubber-band resistance
      const progress = dy < 0 ? Math.min(1, -dy / vh) : -Math.min(0.06, (dy * 0.2) / vh);
      applyCurtainProgress(progress, true);
    } else {
      // On Page 2: dragging downward (dy > 0) pulls Page 1 back down
      if (dy > 0) {
        const progress = Math.max(0, 1 - dy / vh);
        applyCurtainProgress(progress, true);
      }
    }
  };

  const handleCurtainPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (!st.active || st.pointerId !== e.pointerId) return;
    st.active = false;

    if (!didDragRef.current) return;

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    const vh = Math.max(300, window.innerHeight);
    const dy = st.currentDy;
    const vy = st.velocityY; // px/ms

    let targetPage: 0 | 1 = st.originPage;
    if (st.originPage === 0) {
      if (-dy >= vh * 0.22 || -vy > 0.45) {
        targetPage = 1;
      }
    } else {
      if (dy >= vh * 0.22 || vy > 0.45) {
        targetPage = 0;
      }
    }

    setIsDragging(false);
    setPage(targetPage);
    applyCurtainProgress(targetPage, false);
    // Reset didDrag slightly after click phase so accidental click on pull cue is suppressed
    setTimeout(() => {
      didDragRef.current = false;
    }, 60);
  };

  useEffect(() => {
    if (!winRulesOpen) return;
    const onPointerDown = (e: MouseEvent | TouchEvent) => {
      if (winRulesRef.current && !winRulesRef.current.contains(e.target as Node)) {
        setWinRulesOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWinRulesOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('touchstart', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('touchstart', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [winRulesOpen]);

  const handleLocalMascotChange = (nextMascot: MascotId) => {
    setMascotId(nextMascot);
    saveMascotPref(nextMascot, accentColor);
  };

  const handleLocalColorChange = (nextColor: string) => {
    setAccentColor(nextColor);
    saveMascotPref(mascotId, nextColor);
  };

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

  const statusBadge = (
    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#F4EFE6]/70 px-3 py-1 rounded-full border border-[#D4AF37]/30 bg-[#071B15]/85 backdrop-blur-md shadow-sm">
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          connected ? 'bg-[#34D399] shadow-[0_0_8px_#34D399]' : 'bg-[#F59E0B] animate-pulse'
        }`}
      />
      <span>{connected ? '已連接伺服器' : '正在連接伺服器'}</span>
    </span>
  );

  // WAITING ROOM: Full-viewport centered luxury salon (skips Page 1 automatically)
  if (isInWaitingRoom && roomState) {
    return (
      <div key="waiting-room-view" className="relative h-[100dvh] w-screen overflow-hidden salon-velvet-bg flex flex-col">
        {/* Ambient Radial Gold Glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 42%, rgba(212,175,55,0.12) 0%, rgba(14,42,34,0) 62%)',
          }}
        />

        {/* Top Bar */}
        <div className="relative z-20 shrink-0 flex items-center justify-between px-6 sm:px-10 py-4">
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-[#D4AF37] shadow-[0_0_10px_#D4AF37]" />
            <span className="text-[11px] uppercase tracking-[0.3em] text-[#D4AF37]/90 font-semibold">
              VICTORIA HARBOUR PRIVATE SALON
            </span>
          </div>
          {statusBadge}
        </div>

        {/* Centered Waiting Room Card */}
        <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-4 pb-6 overflow-y-auto luxury-scroll">
          <div className="w-full max-w-[500px] glass-emerald rounded-2xl border border-[#D4AF37]/45 shadow-[0_24px_70px_rgba(0,0,0,0.75),0_0_36px_rgba(212,175,55,0.12)] px-5 sm:px-7 py-5 space-y-3.5 my-auto">
            <div className="flex items-end justify-between border-b border-[#D4AF37]/30 pb-3">
              <div ref={winRulesRef} className="relative">
                <div className="flex items-center gap-2">
                  <h2 className="font-serif-hk font-black text-2xl text-[#F4EFE6]">
                    等待入座
                  </h2>
                  <button
                    type="button"
                    aria-label="勝出條件"
                    aria-expanded={winRulesOpen}
                    title="勝出條件"
                    onClick={() => setWinRulesOpen((v) => !v)}
                    className={`w-6 h-6 rounded-full border flex items-center justify-center transition-all cursor-pointer ${
                      winRulesOpen
                        ? 'bg-[#D4AF37]/25 border-[#F5D77A] text-[#FFF6DC] shadow-[0_0_12px_rgba(245,215,122,0.4)]'
                        : 'bg-[#071D17]/80 border-[#D4AF37]/50 text-[#D4AF37] hover:border-[#F5D77A] hover:text-[#FFF6DC] hover:shadow-[0_0_10px_rgba(212,175,55,0.3)]'
                    }`}
                  >
                    <HelpCircle className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Compact Luxury Win Conditions Popover */}
                {winRulesOpen && (
                  <div
                    role="dialog"
                    aria-label="勝出條件"
                    className="absolute left-0 top-full mt-2 z-50 w-[308px] sm:w-[330px] rounded-xl bg-[#051813]/98 border border-[#D4AF37]/75 shadow-[0_18px_50px_rgba(0,0,0,0.85),0_0_24px_rgba(212,175,55,0.18)] backdrop-blur-xl p-3.5 text-left"
                  >
                    <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-[#D4AF37]/25">
                      <span className="font-serif-hk font-black text-sm text-[#FCEBB6] tracking-wider">
                        勝出條件
                      </span>
                      <button
                        type="button"
                        aria-label="關閉"
                        onClick={() => setWinRulesOpen(false)}
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[#F4EFE6]/55 hover:text-[#FCEBB6] hover:bg-white/10 transition-colors cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-2.5 text-[11.5px] leading-relaxed text-[#F4EFE6]/85">
                      <div className="flex items-start gap-2">
                        <Star className="w-3.5 h-3.5 fill-[#F5C542] text-[#F5C542] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-serif-hk font-bold text-[#FFF6DC]">
                            集齊 {TARGET_STARS_TO_WIN} 粒星
                          </div>
                          <p className="text-[11px] text-[#F4EFE6]/72 mt-0.5">
                            第 {STAR_FIRST_SPAWN_DAY} 日起登場，停在「星星站」即得 +1 星（領走後冷卻 {STAR_RESPAWN_COOLDOWN_DAYS} 日），完成該步結算且未破產即勝出。
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <Banknote className="w-3.5 h-3.5 text-[#34D399] shrink-0 mt-0.5" />
                        <div>
                          <div className="font-serif-hk font-bold text-[#D1FAE5]">
                            對手全數破產
                          </div>
                          <p className="text-[11px] text-[#F4EFE6]/72 mt-0.5">
                            令其餘所有玩家破產，成為最後大亨。
                          </p>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-[#D4AF37]/20 flex items-center gap-1.5 text-[10.5px] text-[#F4EFE6]/55">
                        <Crosshair className="w-3 h-3 text-[#34D399] shrink-0" />
                        <span>停在「目標站」另獎現金（$1,200 起，每日 +$300 至 $3,000）。</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-widest text-[#F4EFE6]/50">房號</div>
                <div className="font-sans-ui tabular-nums font-black text-2xl tracking-[0.18em] text-gold-metallic leading-none mt-0.5">
                  {roomState.roomId}
                </div>
              </div>
            </div>

            {/* Copyable Invite Link */}
            <div className="flex items-center justify-between gap-2 rounded-lg bg-[#051410]/85 border border-[#D4AF37]/35 px-3 py-2">
              <div className="flex items-center gap-2 text-xs text-[#F4EFE6]/75 truncate">
                <Link2 className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
                <span className="truncate font-mono text-[11px]">
                  {`${window.location.origin}${window.location.pathname}?room=${roomState.roomId}`}
                </span>
              </div>
              <button
                type="button"
                onClick={copyInviteLink}
                className="shrink-0 px-2.5 py-1 rounded bg-gradient-to-r from-[#D4AF37] to-[#B0892B] text-[#14110C] text-[11px] font-bold flex items-center gap-1 hover:brightness-110 transition-all cursor-pointer"
              >
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? '已複製' : '複製'}</span>
              </button>
            </div>

            {/* Players Roster with Live Cursor-Tracking Mascots & Inline Selector */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-serif-hk font-bold text-[#F4EFE6]/85 flex items-center gap-1.5">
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

              <div className="space-y-2">
                {roomState.players.map((p) => {
                  const isMe = p.id === playerId;
                  const pMascotId = resolvePlayerMascotId(p.mascotId, p.seatIndex);
                  const canHostEditBot = isHost && p.isBot;
                  const showSelector = isMe || (canHostEditBot && editingBotId === p.id);
                  const otherTakenColors = new Set(
                    roomState.players
                      .filter((other) => other.id !== p.id)
                      .map((other) => normalizeAccentColor(other.color))
                      .filter((c): c is string => Boolean(c))
                  );

                  return (
                    <div
                      key={p.id}
                      className={`rounded-xl border transition-all px-3 py-2.5 ${
                        isMe
                          ? 'bg-gradient-to-br from-[#0E2D23]/95 to-[#061813]/95 border-[#D4AF37]/70 shadow-[0_0_18px_rgba(212,175,55,0.16)]'
                          : 'bg-[#071A14]/90 border-[#D4AF37]/28'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className="rounded-full p-0.5 shrink-0"
                            style={{
                              border: `2px solid ${p.color}`,
                              boxShadow: `0 0 12px ${p.color}44`,
                            }}
                          >
                            <TycoonMascot
                              playerId={p.id}
                              mascotId={pMascotId}
                              accentColor={p.color}
                              mood="idle"
                              isSelf={isMe}
                              isBot={p.isBot}
                              isActive={isMe}
                              sizePx={isMe ? 56 : 44}
                              remoteCursorsRef={remoteCursorsRef}
                              onEmitCursorLook={isMe ? onEmitCursorLook : undefined}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-serif-hk font-bold text-sm text-[#F4EFE6] truncate flex items-center gap-1.5">
                              <span className="truncate">{p.name}</span>
                              {isMe && (
                                <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#D4AF37]/25 text-[#FCEBB6] border border-[#D4AF37]/45 shrink-0">
                                  你
                                </span>
                              )}
                              {!p.connected && !p.isBot && (
                                <WifiOff className="w-3 h-3 text-[#F87171] shrink-0" />
                              )}
                            </div>
                            <div className="text-[10px] text-[#F4EFE6]/60 flex items-center gap-1.5 mt-0.5">
                              <span>
                                {p.id === roomState.hostId
                                  ? '房主'
                                  : p.isBot
                                    ? '電腦'
                                    : !p.connected
                                      ? '已離線'
                                      : '玩家'}
                              </span>
                              <span>·</span>
                              <span className="text-[#FCEBB6]/85">{getMascotLabel(pMascotId)}</span>
                              <span>·</span>
                              <span className="text-[#D4AF37]">
                                {PAWN_PRESETS.find((x) => x.id === p.emblem)?.label ?? '皇冠'}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {canHostEditBot && (
                            <button
                              type="button"
                              onClick={() => setEditingBotId((curr) => (curr === p.id ? null : p.id))}
                              className={`px-2 py-1 rounded text-[10px] flex items-center gap-1 border transition-colors cursor-pointer ${
                                editingBotId === p.id
                                  ? 'bg-[#D4AF37]/25 border-[#D4AF37] text-[#FCEBB6]'
                                  : 'bg-white/[0.04] border-[#D4AF37]/30 text-[#F4EFE6]/75 hover:border-[#D4AF37]/70'
                              }`}
                              title="自訂電腦外觀"
                            >
                              <Palette className="w-3 h-3" />
                              <span>外觀</span>
                            </button>
                          )}
                          {isHost && p.id !== playerId && (
                            <button
                              type="button"
                              onClick={() => {
                                if (editingBotId === p.id) setEditingBotId(null);
                                onKickPlayer(p.id);
                              }}
                              className="text-[#F4EFE6]/50 hover:text-[#FECACA] hover:bg-[#C0392B]/25 rounded px-1.5 py-1 text-[10px] flex items-center gap-0.5 transition-colors cursor-pointer"
                              title={`移除 ${p.name}`}
                            >
                              <UserMinus className="w-3.5 h-3.5" />
                              <span>移除</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Compact Luxury Mascot + Color Selector (for Self or Expanded AI Slot) */}
                      {showSelector && (
                        <div className="mt-2.5 pt-2.5 border-t border-[#D4AF37]/20 space-y-2">
                          {/* 6 Mascot Presets */}
                          <div className="grid grid-cols-6 gap-1">
                            {MASCOT_PRESETS.map((preset) => {
                              const selected = pMascotId === preset.id;
                              return (
                                <button
                                  key={preset.id}
                                  type="button"
                                  title={preset.label}
                                  onClick={() => {
                                    if (isMe) {
                                      setMascotId(preset.id);
                                      saveMascotPref(preset.id, p.color);
                                      onSelectMascot({ mascotId: preset.id });
                                    } else {
                                      onSelectMascot({ targetPlayerId: p.id, mascotId: preset.id });
                                    }
                                  }}
                                  className={`flex flex-col items-center py-1 px-0.5 rounded-lg border transition-all cursor-pointer ${
                                    selected
                                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#FCEBB6]'
                                      : 'bg-[#051410]/70 border-white/10 hover:border-[#D4AF37]/55 text-[#F4EFE6]/65'
                                  }`}
                                >
                                  <TycoonMascot
                                    playerId={`preset_${preset.id}`}
                                    mascotId={preset.id}
                                    accentColor={p.color}
                                    sizePx={26}
                                    interactive={false}
                                  />
                                  <span className="text-[8.5px] font-serif-hk font-semibold mt-0.5 leading-tight whitespace-nowrap">
                                    {preset.label}
                                  </span>
                                </button>
                              );
                            })}
                          </div>

                          {/* 6 Accent Colors + Compact Token Emblem Picker (Self only) */}
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {MASCOT_COLORS.map((swatch) => {
                                const isActiveColor = normalizeAccentColor(p.color) === swatch.hex;
                                const isTakenColor = otherTakenColors.has(swatch.hex);
                                return (
                                  <button
                                    key={swatch.id}
                                    type="button"
                                    disabled={isTakenColor}
                                    title={isTakenColor ? `${swatch.label}（已被選用）` : swatch.label}
                                    onClick={() => {
                                      if (isMe) {
                                        setAccentColor(swatch.hex);
                                        saveMascotPref(pMascotId, swatch.hex);
                                        onSelectMascot({ accentColor: swatch.hex });
                                      } else {
                                        onSelectMascot({ targetPlayerId: p.id, accentColor: swatch.hex });
                                      }
                                    }}
                                    className={`w-5 h-5 rounded-full flex items-center justify-center transition-transform ${
                                      isTakenColor
                                        ? 'opacity-25 cursor-not-allowed'
                                        : 'cursor-pointer hover:scale-110'
                                    }`}
                                    style={{
                                      backgroundColor: swatch.hex,
                                      boxShadow: isActiveColor
                                        ? `0 0 0 2px #061813, 0 0 0 3.5px #FCEBB6`
                                        : 'inset 0 0 0 1px rgba(255,255,255,0.25)',
                                    }}
                                  >
                                    {isActiveColor && (
                                      <Check className="w-3 h-3 text-[#061813] stroke-[3]" />
                                    )}
                                  </button>
                                );
                              })}
                            </div>

                            {isMe && (
                              <div className="flex items-center gap-1">
                                {PAWN_PRESETS.map((preset) => {
                                  const isMineEmblem = myPlayer?.emblem === preset.id;
                                  const isTakenEmblem = takenEmblems.has(preset.id);
                                  return (
                                    <button
                                      key={preset.id}
                                      type="button"
                                      disabled={isTakenEmblem}
                                      title={`棋子：${preset.label}`}
                                      onClick={() => onSelectEmblem(preset.id)}
                                      className={`w-6 h-6 rounded-md border flex items-center justify-center transition-all ${
                                        isMineEmblem
                                          ? 'bg-[#D4AF37]/25 border-[#D4AF37]'
                                          : isTakenEmblem
                                            ? 'opacity-25 border-white/10 cursor-not-allowed'
                                            : 'bg-[#051410]/80 border-[#D4AF37]/25 hover:border-[#D4AF37]/65 cursor-pointer'
                                      }`}
                                    >
                                      <ChessPawnSvg
                                        emblem={preset.id}
                                        color={p.color}
                                        className="w-3.5 h-3.5"
                                      />
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}

                {roomState.players.length < 4 && (
                  <div className="flex items-center justify-center border border-dashed border-[#D4AF37]/25 rounded-lg px-3 py-2 text-xs text-[#F4EFE6]/35">
                    尚餘 {4 - roomState.players.length} 個空位
                  </div>
                )}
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
        </div>
      </div>
    );
  }

  // TWO-PAGE FULL-VIEWPORT VERTICAL CURTAIN LANDING SCREEN
  return (
    <div
      key="curtain-landing-view"
      onWheel={handleWheel}
      className="relative h-[100dvh] w-screen overflow-hidden salon-velvet-bg select-none"
    >
      {/* Persistent Top-Right Connection Status Badge (always visible across Page 1 & Page 2) */}
      <div className="fixed top-4 right-5 sm:right-9 z-40 pointer-events-none">
        {statusBadge}
      </div>

      {/* ==================== PAGE 2 (UNDERNEATH): FULL-SCREEN ENTRY SALON ==================== */}
      <div
        ref={page2Ref}
        aria-hidden={page === 0 && !isDragging}
        onPointerDown={(e) => handleCurtainPointerDown(e, 1)}
        onPointerMove={handleCurtainPointerMove}
        onPointerUp={handleCurtainPointerEnd}
        onPointerCancel={handleCurtainPointerEnd}
        className={`absolute inset-0 z-10 flex flex-col select-text ${
          page === 0 && !isDragging ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
        style={{
          transform: page === 1 ? 'translate3d(0, 0, 0) scale(1)' : 'translate3d(0, 20px, 0) scale(0.96)',
          opacity: page === 1 ? 1 : 0.58,
          willChange: 'transform, opacity',
        }}
      >
        {/* Seamless Radial Gold Ambient Glow */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 44%, rgba(212,175,55,0.13) 0%, rgba(14,42,34,0) 64%)',
          }}
        />

        {/* Page 2 Top Bar: Return to Cover + Faint Center Drag Handle */}
        <div className="relative z-20 shrink-0 flex items-center justify-between px-5 sm:px-9 pt-4 pb-1">
          <button
            type="button"
            onClick={() => goToPage(0)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#071B15]/85 hover:bg-[#0E2F25] border border-[#D4AF37]/35 hover:border-[#D4AF37]/70 text-[11px] font-serif-hk font-bold text-[#FCEBB6]/85 hover:text-[#FFF6DC] transition-all cursor-pointer"
          >
            <ChevronUp className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>返回封面</span>
          </button>

          {/* Subtle center pull-down handle cue */}
          <div
            aria-hidden="true"
            className="hidden sm:block absolute left-1/2 -translate-x-1/2 top-4 w-10 h-1 rounded-full bg-[#D4AF37]/30"
          />
          <div className="w-24" />
        </div>

        {/* Centered Full-Viewport Entry Card (comfortably fits 1280x720 with zero clipping) */}
        <div className="relative z-10 flex-1 min-h-0 flex items-center justify-center px-4 pb-4 overflow-y-auto luxury-scroll">
          <div className="w-full max-w-[492px] glass-emerald rounded-2xl border border-[#D4AF37]/45 shadow-[0_24px_70px_rgba(0,0,0,0.75),0_0_40px_rgba(212,175,55,0.12)] px-5 sm:px-7 py-5 space-y-3.5 my-auto">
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

            {/* Live Cursor-Tracking Mascot Appearance & Color Selector */}
            <div className="rounded-xl bg-[#061813]/90 border border-[#D4AF37]/35 p-3">
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-serif-hk font-bold text-[#FCEBB6]/90">
                  大亨外觀
                </label>
                <span className="text-[11px] font-serif-hk text-[#D4AF37]">
                  {getMascotLabel(mascotId)}
                </span>
              </div>

              <div className="flex items-center gap-3">
                {/* Live 88px Cursor-Tracking Preview */}
                <div
                  className="rounded-full p-1 shrink-0"
                  style={{
                    border: `2px solid ${accentColor}`,
                    boxShadow: `0 0 18px ${accentColor}45`,
                  }}
                >
                  <TycoonMascot
                    playerId="lobby_preview"
                    mascotId={mascotId}
                    accentColor={accentColor}
                    mood="idle"
                    isSelf
                    isActive
                    sizePx={88}
                  />
                </div>

                {/* 6 Presets + 6 Luxury Color Swatches */}
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="grid grid-cols-3 gap-1.5">
                    {MASCOT_PRESETS.map((preset) => {
                      const active = mascotId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          title={preset.label}
                          onClick={() => handleLocalMascotChange(preset.id)}
                          className={`flex items-center gap-1.5 px-1.5 py-1 rounded-lg border text-left transition-all cursor-pointer ${
                            active
                              ? 'bg-[#D4AF37]/22 border-[#D4AF37] text-[#FCEBB6]'
                              : 'bg-[#081F18]/80 border-white/10 hover:border-[#D4AF37]/55 text-[#F4EFE6]/75'
                          }`}
                        >
                          <TycoonMascot
                            playerId={`entry_${preset.id}`}
                            mascotId={preset.id}
                            accentColor={accentColor}
                            sizePx={22}
                            interactive={false}
                          />
                          <span className="text-[10px] font-serif-hk font-bold truncate">
                            {preset.label}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* 6 Luxury Accent Swatches + Compact Pawn Emblem Pills */}
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <div className="flex items-center gap-1.5">
                      {MASCOT_COLORS.map((swatch) => {
                        const active = accentColor === swatch.hex;
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            title={swatch.label}
                            onClick={() => handleLocalColorChange(swatch.hex)}
                            className="w-5 h-5 rounded-full flex items-center justify-center transition-transform hover:scale-110 cursor-pointer"
                            style={{
                              backgroundColor: swatch.hex,
                              boxShadow: active
                                ? '0 0 0 2px #061813, 0 0 0 3.5px #FCEBB6'
                                : 'inset 0 0 0 1px rgba(255,255,255,0.25)',
                            }}
                          >
                            {active && <Check className="w-3 h-3 text-[#061813] stroke-[3]" />}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-1">
                      {PAWN_PRESETS.map((p) => {
                        const active = emblem === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            title={`棋子：${p.label}`}
                            onClick={() => setEmblem(p.id)}
                            className={`w-6 h-6 rounded-md border flex items-center justify-center transition-all cursor-pointer ${
                              active
                                ? 'bg-[#D4AF37]/25 border-[#D4AF37]'
                                : 'bg-[#051410]/80 border-[#D4AF37]/25 hover:border-[#D4AF37]/65'
                            }`}
                          >
                            <ChessPawnSvg emblem={p.id} color={accentColor} className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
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
              onClick={() => onCreateRoom(name || '香港大亨', emblem, mascotId, accentColor)}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#E8C663] via-[#D4AF37] to-[#B38928] hover:brightness-110 active:scale-[0.99] disabled:opacity-45 text-[#14100A] font-serif-hk font-black text-base tracking-[0.2em] flex items-center justify-center gap-2 shadow-[0_12px_32px_rgba(212,175,55,0.3)] transition-all cursor-pointer"
            >
              <Plus className="w-5 h-5 stroke-[2.5]" />
              <span>開房</span>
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
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#051410]/90 border border-[#D4AF37]/35 text-sm font-sans-ui tabular-nums uppercase tracking-[0.25em] text-center text-[#FCEBB6] placeholder:tracking-normal placeholder:text-[#F4EFE6]/30 focus:outline-none focus:border-[#D4AF37]"
              />
              <button
                type="button"
                disabled={!connected || roomCode.trim().length < 4}
                onClick={() => onJoinRoom(roomCode, name || '香港玩家', emblem, mascotId, accentColor)}
                className="px-6 py-2.5 rounded-xl bg-[#11352A] hover:bg-[#184839] disabled:opacity-40 text-[#FCEBB6] border border-[#D4AF37]/60 font-serif-hk font-bold text-sm tracking-widest transition-all cursor-pointer"
              >
                加入房間
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ==================== PAGE 1 (UPPER CURTAIN): FULL-SCREEN LUXURY COVER ==================== */}
      <div
        ref={curtainRef}
        aria-hidden={page === 1 && !isDragging}
        onPointerDown={(e) => handleCurtainPointerDown(e, 0)}
        onPointerMove={handleCurtainPointerMove}
        onPointerUp={handleCurtainPointerEnd}
        onPointerCancel={handleCurtainPointerEnd}
        className={`absolute inset-0 z-30 salon-velvet-bg flex flex-col justify-between px-6 sm:px-12 py-5 sm:py-7 border-b border-[#D4AF37]/55 shadow-[0_26px_70px_rgba(0,0,0,0.88)] ${
          page === 1 && !isDragging ? 'pointer-events-none' : 'pointer-events-auto'
        }`}
        style={{
          touchAction: 'none',
          transform: page === 1 ? 'translate3d(0, -100%, 0)' : 'translate3d(0, 0, 0)',
          willChange: 'transform',
        }}
      >
        {/* Soft Luxury Spotlight */}
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 50% 44%, rgba(212,175,55,0.14) 0%, rgba(14,42,34,0) 60%)',
          }}
        />

        {/* Top-Left Salon Crest */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-[#D4AF37] shadow-[0_0_10px_#D4AF37]" />
            <span className="text-[11px] uppercase tracking-[0.34em] text-[#D4AF37]/90 font-semibold">
              VICTORIA HARBOUR PRIVATE SALON
            </span>
          </div>
          <div className="w-28" />
        </div>

        {/* Center Editorial Hero + Enlarged 3D Miniature Board & Dice */}
        <div className="relative z-10 my-auto flex flex-col items-center text-center">
          <div className="text-[11px] sm:text-xs uppercase tracking-[0.44em] text-[#D4AF37]/85 font-semibold">
            HONG KONG COLLECTOR&apos;S EDITION
          </div>
          <h1 className="font-serif-hk font-black text-5xl sm:text-6xl xl:text-7xl tracking-[0.24em] pl-[0.24em] text-gold-metallic mt-2 drop-shadow-[0_6px_28px_rgba(212,175,55,0.24)]">
            香港大亨
          </h1>
          <div className="w-44 h-[1px] bg-gradient-to-r from-transparent via-[#D4AF37] to-transparent mt-3" />

          <div className="w-full max-w-lg scale-95 sm:scale-100 xl:scale-105">
            <IsometricShowcase />
          </div>
        </div>

        {/* Bottom Pull-Up Cue Pill (clickable + draggable) */}
        <div className="relative z-10 flex flex-col items-center pb-1">
          <button
            type="button"
            aria-label="進入遊戲"
            onClick={() => {
              if (didDragRef.current) return;
              goToPage(1);
            }}
            className="group inline-flex flex-col items-center gap-1 px-6 py-2 rounded-full bg-[#071B15]/75 hover:bg-[#0D2E24]/90 border border-[#D4AF37]/40 hover:border-[#F5D77A]/80 transition-all cursor-pointer shadow-[0_8px_24px_rgba(0,0,0,0.45)]"
          >
            <ChevronsUp className="w-4 h-4 text-[#F5D77A] animate-bounce" />
            <span className="text-xs font-serif-hk font-bold tracking-[0.28em] pl-[0.28em] text-[#FCEBB6] group-hover:text-[#FFF6DC]">
              向上拉進入
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
