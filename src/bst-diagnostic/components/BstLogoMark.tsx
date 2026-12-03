import React, { useId } from "react";

interface BstLogoMarkProps {
  className?: string;
  size?: number;
}

/**
 * Vector SVG emblem for Bamboo Synergy Technologies:
 * Hexagonal silhouette formed by interlocking segmented bamboo culms and curved stems.
 */
export const BstLogoMark: React.FC<BstLogoMarkProps> = ({
  className = "",
  size = 28,
}) => {
  const uid = useId().replace(/:/g, "");
  const clipId = `bst-hex-clip-${uid}`;
  const maskId = `bst-hex-mask-${uid}`;

  return (
    <svg
      width={size}
      height={Math.round(size * 1.12)}
      viewBox="0 0 100 112"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <clipPath id={clipId}>
          <polygon points="50,3 95,29 95,83 50,109 5,83 5,29" />
        </clipPath>
        <mask id={maskId}>
          <rect x="0" y="0" width="100" height="112" fill="white" />
          {/* Crisp nodal rings on vertical bamboo culms */}
          <rect x="19" y="45" width="14" height="2.4" fill="black" />
          <rect x="35" y="45" width="14" height="2.4" fill="black" />
          <rect x="51" y="55" width="14" height="2.4" fill="black" />
          {/* Clean separation channels around sweeping S-arch bamboo stems */}
          <path
            d="M 10 26 L 10 53 C 10 73 25 84 42 84 C 55 84 61 77 61 65 L 61 58"
            stroke="black"
            strokeWidth="15.5"
            strokeLinecap="butt"
            fill="none"
          />
          <path
            d="M 46 39 C 56 32 71 33 81 44 C 90 54 92 67 89 84"
            stroke="black"
            strokeWidth="15.5"
            strokeLinecap="butt"
            fill="none"
          />
        </mask>
      </defs>

      <g clipPath={`url(#${clipId})`} fill="currentColor">
        {/* Background vertical segmented bamboo culms */}
        <g mask={`url(#${maskId})`}>
          {/* Outer left vertical stalk */}
          <rect x="7" y="18" width="9" height="80" />
          {/* Left-center culm */}
          <path d="M21 10 H31 V44 L33 45.2 L31 46.5 V98 H21 V46.5 L19 45.2 L21 44 Z" />
          {/* Mid-left culm */}
          <path d="M37 4 H47 V44 L49 45.2 L47 46.5 V106 H37 V46.5 L35 45.2 L37 44 Z" />
          {/* Mid-right culm */}
          <path d="M53 4 H63 V54 L65 55.2 L63 56.5 V106 H53 V56.5 L51 55.2 L53 54 Z" />
          {/* Right-center culm */}
          <rect x="69" y="10" width="10" height="92" />
          {/* Outer right vertical stalk */}
          <rect x="85" y="18" width="9" height="80" />
        </g>

        {/* Foreground curved interlocking lower-left bamboo stem */}
        <path
          d="M 10 27 L 10 53 C 10 73 25 84 42 84 C 55 84 60 76 60 64 L 60 58"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="butt"
          fill="none"
        />

        {/* Foreground sweeping right arch bamboo stem */}
        <path
          d="M 46 39 C 56 32 71 33 81 44 C 90 54 92 67 89 85"
          stroke="currentColor"
          strokeWidth="10"
          strokeLinecap="butt"
          fill="none"
        />

        {/* Inner curved lower-left accent stem */}
        <path
          d="M 10 49 C 14 63 24 72 36 74"
          stroke="currentColor"
          strokeWidth="6.5"
          strokeLinecap="butt"
          fill="none"
        />
      </g>
    </svg>
  );
};
