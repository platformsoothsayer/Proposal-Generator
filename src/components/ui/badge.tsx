import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "./cn";

export const badgeVariants = cva("inline-flex items-center gap-1 rounded-[3px] border px-1.5 py-px text-[12px] font-medium leading-5 whitespace-nowrap [&_svg]:size-3.5", {
  variants: {
    tone: {
      neutral: "border-line bg-surface-2 text-ink-2",
      primary: "border-primary/20 bg-primary-soft text-primary",
      accent: "border-accent/25 bg-accent-soft text-accent",
      ok: "border-ok/25 bg-ok-soft text-ok",
      warn: "border-warn/25 bg-warn-soft text-warn",
      orange: "border-orange/25 bg-orange-soft text-orange",
      bad: "border-bad/25 bg-bad-soft text-bad",
      solid: "border-primary bg-primary text-white",
    },
  },
  defaultVariants: { tone: "neutral" },
});

export function Badge({ className, tone, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
