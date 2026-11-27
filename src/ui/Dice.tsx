import { useEffect, useState } from 'react';

const pipLayout: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function randomFace(): number {
  return 1 + Math.floor(Math.random() * 6);
}

function Die({ value, rolling }: { value: number; rolling: boolean }) {
  return (
    <div
      key={`${value}-${rolling ? 'roll' : 'settle'}`}
      className={`grid h-10 w-10 grid-cols-3 grid-rows-3 gap-[2px] rounded-lg bg-white p-1 shadow ${
        rolling ? 'animate-dice-rolling' : 'animate-dice-settle'
      }`}
    >
      {Array.from({ length: 9 }, (_, i) => (
        <span key={i} className={`rounded-full transition-colors ${pipLayout[value]?.includes(i) ? 'bg-feltdark' : ''}`} />
      ))}
    </div>
  );
}

export function Dice({ dice, rolling }: { dice: [number, number] | null; rolling?: boolean }) {
  const [rollFaces, setRollFaces] = useState<[number, number]>([randomFace(), randomFace()]);

  useEffect(() => {
    if (!rolling) return;
    const id = window.setInterval(() => setRollFaces([randomFace(), randomFace()]), 90);
    return () => window.clearInterval(id);
  }, [rolling]);

  const shown: [number, number] = rolling ? rollFaces : dice ?? [1, 1];

  return (
    <div className="flex items-center justify-center gap-2">
      <Die value={shown[0]} rolling={Boolean(rolling)} />
      <Die value={shown[1]} rolling={Boolean(rolling)} />
    </div>
  );
}
