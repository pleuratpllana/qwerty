import type { HTMLAttributes } from "react";

type StatusPillProps = HTMLAttributes<HTMLSpanElement>;

export default function StatusPill({ children, className, ...props }: StatusPillProps) {
  return <span className={["status-pill", className].filter(Boolean).join(" ")} {...props}>{children}</span>;
}
