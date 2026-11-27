import { useEffect, useRef, useState } from 'react';
import { formatMoney } from '../data/boardData.ts';

/** Cash value that flashes on change and floats a +/- delta bubble. */
export function AnimatedCash({ value, className = '' }: { value: number; className?: string }) {
  const prev = useRef(value);
  const [delta, setDelta] = useState(0);

  useEffect(() => {
    const diff = value - prev.current;
    prev.current = value;
    if (diff === 0) return;
    setDelta(diff);
    const timer = window.setTimeout(() => setDelta(0), 1500);
    return () => window.clearTimeout(timer);
  }, [value]);

  return (
    <span className="relative inline-block">
      <span key={value} className={`animate-cash-flash inline-block ${className}`}>
        {formatMoney(value)}
      </span>
      {delta !== 0 && (
        <span
          key={`${value}-${delta}`}
          className={`animate-pop pointer-events-none absolute -right-1 -top-4 whitespace-nowrap text-[10px] font-extrabold ${
            delta > 0 ? 'text-emerald-300' : 'text-red-300'
          }`}
        >
          {delta > 0 ? '+' : '−'}
          {formatMoney(Math.abs(delta))}
        </span>
      )}
    </span>
  );
}
