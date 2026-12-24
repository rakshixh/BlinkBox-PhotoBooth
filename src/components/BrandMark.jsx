/** The BlinkBox mark: a photo print with a camera flash. Keep in step with src/app/icon.svg. */
export default function BrandMark({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="15" fill="#ff4a2e" />
      <g transform="rotate(-7 32 33)">
        <rect x="17" y="11" width="30" height="42" rx="3" fill="#fff" />
        <rect x="21" y="15" width="22" height="25" rx="1.5" fill="#1c1026" />
      </g>
      <path
        d="M34 13 21 34h9l-3 15 16-22h-9.5l4-14z"
        fill="#ffd92e"
        stroke="#1c1026"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
