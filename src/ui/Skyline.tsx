export function Skyline({ strong = false }: { strong?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-0 -z-10 h-[40vh] overflow-hidden"
      style={{
        background: `linear-gradient(to top, rgba(242,193,78,${strong ? 0.3 : 0.16}), transparent 70%)`,
      }}
    >
      <svg
        viewBox="0 0 1200 160"
        className="absolute bottom-0 left-1/2 h-auto w-full min-w-[800px] max-w-[1500px] -translate-x-1/2"
        style={{ fill: 'var(--skyline)', opacity: strong ? 0.95 : 0.8 }}
      >
        <rect x="0" y="150" width="1200" height="10" />
        {/* India Gate */}
        <path fillRule="evenodd" d="M100 150 V70 H190 V150 Z M130 150 V105 a15 15 0 0 1 30 0 V150 Z" />
        <rect x="95" y="60" width="100" height="10" />
        {/* Charminar */}
        <path fillRule="evenodd" d="M310 150 V80 H410 V150 Z M342 150 V105 a18 18 0 0 1 36 0 V150 Z" />
        <rect x="298" y="40" width="12" height="110" />
        <rect x="410" y="40" width="12" height="110" />
        <circle cx="304" cy="36" r="8" />
        <circle cx="416" cy="36" r="8" />
        <path d="M335 80 a25 25 0 0 1 50 0 Z" />
        {/* Gateway of India */}
        <path fillRule="evenodd" d="M520 150 V85 H640 V150 Z M560 150 V100 a20 20 0 0 1 40 0 V150 Z" />
        <path d="M550 85 a30 30 0 0 1 60 0 Z" />
        <rect x="520" y="62" width="12" height="23" />
        <rect x="628" y="62" width="12" height="23" />
        <circle cx="526" cy="60" r="7" />
        <circle cx="634" cy="60" r="7" />
        {/* Howrah Bridge */}
        <rect x="740" y="138" width="260" height="6" />
        <path d="M785 144 L795 60 H805 L815 144 Z" />
        <path d="M925 144 L935 60 H945 L955 144 Z" />
        <path d="M740 138 Q800 60 870 70 Q940 60 1000 138" fill="none" stroke="var(--skyline)" strokeWidth="4" />
        {/* filler buildings */}
        <rect x="20" y="110" width="40" height="40" />
        <rect x="230" y="100" width="35" height="50" />
        <rect x="460" y="115" width="35" height="35" />
        <rect x="680" y="105" width="40" height="45" />
        <rect x="1040" y="95" width="45" height="55" />
        <rect x="1110" y="115" width="50" height="35" />
      </svg>
    </div>
  );
}