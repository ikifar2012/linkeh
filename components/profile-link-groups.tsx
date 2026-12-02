"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { MotionProfileItem } from "@/components/motion-profile-link";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";

const GroupContext = createContext({ selected: "", switched: false });

export function ProfileLinkGroups({
  groups,
  delay,
  children,
}: {
  groups: { id: string; name: string }[];
  delay: number;
  children: ReactNode;
}) {
  const [selected, setSelected] = useState("");
  const [switched, setSwitched] = useState(false);
  const current = selected === "" || groups.some((group) => group.id === selected) ? selected : "";
  return (
    <GroupContext.Provider value={{ selected: current, switched }}>
      {groups.length > 0 && (
        <MotionProfileItem delay={delay}>
          <div className="profile-link-tabs-wrap mb-5 flex overflow-x-auto overflow-y-hidden">
            <GlassTabs
              aria-label="Link groups"
              className="profile-link-tabs mx-auto"
              highlightClassName="profile-link-tab-highlight"
              size="lg"
              value={`group:${current}`}
              onValueChange={(value) => {
                setSwitched(true);
                setSelected(value.slice(6));
              }}
              options={[
                { value: "group:", label: "Main" },
                ...groups.map((group) => ({ value: `group:${group.id}`, label: group.name })),
              ]}
            />
          </div>
        </MotionProfileItem>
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
  const { selected, switched } = useContext(GroupContext);
  if ((groupId ?? "") !== selected) return null;
  return switched ? <div className="profile-group-entry">{children}</div> : children;
}
