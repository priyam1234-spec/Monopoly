import { useEffect, useRef, useState } from 'react';

const SIZE = 52;
const HALF = SIZE / 2;
const SPIN_MS = 550;

const pipLayout: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

type Face = { value: number; transform: string };

const FACES: Face[] = [
  { value: 2, transform: `translateZ(${HALF}px)` },
  { value: 5, transform: `rotateY(180deg) translateZ(${HALF}px)` },
  { value: 3, transform: `rotateY(90deg) translateZ(${HALF}px)` },
  { value: 4, transform: `rotateY(-90deg) translateZ(${HALF}px)` },
  { value: 1, transform: `rotateX(-90deg) translateZ(${HALF}px)` },
  { value: 6, transform: `rotateX(90deg) translateZ(${HALF}px)` },
];

const SETTLED: Record<number, string> = {
  1: 'rotateX(90deg)',
  2: 'rotateX(0deg)',
  3: 'rotateY(-90deg)',
  4: 'rotateY(90deg)',
  5: 'rotateY(180deg)',
  6: 'rotateX(-90deg)',
};

function DieFace({ value, transform }: Face) {
  return (
    <div className="dice-face" style={{ width: SIZE, height: SIZE, transform }} aria-hidden="true">
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={pipLayout[value]?.includes(i) ? 'dice-pip' : ''} />
      ))}
    </div>
  );
}

function Die({ value, spinning }: { value: number; spinning: boolean }) {
  const settled = SETTLED[value] ?? SETTLED[1];
  return (
    <div className="dice-scene">
      <div className="dice-tilt">
        <div key={spinning ? 'roll' : `settle-${value}`} className={`dice-pop ${spinning ? '' : 'dice-settle-pop'}`}>
          <div
            className={`dice-cube ${spinning ? 'dice-rolling' : ''}`}
            style={{ width: SIZE, height: SIZE, transform: settled }}
          >
            {FACES.map((face) => (
              <DieFace key={face.value} value={face.value} transform={face.transform} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Dice({ dice, rolling }: { dice: [number, number] | null; rolling?: boolean }) {
  const shown: [number, number] = dice ?? [1, 1];
  const key = dice ? `${dice[0]}-${dice[1]}` : '';
  const [spinning, setSpinning] = useState(false);
  const lastKey = useRef('');

  useEffect(() => {
    if (!key || lastKey.current === key) return;
    lastKey.current = key;
    setSpinning(true);
    const id = window.setTimeout(() => setSpinning(false), SPIN_MS);
    return () => window.clearTimeout(id);
  }, [key]);

  const active = Boolean(rolling) || spinning;

  return (
    <div className="flex items-center justify-center gap-6" aria-label={`Dice ${shown[0]} and ${shown[1]}`}>
      <Die value={shown[0]} spinning={active} />
      <Die value={shown[1]} spinning={active} />
    </div>
  );
}
