"use client";
import { Info } from "lucide-react";
import { DEFINITIONS, type DefinitionKey } from "@/lib/definitions";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/overlay";
import { ProposedDefinition } from "./common";

export function DefinitionBody({ k }: { k: DefinitionKey }) {
  const d = DEFINITIONS[k];
  return (
    <ProposedDefinition>
      <div className="mb-1 font-semibold text-ink">{d.title}</div>
      <ul className="list-disc space-y-0.5 pl-4">
        {d.points.map((p) => (
          <li key={p}>{p}</li>
        ))}
      </ul>
    </ProposedDefinition>
  );
}

export function DefinitionPopover({ k }: { k: DefinitionKey }) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button type="button" className="rounded p-0.5 text-ink-3 hover:bg-surface-3 hover:text-primary" aria-label={`Definition: ${DEFINITIONS[k].title}`} data-testid={`def-${k}`}>
          <Info className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-96">
        <DefinitionBody k={k} />
      </PopoverContent>
    </Popover>
  );
}
