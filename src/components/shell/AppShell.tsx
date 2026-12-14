"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Toaster, toast } from "sonner";
import { BarChart3, ClipboardCheck, FileText, HelpCircle, Home, Inbox, ListChecks, RotateCcw, Settings, Timer, PauseCircle, ChevronDown, Map } from "lucide-react";
import { ROLES, type Role } from "@/lib/engine/types";
import { ROLE_INITIALS, ROLE_LABEL } from "@/lib/model";
import { useHydrated, useStudio } from "@/lib/store";
import { actionableFor, useNow } from "@/lib/hooks";
import { activeMs, clock } from "@/lib/workflow";
import { cn } from "@/components/ui/cn";
import { Button } from "@/components/ui/button";
import { Menu, MenuContent, MenuItem, MenuLabel, MenuRadioGroup, MenuRadioItem, MenuSeparator, MenuTrigger, TooltipProvider, Dialog, DialogContent, DialogClose } from "@/components/ui/overlay";
import { Skeleton } from "@/components/ui/misc";
import { Wordmark } from "./Wordmark";

function Avatar({ role, small }: { role: Role; small?: boolean }) {
  return (
    <span aria-hidden className={cn("inline-flex items-center justify-center rounded-full bg-primary font-semibold text-white", small ? "size-6 text-[12px]" : "size-7 text-[12px]")}>
      {ROLE_INITIALS[role]}
    </span>
  );
}

