import { useEffect, useRef } from 'react';
import type { FeedEntry } from './eventText.ts';

export const TONE: Record<FeedEntry['tone'], string> = {
  neutral: 'text-white/70',
  good: 'text-emerald-300',
  bad: 'text-red-300',
  jail: 'text-amber-300',
};

export function ActivityFeed({ feed }: { feed: FeedEntry[] }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight, behavior: 'smooth' });
  }, [feed.length]);

  return (
    <div className="panel flex min-h-0 flex-col p-2">
      <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-white/40">Activity</div>
      <div ref={ref} className="min-h-[80px] flex-1 space-y-0.5 overflow-y-auto text-[11px] leading-snug">
        {feed.length === 0 && <div className="text-white/30">Roll the dice to begin…</div>}
        {feed.map((entry) => (
          <div key={entry.id} className={`animate-feed-in ${TONE[entry.tone]}`}>
            {entry.text}
          </div>
        ))}
      </div>
    </div>
  );
}
