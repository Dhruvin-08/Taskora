interface LogoProps {
  compact?: boolean;
  light?: boolean;
}

export function Logo({ compact = false, light = false }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width="28"
        height="28"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="28"
          height="28"
          rx="8"
          fill={light ? '#FFFFFF' : '#171715'}
        />
        <path
          d="M8.5 14.5L12.1 18.1L19.5 10.2"
          stroke={light ? '#171715' : '#FFFFFF'}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!compact && (
        <span
          className={`font-display text-[19px] font-bold tracking-[-0.02em] ${
            light ? 'text-white' : 'text-[#171715]'
          }`}
        >
          TaskFlow
        </span>
      )}
    </span>
  );
}
