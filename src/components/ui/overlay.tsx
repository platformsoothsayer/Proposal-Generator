"use client";
import * as React from "react";
import { Tooltip as TooltipPrimitive, Popover as PopoverPrimitive, Dialog as DialogPrimitive, DropdownMenu as MenuPrimitive } from "radix-ui";
import { X } from "lucide-react";
import { cn } from "./cn";

export function TooltipProvider({ children }: { children: React.ReactNode }) {
  return <TooltipPrimitive.Provider delayDuration={200}>{children}</TooltipPrimitive.Provider>;
}

export function Tip({ content, children, side = "top" }: { content: React.ReactNode; children: React.ReactNode; side?: "top" | "bottom" | "left" | "right" }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content side={side} sideOffset={6} className="z-50 max-w-xs rounded-[4px] bg-ink px-2.5 py-1.5 text-[12px] leading-snug text-white shadow-lg">
          {content}
          <TooltipPrimitive.Arrow className="fill-ink" />
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;
export function PopoverContent({ className, ...props }: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content sideOffset={6} className={cn("z-50 w-80 rounded-[6px] border border-line bg-surface p-3 text-[13px] text-ink-2 shadow-lg", className)} {...props} />
    </PopoverPrimitive.Portal>
  );
}

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export function DialogContent({ className, title, description, children, ...props }: React.ComponentProps<typeof DialogPrimitive.Content> & { title: string; description?: string }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-ink/40" />
      <DialogPrimitive.Content
        className={cn("fixed left-1/2 top-1/2 z-50 w-[min(560px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 rounded-[6px] border border-line bg-surface shadow-xl", className)}
        {...props}
      >
        <div className="flex items-start justify-between border-b border-line px-4 py-3">
          <div>
            <DialogPrimitive.Title className="text-[15px] font-semibold">{title}</DialogPrimitive.Title>
            {description ? <DialogPrimitive.Description className="mt-0.5 text-[13px] text-ink-3">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>}
          </div>
          <DialogPrimitive.Close className="rounded p-1 text-ink-3 hover:bg-surface-3" aria-label="Close">
            <X className="size-4" />
          </DialogPrimitive.Close>
        </div>
        <div className="px-4 py-3">{children}</div>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export const Menu = MenuPrimitive.Root;
export const MenuTrigger = MenuPrimitive.Trigger;
export function MenuContent({ className, ...props }: React.ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Portal>
      <MenuPrimitive.Content sideOffset={6} align="end" className={cn("z-50 min-w-56 rounded-[6px] border border-line bg-surface p-1 shadow-lg", className)} {...props} />
    </MenuPrimitive.Portal>
  );
}
export function MenuItem({ className, ...props }: React.ComponentProps<typeof MenuPrimitive.Item>) {
  return <MenuPrimitive.Item className={cn("flex cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-[14px] text-ink outline-none data-[highlighted]:bg-surface-3 [&_svg]:size-4", className)} {...props} />;
}
export function MenuLabel({ className, ...props }: React.ComponentProps<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label className={cn("px-2 py-1 text-[12px] font-medium text-ink-3", className)} {...props} />;
}
export const MenuSeparator = () => <MenuPrimitive.Separator className="my-1 h-px bg-line" />;
export const MenuRadioGroup = MenuPrimitive.RadioGroup;
export function MenuRadioItem({ className, children, ...props }: React.ComponentProps<typeof MenuPrimitive.RadioItem>) {
  return (
    <MenuPrimitive.RadioItem className={cn("flex cursor-pointer items-center gap-2 rounded-[4px] px-2 py-1.5 text-[14px] text-ink outline-none data-[highlighted]:bg-surface-3 data-[state=checked]:font-semibold", className)} {...props}>
      {children}
    </MenuPrimitive.RadioItem>
  );
}
