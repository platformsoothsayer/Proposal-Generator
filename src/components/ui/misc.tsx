import * as React from "react";
import { cn } from "./cn";

export function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return <div className={cn("animate-pulse rounded-[4px] bg-surface-3", className)} {...props} />;
}

export function Progress({ value, className, label }: { value: number; className?: string; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} className={cn("h-2 w-full overflow-hidden rounded-full bg-surface-3", className)}>
      <div className="h-full bg-primary transition-[width] duration-200" style={{ width: `${v}%` }} />
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
  disabled,
  testId,
}: {
  value: T;
  options: { value: T; label: React.ReactNode; disabled?: boolean }[];
  onChange: (v: T) => void;
  label: string;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-[4px] border border-line-strong bg-surface p-0.5" data-testid={testId}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          disabled={disabled || o.disabled}
          onClick={() => onChange(o.value)}
          className={cn(
            "h-8 min-w-14 rounded-[3px] px-3 text-[14px] font-medium transition-colors duration-150 disabled:opacity-50",
            o.value === value ? "bg-primary text-white" : "text-ink-2 hover:bg-surface-3",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Stepper({ value, onChange, min = 0, max = 999, step = 1, label, disabled, testId }: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number; label: string; disabled?: boolean; testId?: string }) {
  return (
    <div className="inline-flex items-center rounded-[4px] border border-line-strong bg-surface" data-testid={testId}>
      <button type="button" aria-label={`Decrease ${label}`} disabled={disabled || value - step < min} onClick={() => onChange(value - step)} className="h-8 w-8 text-[16px] text-ink-2 hover:bg-surface-3 disabled:opacity-40">
        −
      </button>
      <span className="tabular w-10 text-center text-[14px] font-medium" aria-live="polite" aria-label={label}>
        {value}
      </span>
      <button type="button" aria-label={`Increase ${label}`} disabled={disabled || value + step > max} onClick={() => onChange(value + step)} className="h-8 w-8 text-[16px] text-ink-2 hover:bg-surface-3 disabled:opacity-40">
        +
      </button>
    </div>
  );
}

export function Kv({ k, v, className }: { k: React.ReactNode; v: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-3 py-1", className)}>
      <span className="text-[13px] text-ink-3">{k}</span>
      <span className="tabular text-right text-[14px] text-ink">{v}</span>
    </div>
  );
}

export function PageHeader({ title, description, actions, kicker }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; kicker?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {kicker ? <div className="mb-1 text-[12px] font-medium uppercase tracking-wide text-ink-3">{kicker}</div> : null}
        <h1 className="text-[22px] font-semibold text-ink">{title}</h1>
        {description ? <p className="mt-1 max-w-3xl text-[14px] text-ink-3">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
