import React, { useEffect, useState } from 'react';

interface Dice3DProps {
  values: number[] | null;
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

// Rotations that bring face N to the front
const FACE_ROTATIONS: Record<number, [number, number]> = {
  1: [0, 0],
  2: [0, -90],
  3: [-90, 0],
  4: [90, 0],
  5: [0, 90],
  6: [0, 180],
};

const SingleDie: React.FC<{ value: number; spinCount: number; seedOffset: number }> = ({
  value,
  spinCount,
  seedOffset,
}) => {
  const [rotX, rotY] = FACE_ROTATIONS[value] ?? [0, 0];
  const finalX = rotX + spinCount * 360 + (spinCount > 0 ? seedOffset * 360 : 0);
  const finalY = rotY + spinCount * 360;

  return (
    <div className="dice-scene">
      <div
        className="dice-cube"
        style={{
          transform: `rotateX(${finalX}deg) rotateY(${finalY}deg)`,
        }}
      >
        {[1, 2, 3, 4, 5, 6].map((face) => {
          const pips = PIP_LAYOUTS[face];
          return (
            <div key={face} className={`dice-face dice-face-${face}`}>
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="flex items-center justify-center">
                  {pips.includes(idx) && (
                    <span className={`dice-pip ${face === 1 || face === 4 ? 'dice-pip-red' : ''}`} />
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const Dice3D: React.FC<Dice3DProps> = ({ values, rollKey }) => {
  const [spinCount, setSpinCount] = useState(0);
  const diceList = values && values.length > 0 ? values : [1, 6];

  useEffect(() => {
    if (rollKey) {
      setSpinCount((c) => c + 1);
    }
  }, [rollKey]);

  return (
    <div className="flex items-center justify-center gap-4 py-1" aria-label={`骰子點數 ${diceList.join(' ')}`}>
      {diceList.map((val, i) => (
        <SingleDie key={i} value={val} spinCount={spinCount} seedOffset={i + 1} />
      ))}
    </div>
  );
};
