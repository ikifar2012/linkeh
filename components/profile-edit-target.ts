import type { KeyboardEvent } from "react";
export type EditProfileItem = (blockId?: string, field?: string) => void;

// Only the editor supplies this callback. Public links retain their native behavior.
export function editTarget(
  edit: EditProfileItem | undefined,
  label: string,
  id?: string,
  field?: string,
) {
  if (!edit) return {};
  return {
    role: "button",
    tabIndex: 0,
    "aria-label": `Edit ${label}`,
    "data-edit-target": id ?? "profile",
    onClick: () => edit(id, field),
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      edit(id, field);
    },
  };
}
