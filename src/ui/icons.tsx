/** Line icons, 24px grid, currentColor. Drawn for this project. */
import type { BlockIcon } from "../lib/schemas.ts";

type P = { readonly size?: number };

function Svg({ size = 20, children }: { size?: number; children: React.ReactNode }): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {children}
    </svg>
  );
}

export const IconOverview = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 20}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Svg>
);
export const IconHand = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 20}>
    <path d="M7 11V6a1.5 1.5 0 0 1 3 0v5M10 10V4.5a1.5 1.5 0 0 1 3 0V10M13 10V5.5a1.5 1.5 0 0 1 3 0V12M16 9.5a1.5 1.5 0 0 1 3 0V14a7 7 0 0 1-7 7h-.5a6 6 0 0 1-5-2.7L4 14.5a1.6 1.6 0 0 1 2.6-1.8L7 13.3" />
  </Svg>
);
export const IconSliders = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 20}>
    <rect x="3" y="4" width="18" height="6" rx="3" />
    <rect x="3" y="14" width="18" height="6" rx="3" />
    <circle cx="8" cy="7" r="1.5" />
    <circle cx="16" cy="17" r="1.5" />
  </Svg>
);
export const IconChevron = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 20}>
    <path d="m9 6 6 6-6 6" />
  </Svg>
);
export const IconBack = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 20}>
    <path d="m15 6-6 6 6 6" />
  </Svg>
);
export const IconPlus = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 18}>
    <path d="M12 5v14M5 12h14" />
  </Svg>
);
export const IconSearch = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 22}>
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </Svg>
);
export const IconPlay = ({ size }: P): React.JSX.Element => (
  <svg width={size ?? 14} height={size ?? 14} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z" />
  </svg>
);
export const IconPrivate = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 20}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 20c0-3.3 2.7-6 6-6 1.2 0 2.3.3 3.2.9" />
    <rect x="14" y="15" width="7" height="5" rx="1" />
    <path d="M15.5 15v-1.5a2 2 0 0 1 4 0V15" />
  </Svg>
);
export const IconGlobe = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 20}>
    <circle cx="12" cy="12" r="9" />
    <path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z" />
  </Svg>
);
export const IconArrow = ({ size }: P): React.JSX.Element => (
  <Svg size={size ?? 18}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);

const BLOCK_PATHS: Record<BlockIcon, React.ReactNode> = {
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
    </>
  ),
  book: <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5v-16ZM4 19.5A2.5 2.5 0 0 1 6.5 17H20" />,
  briefcase: (
    <>
      <rect x="3" y="7" width="18" height="13" rx="2.5" />
      <path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18" />
    </>
  ),
  coffee: <path d="M4 8h13v6a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6V8ZM17 10h1.5a2.5 2.5 0 0 1 0 5H17M8 2v3M12 2v3" />,
  dumbbell: <path d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12" />,
  leaf: <path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15ZM5 19l7-7" />,
};

export function BlockGlyph({ icon, size = 20 }: { icon: BlockIcon; size?: number }): React.JSX.Element {
  return <Svg size={size}>{BLOCK_PATHS[icon]}</Svg>;
}

/** Laptop thumbnails for the intervention type list and the re-intervention diagram. */
export function LaptopArt({ kind, active }: { kind: "breath" | "minimal" | "text" | "scroll"; active: boolean }): React.JSX.Element {
  const stroke = active ? "#ff8a4c" : "#8e8e93";
  const fill = active ? "#ff8a4c" : "#8e8e93";
  return (
    <svg width="132" height="86" viewBox="0 0 132 86" aria-hidden>
      <rect x="14" y="4" width="104" height="68" rx="5" fill="#1c1c1e" stroke={stroke} strokeWidth="3" />
      {kind === "scroll" ? (
        <>
          <defs>
            <linearGradient id="scrollg" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#7c5cff" />
              <stop offset="0.5" stopColor="#ff4f8b" />
              <stop offset="1" stopColor="#ffb340" />
            </linearGradient>
          </defs>
          <rect x="16" y="6" width="100" height="64" rx="3" fill="url(#scrollg)" />
          <circle cx="66" cy="38" r="12" fill="#fff" />
          <path d="M61 31h10M61 45h10M62 31c0 5 8 6 8 7s-8 2-8 7M70 31c0 5-8 6-8 7" stroke="#ff4f4f" strokeWidth="2" fill="none" />
        </>
      ) : null}
      {kind === "breath" ? (
        <>
          <path d="M54 30h24M58 36h16" stroke="#8e8e93" strokeWidth="3" strokeLinecap="round" />
          <rect x="18" y="48" width="96" height="20" rx="2" fill={fill} />
        </>
      ) : null}
      {kind === "minimal" ? <rect x="18" y="48" width="96" height="20" rx="2" fill={fill} /> : null}
      {kind === "text" ? (
        <text x="66" y="44" textAnchor="middle" fill={stroke} fontFamily="ui-monospace, monospace" fontSize="18">
          xyz
        </text>
      ) : null}
      <rect x="2" y="74" width="128" height="6" rx="3" fill={stroke} />
    </svg>
  );
}
