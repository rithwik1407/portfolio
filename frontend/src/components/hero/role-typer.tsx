"use client";

import { useEffect, useState } from "react";

/** Types through the roles once, then rests on the first. The full list is always available to screen readers. */
export function RoleTyper({ roles }: { roles: string[] }) {
  const [text, setText] = useState(roles[0] ?? "");
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || roles.length < 2) return;
    let timer: ReturnType<typeof setTimeout>;
    const order = [...roles.slice(1), roles[0]!];
    let [current, target] = [roles[0]!, order.shift()!];
    let erasing = true;
    const tick = () => {
      if (erasing) {
        current = current.slice(0, -1);
        erasing = current.length > 0;
      } else current = target.slice(0, current.length + 1);
      setText(current);
      if (!erasing && current === target) {
        if (!order.length) return;
        target = order.shift()!;
        erasing = true;
        timer = setTimeout(tick, 1900);
      } else timer = setTimeout(tick, erasing ? 32 : 62);
    };
    timer = setTimeout(tick, 2600);
    return () => clearTimeout(timer);
  }, [roles]);

  return (
    <p className="mt-2 min-h-[1.2em] font-display text-[clamp(1.9rem,1.1rem+3.1vw,3.9rem)] leading-[1.15] font-bold tracking-tight">
      <span className="sr-only">{roles.join(", ")}</span>
      <span aria-hidden className="role-gradient">{text}</span>
      <span aria-hidden className="ml-1.5 inline-block h-[0.85em] w-[3px] translate-y-[0.1em] rounded-full bg-[#8f8bff]" />
    </p>
  );
}
