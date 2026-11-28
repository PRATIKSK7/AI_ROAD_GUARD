export default function Logo({ size = 38 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="AI Road Guard Logo"
      style={{ flexShrink: 0 }}
    >
      <defs>
        <linearGradient id="rgShieldStroke" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00C8FF" />
          <stop offset="100%" stopColor="#2A7FFF" />
        </linearGradient>
        <linearGradient id="rgShieldFill" x1="12" y1="8" x2="52" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#172436" />
          <stop offset="100%" stopColor="#0A1019" />
        </linearGradient>
      </defs>
      <path
        d="M32 4L54 12.5V30.5C54 44.8 44.3 54.9 32 60C19.7 54.9 10 44.8 10 30.5V12.5L32 4Z"
        fill="url(#rgShieldFill)"
        stroke="url(#rgShieldStroke)"
        strokeWidth="2.8"
      />
      <path
        d="M21.5 47L28.5 22.5H35.5L42.5 47"
        stroke="#F3F6FC"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M32 24.5V46"
        stroke="#00C8FF"
        strokeWidth="2.2"
        strokeDasharray="4 4"
        strokeLinecap="round"
      />
      <path
        d="M23.5 16.5C25.8 14.3 28.8 13 32 13C35.2 13 38.2 14.3 40.5 16.5"
        stroke="#00C8FF"
        strokeWidth="2"
        strokeLinecap="round"
        opacity="0.85"
      />
      <circle cx="32" cy="18.5" r="2.6" fill="#00C8FF" />
    </svg>
  );
}

