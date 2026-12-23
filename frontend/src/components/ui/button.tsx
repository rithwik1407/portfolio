import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 text-base font-medium transition-colors duration-200 disabled:opacity-50";
const styles = {
  primary: `${base} bg-action text-white hover:bg-[color-mix(in_oklab,var(--action),#fff_12%)]`,
  secondary: `${base} glass hover:border-violet`,
};
type Variant = keyof typeof styles;

export function ButtonLink({ href, variant = "primary", className = "", children, ...rest }: {
  href: string; variant?: Variant; className?: string; children: ReactNode; download?: boolean;
}) {
  const cls = `${styles[variant]} ${className}`;
  if (/^(https?:|mailto:)/.test(href))
    return <a href={href} data-magnet className={cls} {...(href.startsWith("http") && { target: "_blank", rel: "noreferrer" })}>{children}</a>;
  if (rest.download) return <a href={href} data-magnet className={cls} download>{children}</a>;
  return <Link href={href} data-magnet className={cls}>{children}</Link>;
}

export function Button({ variant = "primary", className = "", type = "button", ...rest }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type={type} data-magnet className={`${styles[variant]} ${className}`} {...rest} />;
}
