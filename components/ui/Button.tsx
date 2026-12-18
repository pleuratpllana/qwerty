import type { ComponentPropsWithRef } from "react";

type ButtonProps = ComponentPropsWithRef<"button"> & { variant?: "primary" | "secondary" | "danger" };

export default function Button({ type = "button", className, variant, ...props }: ButtonProps) {
  return <button type={type} className={["button-control", variant && `button-${variant}`, className].filter(Boolean).join(" ")} {...props} />;
}
