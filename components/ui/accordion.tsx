"use client";

import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import ChevronDown from "lucide-react/icons/chevron-down";
import type { ComponentProps } from "react";

export const Accordion = AccordionPrimitive.Root;

export function AccordionItem({
  className = "",
  ...props
}: ComponentProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={`border-b border-line ${className}`}
      {...props}
    />
  );
}

export function AccordionTrigger({
  className = "",
  children,
  ...props
}: ComponentProps<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header className="flex">
      <AccordionPrimitive.Trigger
        data-slot="accordion-trigger"
        className={`group flex min-h-12 w-full items-center justify-between gap-3 py-3 text-left text-sm font-medium text-ink outline-offset-2 hover:text-muted-foreground disabled:opacity-50 ${className}`}
        {...props}
      >
        {children}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className="shrink-0 text-muted-foreground group-data-panel-open:rotate-180"
        />
      </AccordionPrimitive.Trigger>
    </AccordionPrimitive.Header>
  );
}

export function AccordionContent({
  className = "",
  ...props
}: ComponentProps<typeof AccordionPrimitive.Panel>) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className={`pb-4 text-sm leading-6 text-muted-foreground ${className}`}
      {...props}
    />
  );
}
