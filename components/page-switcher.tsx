"use client";

import { useRef, type RefObject } from "react";
import { useFormStatus } from "react-dom";
import { SelectField } from "@/components/ui/select";

type PageOption = { id: string; username: string };

function PageChoice({
  pages,
  selectedId,
  form,
  input,
}: {
  pages: PageOption[];
  selectedId: string;
  form: RefObject<HTMLFormElement | null>;
  input: RefObject<HTMLInputElement | null>;
}) {
  const { pending } = useFormStatus();
  return (
    <>
      <SelectField
        aria-label="Current page"
        disabled={pending}
        value={selectedId}
        options={pages.map((page) => ({ value: page.id, label: page.username }))}
        onValueChange={(value) => {
          if (value === selectedId || !form.current || !input.current) return;
          input.current.value = value;
          form.current.requestSubmit();
          input.current.value = selectedId;
        }}
      />
      <span role="status" className={pending ? "mt-1 block text-xs text-muted-foreground" : "sr-only"}>
        {pending ? "Switching page…" : ""}
      </span>
    </>
  );
}

export function PageSwitcher({
  pages,
  selectedId,
  action,
}: {
  pages: PageOption[];
  selectedId: string;
  action: (form: FormData) => Promise<void>;
}) {
  const form = useRef<HTMLFormElement>(null);
  const input = useRef<HTMLInputElement>(null);
  return (
    <form ref={form} action={action} data-page-switch>
      <input ref={input} type="hidden" name="profileId" value={selectedId} readOnly />
      <PageChoice pages={pages} selectedId={selectedId} form={form} input={input} />
    </form>
  );
}
