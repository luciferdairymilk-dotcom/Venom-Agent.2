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
      <linearGradient id="vEdge" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#A5B4CF" />
        <stop offset="55%" stopColor="#2979FF" />
        <stop offset="100%" stopColor="#00E676" />
      </linearGradient>
    </defs>
    <rect x="2" y="2" width="60" height="60" rx="12" fill="#070A10" stroke="#22304A" strokeWidth="2" />
    {/* Geometric Serpent-Fang V Frame */}
    <path
      d="M14 15L32 51L43 29L51 22L46 15L38 18L32 34L22 15H14Z"
      stroke="url(#vEdge)"
      strokeWidth="2.5"
      strokeLinejoin="round"
      fill="rgba(41, 121, 255, 0.09)"
    />
    {/* Precision Institutional Candlestick Axis */}
    <line x1="32" y1="10" x2="32" y2="41" stroke="#69A7FF" strokeWidth="1.8" strokeLinecap="round" />
    <rect x="28.5" y="16" width="7" height="14" rx="1.2" fill="#00E676" />
    <circle cx="46.5" cy="18.2" r="1.8" fill="#00E676" />
  </svg>
);
