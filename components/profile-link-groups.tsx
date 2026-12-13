"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { MotionProfileItem } from "@/components/motion-profile-link";
import { GlassTabs } from "@/components/liquid-glass/glass-tabs";

const GroupContext = createContext({ selected: "", switched: false });

export function ProfileLinkGroups({
  activeGroup,
  onGroupChange,
  groups,
  delay,
  children,
}: {
  activeGroup?: string;
  onGroupChange?: (id: string) => void;
  groups: { id: string; name: string }[];
  delay: number;
  children: ReactNode;
}) {
  const strip = useRef<HTMLDivElement>(null);
  const hasGroups = groups.length > 0;
  useEffect(() => {
    const node = strip.current;
    const tabs = node?.querySelector(".profile-link-tabs");
    if (!node || !tabs) return;
    const observer = new ResizeObserver(() => {
      node.toggleAttribute("data-overflow", node.scrollWidth > node.clientWidth);
    });
    observer.observe(node);
    observer.observe(tabs);
    return () => observer.disconnect();
  }, [hasGroups]);
  const [local, setSelected] = useState("");
  const selected = activeGroup ?? local;
  const [switched, setSwitched] = useState(false);
  const current = selected === "" || groups.some((group) => group.id === selected) ? selected : "";
  return (
    <GroupContext.Provider value={{ selected: current, switched }}>
      {groups.length > 0 && (
        <MotionProfileItem delay={delay}>
          <div
            ref={strip}
            className="profile-link-tabs-wrap flex overflow-x-auto overflow-y-hidden"
          >
            <GlassTabs
              aria-label="Link groups"
              className="profile-link-tabs mx-auto"
              highlightClassName="profile-link-tab-highlight"
              size="lg"
              value={`group:${current}`}
              onValueChange={(value) => {
                setSwitched(true);
                setSelected(value.slice(6));
                onGroupChange?.(value.slice(6));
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
