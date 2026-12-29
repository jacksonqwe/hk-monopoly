import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MascotId } from '@shared/types';

export type MascotMood = 'idle' | 'happy' | 'shocked' | 'jailed' | 'focused';

export type RemoteCursorMapRef = React.MutableRefObject<
  Map<string, { nx: number; ny: number; ts: number }>
>;

interface TycoonMascotProps {
  playerId: string;
  mascotId?: MascotId;
  accentColor: string;
  mood?: MascotMood;
  isSelf?: boolean;
  isBot?: boolean;
  isActive?: boolean;
  sizePx?: number;
  interactive?: boolean;
  remoteCursorsRef?: RemoteCursorMapRef;
  onEmitCursorLook?: (nx: number, ny: number) => void;
}

const MascotArtwork: React.FC<{
  mascotId: MascotId;
  bandColor: string;
  mood: MascotMood;
  pupilX: number;
  pupilY: number;
  headTilt: number;
  isBlinking: boolean;
}> = ({ mascotId, bandColor, mood, pupilX, pupilY, headTilt, isBlinking }) => {
  const browLift = mood === 'shocked' ? -3 : mood === 'happy' ? -1.5 : mood === 'jailed' ? 2 : 0;
  const faceFill =
    mood === 'jailed'
      ? '#CBD5E1'
      : mascotId === 'lucky_cat'
        ? '#FBF4E4'
        : '#F4E3C3';

  return (
    <svg viewBox="0 0 120 116" className="w-full h-full" fill="none">
      {/* === 1. SHOULDERS / OUTFIT LAYER === */}
      {mascotId === 'tycoon' && (
        <g>
          <path
            d="M24 114 C27 92, 42 86, 60 86 C78 86, 93 92, 96 114 Z"
            fill="#0A221B"
            stroke={bandColor}
            strokeWidth="2.2"
          />
          <path d="M50 94 L60 98 L50 102 Z M70 94 L60 98 L70 102 Z" fill={bandColor} />
          <circle cx="60" cy="98" r="2.6" fill="#FFF3C4" />
        </g>
      )}

      {mascotId === 'exec' && (
        <g>
          {/* Tailored Central blazer + white V-neck blouse + gold lapel pin */}
          <path
            d="M25 114 C28 92, 43 87, 60 87 C77 87, 92 92, 95 114 Z"
            fill="#0C241D"
            stroke={bandColor}
            strokeWidth="2.2"
          />
          <path d="M48 88 L60 106 L72 88 Z" fill="#F8F3E8" />
          <path d="M45 89 L55 104 L49 107 L40 93 Z" fill={bandColor} opacity="0.9" />
          <path d="M75 89 L65 104 L71 107 L80 93 Z" fill={bandColor} opacity="0.9" />
          <circle cx="75" cy="98" r="2.2" fill="#FFF3C4" />
        </g>
      )}

      {mascotId === 'trader' && (
        <g>
          {/* Crisp suit + collared shirt + sharp power tie */}
          <path
            d="M24 114 C27 91, 42 86, 60 86 C78 86, 93 91, 96 114 Z"
            fill="#0B1E19"
            stroke={bandColor}
            strokeWidth="2.2"
          />
          <path d="M50 87 L60 99 L70 87 Z" fill="#F8F3E8" />
          <path d="M57 93 L63 93 L65 114 L55 114 Z" fill={bandColor} />
          <polygon points="57,91 63,91 61.5,95 58.5,95" fill="#FFF3C4" />
        </g>
      )}

      {mascotId === 'landlady' && (
        <g>
          {/* Classic HK cheongsam high collar + accent piping + frog clasp */}
          <path
            d="M25 114 C28 92, 43 87, 60 87 C77 87, 92 92, 95 114 Z"
            fill="#142C24"
            stroke={bandColor}
            strokeWidth="2.2"
          />
          <rect x="51" y="84" width="18" height="8" rx="3" fill="#0B1F19" stroke={bandColor} strokeWidth="1.8" />
          <path d="M60 92 Q71 95 76 114" stroke={bandColor} strokeWidth="2" strokeLinecap="round" />
          <circle cx="66" cy="96" r="2" fill="#FFF3C4" />
          <circle cx="70" cy="103" r="1.8" fill="#FFF3C4" />
        </g>
      )}

      {mascotId === 'heir' && (
        <g>
          {/* Velvet jacket + silk ascot cravat */}
          <path
            d="M24 114 C28 92, 42 86, 60 86 C78 86, 92 92, 96 114 Z"
            fill="#102520"
            stroke={bandColor}
            strokeWidth="2.2"
          />
          <path
            d="M49 88 C52 96, 68 96, 71 88 L67 109 C63 113, 57 113, 53 109 Z"
            fill={bandColor}
          />
          <circle cx="60" cy="97" r="2.8" fill="#FFF3C4" stroke="#0A221B" strokeWidth="1" />
        </g>
      )}

      {mascotId === 'lucky_cat' && (
        <g>
          {/* Lucky Cat body + crimson/accent collar + gleaming golden bell */}
          <path
            d="M26 114 C30 93, 44 87, 60 87 C76 87, 90 93, 94 114 Z"
            fill={mood === 'jailed' ? '#94A3B8' : '#FBF4E4'}
            stroke={bandColor}
            strokeWidth="2.2"
          />
          <path d="M39 90 Q60 98 81 90" stroke={bandColor} strokeWidth="5" strokeLinecap="round" />
          <circle cx="60" cy="99" r="6.5" fill="#E5B84B" stroke="#784E10" strokeWidth="1.6" />
          <line x1="55.5" y1="100.5" x2="64.5" y2="100.5" stroke="#784E10" strokeWidth="1.4" />
          <circle cx="60" cy="101.5" r="1.5" fill="#784E10" />
        </g>
      )}

      {/* === 2. TILTING HEAD GROUP (SHARED RIG) === */}
      <g
        style={{
          transform: `rotate(${headTilt}deg)`,
          transformOrigin: '60px 66px',
        }}
      >
        {/* Back hair layers (behind face) */}
        {mascotId === 'exec' && (
          <path
            d="M32 62 C31 40, 44 32, 60 32 C76 32, 89 40, 88 62 L89 79 C89 83, 84 85, 80 83 L78 68 L42 68 L40 83 C36 85, 31 83, 31 79 Z"
            fill="#14181A"
            stroke={bandColor}
            strokeWidth="1.8"
          />
        )}

        {mascotId === 'landlady' && (
          <g>
            {/* Classic HK updo bun + jade hairpin */}
            <line x1="34" y1="24" x2="86" y2="33" stroke="#10B981" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="87" cy="33.2" r="3.4" fill="#34D399" stroke="#FCEBB6" strokeWidth="1.2" />
            <circle cx="60" cy="28" r="13.5" fill="#181A1D" stroke={bandColor} strokeWidth="2" />
            <path d="M51 25 Q60 20 69 25" stroke={bandColor} strokeWidth="1.4" strokeLinecap="round" opacity="0.7" />
          </g>
        )}

        {mascotId === 'lucky_cat' && (
          <g>
            {/* Stylized pointed lucky cat ears */}
            <path
              d="M36 53 L30 22 L53 39 Z"
              fill="#0E1F1A"
              stroke={bandColor}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M37 47 L34 29 L48 40 Z" fill={bandColor} opacity="0.85" />
            <path
              d="M84 53 L90 22 L67 39 Z"
              fill="#0E1F1A"
              stroke={bandColor}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            <path d="M83 47 L86 29 L72 40 Z" fill={bandColor} opacity="0.85" />
          </g>
        )}

        {/* Base Face */}
        <ellipse
          cx="60"
          cy="65"
          rx={mascotId === 'lucky_cat' ? 26 : 24}
          ry={mascotId === 'lucky_cat' ? 22.5 : 22}
          fill={faceFill}
          stroke={bandColor}
          strokeWidth="2.2"
        />

        {/* Earrings / Earpiece Accessories */}
        {mascotId === 'exec' && (
          <g>
            <circle cx="35.5" cy="70" r="3.1" fill="#FFFDF7" stroke={bandColor} strokeWidth="1.3" />
            <circle cx="84.5" cy="70" r="3.1" fill="#FFFDF7" stroke={bandColor} strokeWidth="1.3" />
          </g>
        )}
        {mascotId === 'landlady' && (
          <g>
            <circle cx="35.5" cy="71" r="3.3" fill="#10B981" stroke="#FCEBB6" strokeWidth="1.2" />
            <circle cx="84.5" cy="71" r="3.3" fill="#10B981" stroke="#FCEBB6" strokeWidth="1.2" />
          </g>
        )}
        {mascotId === 'trader' && (
          <g>
            {/* Discreet Bluetooth earpiece */}
            <rect x="82.5" y="61" width="4.5" height="9" rx="2" fill="#0F172A" stroke={bandColor} strokeWidth="1.2" />
            <circle cx="84.8" cy="64" r="1.1" fill="#38BDF8" />
          </g>
        )}

        {/* === 3. HAT / HAIR / FOREHEAD LAYER === */}
        {mascotId === 'tycoon' && (
          <g
            style={{
              transform: mood === 'jailed' ? 'translateY(3px) rotate(-6deg)' : undefined,
              transformOrigin: '60px 42px',
            }}
          >
            <ellipse cx="60" cy="43" rx="31" ry="5.5" fill="#0B1F19" stroke={bandColor} strokeWidth="2" />
            <path
              d="M38 42 L41 14 C41 11, 79 11, 79 14 L82 42 Z"
              fill="#0D261F"
              stroke={bandColor}
              strokeWidth="2"
            />
            <path d="M40 34 L80 34 L81 40.5 L39 40.5 Z" fill={bandColor} />
          </g>
        )}

        {mascotId === 'exec' && (
          <g>
            {/* Sleek side-parted bob fringe */}
            <path
              d="M35 55 C36 37, 50 32, 62 32 C74 32, 85 39, 85 55 C76 47, 67 44, 54 46 C46 47, 40 50, 35 55 Z"
              fill="#14181A"
              stroke={bandColor}
              strokeWidth="1.5"
            />
            <path d="M46 38 Q60 35 73 41" stroke="#FCEBB6" strokeWidth="1.2" opacity="0.45" strokeLinecap="round" />
          </g>
        )}

        {mascotId === 'trader' && (
          <g>
            {/* Slick swept-back finance bro hair */}
            <path
              d="M36 53 C36 38, 46 30, 62 30 C77 30, 85 38, 84 53 C79 44, 70 41, 60 42 C48 43, 41 46, 36 53 Z"
              fill="#15191C"
              stroke={bandColor}
              strokeWidth="1.5"
            />
            <path d="M45 37 Q62 32 76 38" stroke={bandColor} strokeWidth="1.4" opacity="0.7" strokeLinecap="round" />
          </g>
        )}

        {mascotId === 'landlady' && (
          <g>
            {/* Swept vintage hairline framing forehead */}
            <path
              d="M36 54 C37 40, 48 35, 60 35 C72 35, 83 40, 84 54 C76 46, 68 44, 60 44 C52 44, 44 46, 36 54 Z"
              fill="#181A1D"
              stroke={bandColor}
              strokeWidth="1.4"
            />
          </g>
        )}

        {mascotId === 'heir' && (
          <g
            style={{
              transform: mood === 'jailed' ? 'translateY(3px) rotate(-6deg)' : undefined,
              transformOrigin: '60px 40px',
            }}
          >
            {/* Stylish fringe + tilted velvet beret */}
            <path d="M38 51 Q48 43 60 47 Q72 43 82 51" fill="#1F2428" />
            <path
              d="M31 44 C30 28, 49 20, 68 23 C83 25, 91 34, 86 44 C75 40, 44 40, 31 44 Z"
              fill="#102922"
              stroke={bandColor}
              strokeWidth="2"
            />
            <path d="M58 21 L61 15" stroke={bandColor} strokeWidth="2.4" strokeLinecap="round" />
            <path d="M34 42 Q60 37 85 42" stroke={bandColor} strokeWidth="3" strokeLinecap="round" />
          </g>
        )}

        {mascotId === 'lucky_cat' && (
          <g>
            {/* Tiny golden forehead coin emblem */}
            <circle cx="60" cy="48.5" r="5" fill="#E5B84B" stroke="#784E10" strokeWidth="1.3" />
            <rect x="58.4" y="46.9" width="3.2" height="3.2" fill="#784E10" />
          </g>
        )}

        {/* === 4. EYEBROWS (SHARED RIG) === */}
        {mascotId !== 'lucky_cat' && (
          <>
            <path
              d={`M43 ${55 + browLift} Q49 ${52 + browLift} 55 ${55 + browLift}`}
              stroke="#1E1B18"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <path
              d={`M65 ${55 + browLift} Q71 ${52 + browLift} 77 ${55 + browLift}`}
              stroke="#1E1B18"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </>
        )}

        {/* === 5. EXPRESSIVE CURSOR-TRACKING EYES & BLINK (SHARED RIG) === */}
        {mood === 'happy' ? (
          <>
            <path d="M44 64 Q50 58 56 64" stroke="#1E1B18" strokeWidth="2.6" strokeLinecap="round" />
            <path d="M64 64 Q70 58 76 64" stroke="#1E1B18" strokeWidth="2.6" strokeLinecap="round" />
          </>
        ) : isBlinking ? (
          <>
            <path d="M44 64 L56 64" stroke="#1E1B18" strokeWidth="2.4" strokeLinecap="round" />
            <path d="M64 64 L76 64" stroke="#1E1B18" strokeWidth="2.4" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle
              cx="50"
              cy="64"
              r={mood === 'shocked' ? 6.5 : 5.5}
              fill="#FFFFFF"
              stroke="#1E1B18"
              strokeWidth="1.5"
            />
            <circle
              cx="70"
              cy="64"
              r={mood === 'shocked' ? 6.5 : 5.5}
              fill="#FFFFFF"
              stroke="#1E1B18"
              strokeWidth="1.5"
            />
            <circle
              cx={50 + pupilX}
              cy={64 + pupilY}
              r={mood === 'shocked' ? 2.2 : 2.8}
              fill="#0B1F19"
            />
            <circle
              cx={70 + pupilX}
              cy={64 + pupilY}
              r={mood === 'shocked' ? 2.2 : 2.8}
              fill="#0B1F19"
            />
            {/* Tiny glint */}
            <circle cx={48.8 + pupilX * 0.7} cy={62.6 + pupilY * 0.7} r="1" fill="#FFFFFF" />
            <circle cx={68.8 + pupilX * 0.7} cy={62.6 + pupilY * 0.7} r="1" fill="#FFFFFF" />
          </>
        )}

        {/* === 6. GLASSES / MONOCLE FRAMES === */}
        {mascotId === 'tycoon' && mood !== 'happy' && (
          <circle cx="70" cy="64" r="7.8" stroke={bandColor} strokeWidth="1.6" />
        )}

        {mascotId === 'exec' && (
          <g stroke={bandColor} strokeWidth="1.6" fill="none">
            {/* Cat-eye gold glasses */}
            <path d="M40 60 L57 62 L55 69 Q48 72 42 68 Z" />
            <path d="M80 60 L63 62 L65 69 Q72 72 78 68 Z" />
            <line x1="57" y1="63" x2="63" y2="63" />
          </g>
        )}

        {mascotId === 'trader' && (
          <g stroke={bandColor} strokeWidth="1.7" fill="none" strokeLinecap="round">
            {/* Sharp half-rim glasses */}
            <path d="M42 59 L57 59 L57 64" />
            <path d="M78 59 L63 59 L63 64" />
            <line x1="57" y1="61" x2="63" y2="61" />
          </g>
        )}

        {(mascotId === 'landlady' || mascotId === 'heir') && (
          <g stroke={bandColor} strokeWidth="1.6" fill="none">
            {/* Round gold frames */}
            <circle cx="50" cy="64" r="7.4" />
            <circle cx="70" cy="64" r="7.4" />
            <line x1="57.4" y1="64" x2="62.6" y2="64" />
          </g>
        )}

        {/* === 7. MOUTH / MUSTACHE / WHISKERS === */}
        {mascotId === 'tycoon' && (
          <path
            d="M49 75 Q55 72 60 75 Q65 72 71 75"
            stroke="#1E1B18"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        )}

        {(mascotId === 'exec' || mascotId === 'landlady') && mood !== 'shocked' && (
          <path
            d={mood === 'happy' ? 'M53 75 Q60 80 67 75' : 'M54 76 Q60 78.5 66 76'}
            stroke="#B91C1C"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        )}

        {(mascotId === 'trader' || mascotId === 'heir') && mood !== 'shocked' && (
          <path
            d={mood === 'happy' ? 'M53 75 Q60 80 67 75' : 'M54 76 Q60 77.5 66 75.5'}
            stroke="#1E1B18"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}

        {mascotId === 'lucky_cat' && (
          <g>
            {/* Cute cat nose, ":3" mouth & whiskers */}
            <polygon points="57.5,71 62.5,71 60,74" fill={bandColor} />
            {mood !== 'shocked' && (
              <path
                d="M54 76 Q57 79 60 75.5 Q63 79 66 76"
                stroke="#1E1B18"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            )}
            <line x1="34" y1="69" x2="43" y2="71" stroke="#1E1B18" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="34" y1="75" x2="43" y2="75" stroke="#1E1B18" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="86" y1="69" x2="77" y2="71" stroke="#1E1B18" strokeWidth="1.4" strokeLinecap="round" />
            <line x1="86" y1="75" x2="77" y2="75" stroke="#1E1B18" strokeWidth="1.4" strokeLinecap="round" />
          </g>
        )}

        {mood === 'shocked' && (
          <ellipse cx="60" cy="79" rx="3.4" ry="3.9" fill="#7F1D1D" stroke="#1E1B18" strokeWidth="1.2" />
        )}

        {/* === 8. SHARED MOOD ACCENTS === */}
        {mood === 'shocked' && (
          <path d="M85 49 Q89 55 85 58 Q81 55 85 49 Z" fill="#38BDF8" />
        )}
        {mood === 'happy' && (
          <>
            <path d="M22 40 L25 46 L31 49 L25 52 L22 58 L19 52 L13 49 L19 46 Z" fill="#FDE047" />
            <path d="M97 36 L99 40 L103 42 L99 44 L97 48 L95 44 L91 42 L95 40 Z" fill="#F5D77A" />
          </>
        )}
      </g>
    </svg>
  );
};

export const TycoonMascot: React.FC<TycoonMascotProps> = ({
  playerId,
  mascotId = 'tycoon',
  accentColor,
  mood = 'idle',
  isSelf = false,
  isBot = false,
  isActive = false,
  sizePx = 56,
  interactive = true,
  remoteCursorsRef,
  onEmitCursorLook,
}) => {
  const prefersReduced = useReducedMotion();
  const [gaze, setGaze] = useState<{ nx: number; ny: number }>({ nx: 0, ny: 0 });
  const [isBlinking, setIsBlinking] = useState(false);
  const localRef = useRef<{ nx: number; ny: number }>({ nx: 0, ny: 0 });
  const lastEmitRef = useRef<number>(0);

  // Viewer's own mascot tracks local mouse & emits throttled cursor_look (~10 Hz) continuously
  useEffect(() => {
    if (!interactive || !isSelf) return;
    const onMove = (e: MouseEvent) => {
      const nx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth) * 2 - 1));
      const ny = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight) * 2 - 1));
      localRef.current = { nx, ny };

      if (onEmitCursorLook) {
        const now = Date.now();
        if (now - lastEmitRef.current >= 100) {
          lastEmitRef.current = now;
          onEmitCursorLook(nx, ny);
        }
      }
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => window.removeEventListener('mousemove', onMove);
  }, [interactive, isSelf, onEmitCursorLook]);

  // Subtle periodic natural blink (staggered per playerId)
  useEffect(() => {
    if (!interactive || prefersReduced) return;
    let blinkTimeout: ReturnType<typeof setTimeout> | null = null;
    let closeTimeout: ReturnType<typeof setTimeout> | null = null;
    const seedOffset = (playerId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 7) * 420;

    const scheduleNext = (initial = false) => {
      const delay = (initial ? 1800 + seedOffset : 3200 + Math.random() * 2800);
      blinkTimeout = setTimeout(() => {
        setIsBlinking(true);
        closeTimeout = setTimeout(() => {
          setIsBlinking(false);
          scheduleNext(false);
        }, 130);
      }, delay);
    };

    scheduleNext(true);
    return () => {
      if (blinkTimeout) clearTimeout(blinkTimeout);
      if (closeTimeout) clearTimeout(closeTimeout);
    };
  }, [interactive, prefersReduced, playerId]);

  // Smooth RAF gaze loop:
  // - Self: tracks local mouse
  // - Other human: tracks their own relayed cursor (eases to neutral after 3s stale)
  // - AI bot: subtle autonomous gaze (glances toward board/dice during turn, slow scan when idle)
  useEffect(() => {
    if (!interactive || prefersReduced) return;
    let rafId = 0;
    const seed = playerId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0) * 0.37;

    const tick = () => {
      const now = Date.now();
      let target = { nx: 0, ny: 0 };

      if (isSelf) {
        target = localRef.current;
      } else if (isBot) {
        const t = now * 0.001 + seed;
        target = isActive
          ? { nx: 0.45 + Math.sin(t * 1.9) * 0.35, ny: 0.1 + Math.cos(t * 1.4) * 0.25 }
          : { nx: Math.sin(t * 0.65) * 0.45, ny: Math.cos(t * 0.45) * 0.2 };
      } else {
        const remote = remoteCursorsRef?.current.get(playerId);
        if (remote && now - remote.ts < 3000) {
          target = { nx: remote.nx, ny: remote.ny };
        }
      }

      setGaze((prev) => {
        const dx = target.nx - prev.nx;
        const dy = target.ny - prev.ny;
        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return prev;
        return { nx: prev.nx + dx * 0.18, ny: prev.ny + dy * 0.18 };
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [interactive, prefersReduced, isSelf, isBot, isActive, playerId, remoteCursorsRef]);

  const pupilX = !interactive || prefersReduced ? 0 : gaze.nx * 4.2;
  const pupilY = !interactive || prefersReduced ? 0 : gaze.ny * 3.2;
  const headTilt = !interactive || prefersReduced ? 0 : gaze.nx * 6;
  const bandColor = mood === 'jailed' ? '#64748B' : accentColor;

  if (!interactive) {
    return (
      <div
        className="pointer-events-none relative flex items-center justify-center rounded-full overflow-hidden bg-[#061813] shrink-0"
        style={{
          width: sizePx,
          height: sizePx,
          boxShadow: `inset 0 0 10px ${bandColor}45`,
        }}
      >
        <MascotArtwork
          mascotId={mascotId}
          bandColor={bandColor}
          mood={mood}
          pupilX={0}
          pupilY={0}
          headTilt={0}
          isBlinking={false}
        />
      </div>
    );
  }

  return (
    <motion.div
      animate={
        prefersReduced
          ? undefined
          : mood === 'shocked'
            ? { x: [0, -2.5, 2.5, -1.5, 1.5, 0] }
            : { y: [0, -1.8, 0] }
      }
      transition={
        mood === 'shocked'
          ? { duration: 0.42 }
          : { duration: 3.0, repeat: Infinity, ease: 'easeInOut' }
      }
      className="pointer-events-none relative flex items-center justify-center rounded-full overflow-hidden bg-[#061813] shrink-0"
      style={{
        width: sizePx,
        height: sizePx,
        boxShadow: isActive
          ? `inset 0 0 14px ${bandColor}66, 0 0 12px ${bandColor}40`
          : `inset 0 0 12px ${bandColor}45`,
      }}
    >
      <MascotArtwork
        mascotId={mascotId}
        bandColor={bandColor}
        mood={mood}
        pupilX={pupilX}
        pupilY={pupilY}
        headTilt={headTilt}
        isBlinking={isBlinking}
      />
    </motion.div>
  );
};
