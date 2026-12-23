const PATHS = {
  code: "M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14",
  trophy: "M7 4h10v5a5 5 0 0 1-10 0zM7 6H3.500c0 3 1.500 5 4 5M17 6h3.500c0 3-1.500 5-4 5M12 14v4M8 20h8M9.500 18h5",
  degree: "M12 4L2 9l10 5 10-5zM6 11.500V16c3 3 9 3 12 0v-4.500M22 9v6",
  layers: "M12 3l9 4.500-9 4.500-9-4.500zM3 12l9 4.500 9-4.500M3 16.500L12 21l9-4.500",
  pin: "M12 21c-4-5-6.500-8-6.500-11.500a6.500 6.500 0 0 1 13 0C18.500 13 16 16 12 21zM12 7.500a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
  arrow: "M4 12h15M13 6l6 6-6 6",
  spark: "M11 4l1.800 5.200L18 11l-5.200 1.800L11 18l-1.800-5.200L4 11l5.200-1.800zM19 3v4M17 5h4M19 17v4M17 19h4",
  search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16.200 16.200L21 21",
  copy: "M9 9h11v11H9zM15 9V4H4v11h5",
  download: "M12 4v11M7 11l5 5 5-5M4 20h16",
} as const;
export type IconName = keyof typeof PATHS;

/** Line icons drawn for this site. They are decorative: the text beside them carries the meaning. */
export function Icon({ name, className = "" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-[1.2em] shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}
