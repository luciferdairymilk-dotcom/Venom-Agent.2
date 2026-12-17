import React from "react";

export const VenomLogo: React.FC<{ size?: number }> = ({ size = 36 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-label="VENOM AGENT emblem"
  >
    <defs>
      <linearGradient id="vMetal" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#94A3B8" />
        <stop offset="50%" stopColor="#2979FF" />
        <stop offset="100%" stopColor="#00E676" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="14" fill="#0B0F18" stroke="#24314A" strokeWidth="2" />
    {/* Outer V Serpent Geometry */}
    <path
      d="M14 16L32 50L44 27L52 22L47 16L39 18L32 34L22 16H14Z"
      stroke="url(#vMetal)"
      strokeWidth="2.8"
      strokeLinejoin="round"
      fill="rgba(41, 121, 255, 0.1)"
    />
    {/* Precision Candlestick Core */}
    <line x1="32" y1="11" x2="32" y2="39" stroke="#64A5FF" strokeWidth="2" strokeLinecap="round" />
    <rect x="28.5" y="16" width="7" height="14" rx="1.5" fill="#00E676" />
    {/* Venom Emerald Eye Node */}
    <circle cx="46.5" cy="18.5" r="2" fill="#00E676" />
  </svg>
);
