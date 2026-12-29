import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';

interface Dice3DProps {
  value: number | null;
  rollKey: string | number;
  rolling: boolean;
}

const PIP_LAYOUTS: Record<number, number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

// Rotations that bring face N cleanly to the front
const FACE_ROTATIONS: Record<number, [number, number]> = {
  1: [0, 0],
  2: [0, -90],
  3: [-90, 0],
  4: [90, 0],
  5: [0, 90],
  6: [0, 180],
};

const SingleDie: React.FC<{
  value: number;
  spinCount: number;
  seedOffset: number;
  rolling: boolean;
}> = ({ value, spinCount, seedOffset, rolling }) => {
  const [rotX, rotY] = FACE_ROTATIONS[value] ?? [0, 0];
  const finalX = rotX + spinCount * (360 * (1 + (seedOffset % 2)));
  const finalY = rotY + spinCount * (360 * (1 + ((seedOffset + 1) % 2)));
  const finalZ = spinCount * 360 * (seedOffset % 2 === 0 ? 1 : -1);

  return (
    <div className="relative flex flex-col items-center">
      <motion.div
        animate={
          rolling
            ? { y: [0, -18, -4, -10, 0], scale: [1, 1.12, 1.02, 1.05, 1] }
            : { y: 0, scale: 1 }
        }
        transition={{ duration: 0.88, ease: 'easeOut' }}
        className="dice-scene"
      >
        <div
          className="dice-cube"
          style={{
            transform: `rotateX(${finalX}deg) rotateY(${finalY}deg) rotateZ(${finalZ}deg)`,
          }}
        >
          {[1, 2, 3, 4, 5, 6].map((face) => {
            const pips = PIP_LAYOUTS[face];
            return (
              <div key={face} className={`dice-face dice-face-${face}`}>
                {Array.from({ length: 9 }).map((_, idx) => (
                  <div key={idx} className="flex items-center justify-center">
                    {pips.includes(idx) && (
                      <span
                        className={`dice-pip ${face === 1 || face === 4 ? 'dice-pip-red' : ''}`}
                      />
                    )}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </motion.div>

      {/* Grounded contact shadow beneath the 3D cube */}
      <motion.div
        animate={rolling ? { scale: [1, 0.65, 0.9, 0.8, 1], opacity: [0.42, 0.18, 0.35, 0.28, 0.42] } : { scale: 1, opacity: 0.42 }}
        transition={{ duration: 0.88 }}
        className="mt-2.5 w-10 h-2 rounded-full bg-[#1E1B18] blur-[3px]"
      />
    </div>
  );
};

export const Dice3D: React.FC<Dice3DProps> = ({ value, rollKey, rolling }) => {
  const [spinCount, setSpinCount] = useState(0);
  const faceValue = value && value >= 1 && value <= 6 ? value : 6;

  useEffect(() => {
    if (rollKey) {
      setSpinCount((c) => c + 1);
    }
  }, [rollKey]);

  return (
    <div
      className="flex items-center justify-center py-0.5 px-1"
      aria-label={`骰子點數 ${faceValue}`}
    >
      <SingleDie value={faceValue} spinCount={spinCount} seedOffset={1} rolling={rolling} />
    </div>
  );
};
