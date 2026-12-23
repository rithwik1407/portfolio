/** Skills from content/skills.json that float beside the portrait. Icons are neutral symbols, not brand logos. */
const CHIPS = [
  { name: "Python", icon: "M5 7l5 5-5 5M12 17h7", colour: "#7dd3fc", at: "left-[4%] top-[15%] rotate-[6deg]" },
  { name: "React", icon: "M4 5h7v6H4zM13 13h7v6h-7zM11 8h5.5v5M13 16H7.5v-5", colour: "#22d3ee", at: "left-0 top-[37%] rotate-[4deg]" },
  { name: "FastAPI", icon: "M13 3L5 14h6l-1 7 8-11h-6z", colour: "#2dd4bf", at: "left-[1%] top-[63%] -rotate-[3deg]" },
  { name: "Java", icon: "M9 4c-3 4-3 12 0 16M15 4c3 4 3 12 0 16M4 12h16", colour: "#fdba74", at: "right-[7%] top-[11%] -rotate-[10deg]" },
  { name: "MongoDB", icon: "M5 6c0-3 14-3 14 0v12c0 3-14 3-14 0zM5 6c0 3 14 3 14 0M5 12c0 3 14 3 14 0", colour: "#4ade80", at: "right-0 top-[34%] -rotate-[8deg]" },
  { name: "LLM / RAG", icon: "M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM10 10.300L5.500 6M14 10.300L18.500 6M10 13.700L5.500 18M14 13.700L18.500 18", colour: "#c084fc", at: "right-[2%] top-[61%] rotate-[4deg]" },
];

export function TechChips() {
  return (
    <ul aria-label="Technologies I use" className="pointer-events-none absolute inset-0">
      {CHIPS.map(({ name, icon, colour, at }, i) => (
        <li key={name} className={`absolute ${at}`}>
          <span className="tech-chip" style={{ animationDelay: `${i * -1.3}s` }}>
            <svg viewBox="0 0 24 24" className="size-[1.35em] shrink-0" fill="none" stroke={colour} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={icon} /></svg>
            {name}
          </span>
        </li>
      ))}
    </ul>
  );
}
