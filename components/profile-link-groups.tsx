"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { SegmentedControl } from "glisse";

const GroupContext = createContext("");

export function ProfileLinkGroups({
  groups,
  children,
}: {
  groups: { id: string; name: string }[];
  children: ReactNode;
}) {
  const [selected, setSelected] = useState("");
  const current = selected === "" || groups.some((group) => group.id === selected) ? selected : "";
  return (
    <GroupContext.Provider value={current}>
      {groups.length > 0 && (
        <div className="profile-link-tabs-wrap mb-5 flex overflow-x-auto">
          <SegmentedControl
            aria-label="Link groups"
            className="profile-link-tabs mx-auto"
            size="lg"
            value={`group:${current}`}
            onValueChange={(value) => setSelected(value.slice(6))}
            items={[
              { value: "group:", label: "Main" },
              ...groups.map((group) => ({ value: `group:${group.id}`, label: group.name })),
            ]}
          />
        </div>
      )}
      {children}
    </GroupContext.Provider>
  );
}

export function ProfileGroupedLink({
  groupId,
  children,
}: {
  groupId?: string;
  children: ReactNode;
}) {
  const selected = useContext(GroupContext);
  if ((groupId ?? "") !== selected) return null;
  return children;
}