function RoleSwitcher() {
  const role = useStudio((s) => s.role);
  const setRole = useStudio((s) => s.setRole);
  return (
    <Menu>
      <MenuTrigger asChild>
        <button className="flex h-9 items-center gap-2 rounded-[4px] border border-white/25 px-2 text-[14px] text-white hover:bg-white/10" data-testid="role-switcher" aria-label={`${ROLE_LABEL[role]}, switch role`}>
          <Avatar role={role} small />
          <span className="hidden md:inline">{ROLE_LABEL[role]}</span>
          <ChevronDown className="size-4 opacity-80" />
        </button>
      </MenuTrigger>
      <MenuContent>
        <MenuLabel>Act as role (demo has no login)</MenuLabel>
        <MenuRadioGroup
          value={role}
          onValueChange={(v) => {
            setRole(v as Role);
            toast.message(`Now acting as ${ROLE_LABEL[v as Role]}`);
          }}
        >
          {ROLES.map((r) => (
            <MenuRadioItem key={r} value={r} data-testid={`role-${r}`}>
              <Avatar role={r} small />
              {ROLE_LABEL[r]}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

function StopwatchChip() {
  const id = useStudio((s) => s.activeProposalId);
  const p = useStudio((s) => s.proposals.find((x) => x.id === s.activeProposalId));
  const now = useNow(500);
  if (!p || p.timer.stoppedAt) return null;
  const paused = p.timer.pausedSince !== null;
  const ms = activeMs(p.timer, now);
  return (
    <Link
      href={`/proposals/${id}/edit`}
      data-testid="stopwatch"
      data-active-seconds={Math.floor(ms / 1000)}
      className={cn("flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium", paused ? "bg-warn-soft text-warn" : ms > 120000 ? "bg-orange-soft text-orange" : "bg-white text-primary")}
      title={`Active time for ${p.ref}. Approval waiting time is excluded.`}
    >
      {paused ? <PauseCircle className="size-4" /> : <Timer className="size-4" />}
      <span className="tabular font-mono">{clock(ms)}</span>
      <span className="hidden lg:inline">{paused ? "Paused, awaiting approval" : p.ref}</span>
    </Link>
  );
}

function ResetDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const reset = useStudio((s) => s.resetDemo);
  const router = useRouter();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Reset demo" description="Restores the seeded state. Live proposals, approvals, matrix changes and sign-offs from this browser are removed.">
        <div className="flex justify-end gap-2">
          <DialogClose asChild>
            <Button variant="secondary">Cancel</Button>
          </DialogClose>
          <Button
            variant="danger"
            data-testid="confirm-reset"
            onClick={() => {
              reset();
              onOpenChange(false);
              router.push("/");
              toast.success("Demo reset to the seeded state");
            }}
          >
            Reset demo
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function TopBar() {
  const role = useStudio((s) => s.role);
  const [resetOpen, setResetOpen] = useState(false);
  return (
    <header className="no-print sticky top-0 z-40 flex h-14 items-center gap-3 bg-primary px-4 text-white">
      <Link href="/" className="flex items-center gap-2.5">
        <span className="rounded-[4px] bg-white px-2 py-1">
          <Wordmark size={17} />
        </span>
        <span className="text-[15px] font-semibold tracking-tight">Proposal Studio</span>
      </Link>
      <div className="flex flex-1 justify-center">
        <StopwatchChip />
      </div>
      <RoleSwitcher />
      <Link href="/help" className="flex h-9 items-center gap-1.5 rounded-[4px] px-2 text-[14px] hover:bg-white/10" aria-label="Help and training">
        <HelpCircle className="size-4" />
        <span className="hidden md:inline">Help</span>
      </Link>
      <Menu>
        <MenuTrigger asChild>
          <button className="rounded-full hover:ring-2 hover:ring-white/40" aria-label="User menu" data-testid="user-menu">
            <Avatar role={role} />
          </button>
        </MenuTrigger>
        <MenuContent>
          <MenuLabel>{ROLE_LABEL[role]}</MenuLabel>
          <MenuSeparator />
          <MenuItem onSelect={() => setResetOpen(true)} data-testid="reset-demo">
            <RotateCcw /> Reset demo
          </MenuItem>
        </MenuContent>
      </Menu>
      <ResetDialog open={resetOpen} onOpenChange={setResetOpen} />
    </header>
  );
}

function SideNav() {
  const pathname = usePathname();
  const role = useStudio((s) => s.role);
  const proposals = useStudio((s) => s.proposals);
  const awaiting = role === "account-manager" ? proposals.filter((p) => p.status === "AwaitingApproval" || p.status === "ChangesRequested").length : actionableFor(proposals, role).length;
  const items = [
    { href: "/", label: "Home", icon: Home },
    { href: "/proposals", label: "Proposals", icon: FileText },
    { href: "/approvals", label: "Approvals", icon: Inbox, badge: awaiting },
    { href: "/analytics", label: "Analytics", icon: BarChart3 },
    { href: "/readiness", label: "Readiness", icon: ClipboardCheck },
    { href: "/scope", label: "Scope", icon: Map },
    { href: "/help", label: "Help", icon: ListChecks },
    ...(role === "sales-operations" ? [{ href: "/admin", label: "Admin", icon: Settings }] : []),
  ];
  return (
    <nav aria-label="Main" className="no-print sticky top-14 hidden h-[calc(100vh-56px)] w-52 shrink-0 flex-col border-r border-line bg-surface px-2 py-3 md:flex">
      <ul className="flex flex-col gap-0.5">
        {items.map((it) => {
          const active = it.href === "/" ? pathname === "/" : pathname.startsWith(it.href);
          const Icon = it.icon;
          return (
            <li key={it.href}>
              <Link
                href={it.href}
                aria-current={active ? "page" : undefined}
                className={cn("flex h-9 items-center gap-2.5 rounded-[4px] px-2.5 text-[14px] transition-colors duration-150", active ? "bg-primary-soft font-semibold text-primary" : "text-ink-2 hover:bg-surface-3 hover:text-ink")}
              >
                <Icon className="size-4" />
                <span className="flex-1">{it.label}</span>
                {it.badge ? (
                  <span className="rounded-full bg-orange px-1.5 text-[12px] font-semibold text-white" data-testid="approvals-badge">
                    {it.badge}
                  </span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-auto border-t border-line px-2.5 pt-3" data-testid="soothsayer-brand">
        <div className="mb-1.5 text-[12px] text-ink-3">From</div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/soothsayer-analytics.webp" alt="Soothsayer Analytics" width={160} height={44} className="h-auto w-40" />
      </div>
    </nav>
  );
}

function ShellSkeleton() {
  return (
    <div className="space-y-4 p-6" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-8 w-72" />
      <Skeleton className="h-4 w-96" />
      <div className="grid grid-cols-3 gap-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
      </div>
      <Skeleton className="h-64" />
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const expireSweep = useStudio((s) => s.expireSweep);
  useEffect(() => {
    void Promise.resolve(useStudio.persist.rehydrate()).then(() => expireSweep());
  }, [expireSweep]);
  return (
    <TooltipProvider>
      <div className="flex min-h-screen flex-col">
        <TopBar />
        <div className="flex flex-1">
          <SideNav />
          <div className="flex min-w-0 flex-1 flex-col">
            <main id="main" className="flex-1 px-6 py-5">
              {hydrated ? children : <ShellSkeleton />}
            </main>
            <footer className="no-print border-t border-line bg-surface px-6 py-2.5 text-[12px] text-ink-3">Demonstration build prepared by Soothsayer Analytics. Customers, prices and terms are illustrative.</footer>
          </div>
        </div>
      </div>
      <Toaster position="bottom-right" closeButton toastOptions={{ style: { fontFamily: "var(--font-sans)", fontSize: 14 } }} />
    </TooltipProvider>
  );
}
