import type { WeatherCondition } from '@/core/types';

interface WeatherIconProps {
  readonly condition: WeatherCondition;
  readonly className?: string;
}

export function WeatherConditionIcon({ condition, className = 'h-7 w-7' }: WeatherIconProps) {
  switch (condition) {
    case 'clear-day':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="7.5" fill="#FBBF24" />
          <circle cx="18" cy="18" r="10.5" fill="#FDE68A" fillOpacity="0.28" />
          <g stroke="#F59E0B" strokeWidth="2.1" strokeLinecap="round">
            <line x1="18" y1="3.5" x2="18" y2="6.5" />
            <line x1="18" y1="29.5" x2="18" y2="32.5" />
            <line x1="3.5" y1="18" x2="6.5" y2="18" />
            <line x1="29.5" y1="18" x2="32.5" y2="18" />
            <line x1="7.8" y1="7.8" x2="10" y2="10" />
            <line x1="26" y1="26" x2="28.2" y2="28.2" />
            <line x1="28.2" y1="7.8" x2="26" y2="10" />
            <line x1="10" y1="26" x2="7.8" y2="28.2" />
          </g>
        </svg>
      );
    case 'clear-night':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M23.8 24.4A10.2 10.2 0 0 1 11.6 12.2a10.2 10.2 0 1 0 12.2 12.2Z"
            fill="#E0E7FF"
          />
          <circle cx="25.5" cy="9.5" r="1.4" fill="#FDE68A" />
          <circle cx="28.5" cy="14.5" r="1" fill="#C7D2FE" />
        </svg>
      );
    case 'partly-cloudy':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="23" cy="13" r="6" fill="#FBBF24" />
          <path
            d="M10.5 27.5h14.8a5.2 5.2 0 0 0 .8-10.34A7.1 7.1 0 0 0 12.4 16a4.9 4.9 0 0 0-1.9 11.5Z"
            fill="#FFFFFF"
            fillOpacity="0.94"
            stroke="#94A3B8"
            strokeOpacity="0.28"
            strokeWidth="1"
          />
        </svg>
      );
    case 'cloudy':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M11 26.5h15.2a5.4 5.4 0 0 0 .85-10.74A7.4 7.4 0 0 0 13 14.5a5.1 5.1 0 0 0-2 12Z"
            fill="#E2E8F0"
            stroke="#94A3B8"
            strokeOpacity="0.35"
            strokeWidth="1"
          />
        </svg>
      );
    case 'fog':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M10.5 21.5h15a4.5 4.5 0 0 0 .6-8.96A6.5 6.5 0 0 0 13.4 11.4a4.5 4.5 0 0 0-2.9 10.1Z"
            fill="#CBD5E1"
          />
          <line x1="8" y1="25.5" x2="28" y2="25.5" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="11" y1="29.5" x2="25" y2="29.5" stroke="#94A3B8" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'rain':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M10.5 22h15a4.8 4.8 0 0 0 .7-9.55A6.8 6.8 0 0 0 13.1 11.2 4.7 4.7 0 0 0 10.5 22Z"
            fill="#CBD5E1"
          />
          <g stroke="#38BDF8" strokeWidth="2.2" strokeLinecap="round">
            <line x1="13" y1="25" x2="11.5" y2="30" />
            <line x1="18.5" y1="25" x2="17" y2="31" />
            <line x1="24" y1="25" x2="22.5" y2="30" />
          </g>
        </svg>
      );
    case 'snow':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M10.5 22h15a4.8 4.8 0 0 0 .7-9.55A6.8 6.8 0 0 0 13.1 11.2 4.7 4.7 0 0 0 10.5 22Z"
            fill="#E2E8F0"
          />
          <circle cx="13" cy="27.5" r="1.8" fill="#BAE6FD" />
          <circle cx="18.5" cy="29.5" r="1.8" fill="#E0F2FE" />
          <circle cx="24" cy="27.5" r="1.8" fill="#BAE6FD" />
        </svg>
      );
    case 'thunder':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M10.5 21.5h15a4.8 4.8 0 0 0 .7-9.55A6.8 6.8 0 0 0 13.1 10.7 4.7 4.7 0 0 0 10.5 21.5Z"
            fill="#94A3B8"
          />
          <path d="M19 21.5 15 27h3.6l-1.2 5 5.4-6.4h-3.4l1.6-4.1Z" fill="#FACC15" />
        </svg>
      );
  }
}

export function SkyAmbientBackdrop({ condition }: { readonly condition: WeatherCondition }) {
  if (condition === 'clear-night') {
    return (
      <svg
        viewBox="0 0 1200 320"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 w-full opacity-75"
        aria-hidden="true"
      >
        {[
          [90, 42, 1.8],
          [185, 88, 1.2],
          [310, 36, 2.0],
          [440, 74, 1.4],
          [590, 48, 1.9],
          [740, 92, 1.3],
          [870, 38, 2.2],
          [980, 68, 1.5],
          [1110, 52, 1.7],
          [240, 140, 1.2],
          [660, 128, 1.4],
          [1040, 118, 1.2],
        ].map(([cx, cy, r], idx) => (
          <circle
            key={idx}
            cx={cx}
            cy={cy}
            r={r}
            fill="#E0E7FF"
            className="bw-star-twinkle"
            style={{ animationDelay: `${idx * 0.35}s` }}
          />
        ))}
      </svg>
    );
  }

  if (condition === 'rain' || condition === 'thunder') {
    return (
      <svg
        viewBox="0 0 1200 320"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-0 h-72 w-full opacity-45"
        aria-hidden="true"
      >
        <g stroke="#E0F2FE" strokeWidth="1.5" strokeLinecap="round" className="bw-rain-layer">
          {Array.from({ length: 18 }, (_, i) => {
            const x = 40 + i * 66;
            const y = (i % 3) * 38 + 20;
            return <line key={i} x1={x} y1={y} x2={x - 14} y2={y + 42} />;
          })}
        </g>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 1200 320"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-x-0 top-0 h-72 w-full opacity-35"
      aria-hidden="true"
    >
      <circle cx="1020" cy="48" r="140" fill="#FEF3C7" fillOpacity="0.45" />
      <circle cx="1020" cy="48" r="80" fill="#FDE68A" fillOpacity="0.35" />
    </svg>
  );
}
