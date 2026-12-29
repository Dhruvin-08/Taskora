interface LogoProps {
  compact?: boolean;
  light?: boolean;
}

export function Logo({ compact = false, light = false }: LogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none">
      <svg
        width="26"
        height="26"
        viewBox="0 0 26 26"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <circle
          cx="13"
          cy="13"
          r="11.5"
          strokeWidth="1.6"
          className={
            light
              ? 'stroke-white fill-white/10'
              : 'stroke-[#141413] fill-[#141413] dark:stroke-[#F2F1EC] dark:fill-[#F2F1EC] transition-colors'
          }
        />
        <path
          d="M8.5 13.3L11.5 16.3L17.8 9.8"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={
            light
              ? 'stroke-white'
              : 'stroke-[#F5F4F0] dark:stroke-[#080808] transition-colors'
          }
        />
      </svg>
      {!compact && (
        <span
          className={`font-display text-[17px] font-bold tracking-[-0.03em] transition-colors ${
            light ? 'text-white' : 'text-[#141413] dark:text-[#F2F1EC]'
          }`}
        >
          TaskFlow
        </span>
      )}
    </span>
  );
}
