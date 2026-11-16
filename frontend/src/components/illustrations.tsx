/**
 * Sticker-style mascots used to break section boundaries, per the Sentry
 * design language. They are decorative only and never placed inside cards.
 */

const outline = {
  stroke: "#150f23",
  strokeWidth: 2.6,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function RescueBot({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 220 230"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g {...outline}>
        <path
          d="M54 96c-8-26 6-52 33-60 28-9 57 6 65 31 4 12 2 24-4 34 10 14 13 33 6 51-10 26-40 40-68 32-29-8-45-35-40-62 1-9 4-18 8-26Z"
          fill="#c2ef4e"
        />
        <path
          d="M62 118c13-7 27-9 42-5 15 3 27 11 35 23"
          stroke="#422082"
          strokeWidth="3"
        />
        <circle cx="92" cy="93" r="12" fill="#1f1633" />
        <circle cx="140" cy="93" r="12" fill="#1f1633" />
        <circle cx="96" cy="89" r="4" fill="#ffffff" stroke="none" />
        <circle cx="144" cy="89" r="4" fill="#ffffff" stroke="none" />
        <path d="M98 126c8 9 20 12 30 6" stroke="#1f1633" strokeWidth="4" />
        <path d="M42 78 26 60M178 74l16-16" stroke="#fa7faa" strokeWidth="5" />
        <circle cx="22" cy="55" r="7" fill="#fa7faa" />
        <circle cx="198" cy="52" r="7" fill="#fa7faa" />
        <path
          d="M74 178c-2 14 2 24 10 30h52c8-6 12-17 10-30"
          fill="#6a5fc1"
        />
        <path d="M54 198h-18M166 198h18" stroke="#fa7faa" strokeWidth="5" />
        <path
          d="M96 150h28c6 0 10 4 10 10v8c0 6-4 10-10 10H96c-6 0-10-4-10-10v-8c0-6 4-10 10-10Z"
          fill="#150f23"
        />
        <path d="M100 159v10M110 159v10M120 159v10" stroke="#c2ef4e" strokeWidth="3" />
      </g>
    </svg>
  );
}

export function ConeMascot({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 180 210"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g {...outline}>
        <path d="M40 170h100l14 22H26l14-22Z" fill="#6a5fc1" />
        <path d="M62 170 78 48h26l16 122H62Z" fill="#fa7faa" />
        <path d="M70 126h42l3 20H67l3-20Z" fill="#ffffff" />
        <circle cx="84" cy="102" r="7" fill="#1f1633" />
        <circle cx="106" cy="102" r="7" fill="#1f1633" />
        <path d="M85 120c6 4 12 4 18 0" stroke="#1f1633" strokeWidth="3.4" />
        <path d="M78 48h26l4-16H74l4 16Z" fill="#c2ef4e" />
        <path
          d="m132 36 10-4 4 10M48 36l-10-4-4 10"
          stroke="#c2ef4e"
          strokeWidth="4"
        />
        <path d="M30 196v8M150 196v8" stroke="#c2ef4e" strokeWidth="5" />
      </g>
    </svg>
  );
}

export function DonationBox({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 200 180"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g {...outline}>
        <path d="M28 66h144v94H28V66Z" fill="#c2ef4e" />
        <path d="M28 66 44 34h112l16 32H28Z" fill="#d5f877" />
        <path d="M88 34h24v126H88V34Z" fill="#fa7faa" />
        <path
          d="M100 88c-10-10-24-3-24 8 0 10 14 16 24 26 10-10 24-16 24-26 0-11-14-18-24-8Z"
          fill="#1f1633"
          stroke="#1f1633"
        />
        <path d="M12 160h176v14H12v-14Z" fill="#6a5fc1" />
        <path d="M44 118c-10 0-16 6-16 14M156 118c10 0 16 6 16 14" stroke="#1f1633" />
      </g>
    </svg>
  );
}

export function LimeSquiggle({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 1200 24"
      preserveAspectRatio="none"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M2 14c20-12 40-12 60 0s40 12 60 0 40-12 60 0 40 12 60 0 40-12 60 0 40 12 60 0 40-12 60 0 40 12 60 0 40-12 60 0 40 12 60 0 40-12 60 0 40 12 60 0 40-12 60 0 40 12 60 0 40-12 60 0 40 12 60 0 40-12 60 0 40 12 60 0"
        stroke="#c2ef4e"
        strokeWidth="3"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Sprout({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 120 120"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g {...outline}>
        <path d="M60 106V58" stroke="#c2ef4e" strokeWidth="6" />
        <path
          d="M60 70C40 70 28 56 28 38c18 0 32 12 32 32Z"
          fill="#c2ef4e"
        />
        <path
          d="M60 82c20 0 32-14 32-32-18 0-32 12-32 32Z"
          fill="#fa7faa"
        />
        <path d="M42 106h36" stroke="#ffffff" strokeWidth="5" />
      </g>
    </svg>
  );
}

export function StarBurst({ className = "" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 100 100"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M50 4l8 27 23-17-9 27 28 9-28 8 9 27-23-17-8 27-8-27-23 17 9-27L0 50l28-9-9-27 23 17 8-27Z"
        fill="#c2ef4e"
        stroke="#150f23"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
