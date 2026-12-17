interface PalangkaKotaLogoProps {
  className?: string;
}

/**
 * Simple monochrome emblem adapted from the Coat of Arms of Kota Palangka Raya:
 * - Perisai (tapered badge shield)
 * - Top curved horizon band
 * - Crossed Mandau & Sumpit diagonal lines
 * - Central Bundaran + intersecting civic road grid & map focus pin
 */
export function PalangkaKotaLogo({ className = 'h-8 w-8' }: PalangkaKotaLogoProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Outer Perisai (Shield of Kota Palangka Raya) */}
      <path
        d="M6.5 4.5H29.5L30.5 6.5V16.8C30.5 24.2 18 31.5 18 31.5C18 31.5 5.5 24.2 5.5 16.8V6.5L6.5 4.5Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />

      {/* Top curved band (echoing the upper Palangka Raya banner) */}
      <path
        d="M8.5 9.2C11.5 7.9 14.7 7.4 18 7.4C21.3 7.4 24.5 7.9 27.5 9.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Crossed Mandau & Sumpit diagonals (broken cleanly behind center bundaran) */}
      <path
        d="M10.2 23.8L13.5 20.5M22.5 11.5L25.8 8.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M25.8 23.8L22.5 20.5M13.5 11.5L10.2 8.2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Intersecting city road axes */}
      <path
        d="M18 10V12.5M18 21.5V25M10.5 17H13M23 17H25.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Central Bundaran ring */}
      <circle
        cx="18"
        cy="17"
        r="5.2"
        stroke="currentColor"
        strokeWidth="1.8"
      />

      {/* Civic Melati / Map Pin center */}
      <circle cx="18" cy="17" r="2" fill="currentColor" />
    </svg>
  );
}
