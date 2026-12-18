import type { ComponentPropsWithoutRef } from "react";

type PanelProps = ComponentPropsWithoutRef<"section">;

export default function Panel({ className, ...props }: PanelProps) {
  return <section className={["surface-reveal", className].filter(Boolean).join(" ")} {...props} />;
}
