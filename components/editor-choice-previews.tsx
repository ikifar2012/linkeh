import AlignLeft from "lucide-react/icons/text-align-start";
import AlignCenter from "lucide-react/icons/text-align-center";
import AlignRight from "lucide-react/icons/text-align-end";
import RotateCcw from "lucide-react/icons/rotate-ccw";
import { borderRadiusFor, fontFamilyFor } from "@/lib/profile/theme";
import type { VisualChoice } from "@/components/ui/visual-choices";

function Shape({ radius }: { radius: string }) {
  const previewRadius =
    radius === "pill" ? "9999px" : `${Number.parseFloat(borderRadiusFor(radius)) * (40 / 68)}px`;
  return (
    <span
      className="grid h-10 w-16 max-w-full place-items-center border border-current bg-current/5"
      style={{ borderRadius: previewRadius }}
    >
      <span className="h-0.5 w-5 rounded-full bg-current opacity-70" />
    </span>
  );
}
export const pageShapeChoices: VisualChoice[] = [
  { value: "rounded", label: "Rounded", preview: <Shape radius="rounded" /> },
  { value: "pill", label: "Pill", preview: <Shape radius="pill" /> },
  { value: "square", label: "Square", preview: <Shape radius="none" /> },
];
export function blockShapeChoices(defaultRadius: string): VisualChoice[] {
  return [
    { value: "", label: "Page default", preview: <Shape radius={defaultRadius} /> },
    ...(
      [
        ["none", "Square"],
        ["small", "Small"],
        ["medium", "Medium"],
        ["large", "Large"],
        ["pill", "Pill"],
      ] as const
    ).map(([value, label]) => ({ value, label, preview: <Shape radius={value} /> })),
  ];
}
export const fontChoices: VisualChoice[] = (
  [
    ["system", "Modern"],
    ["serif", "Editorial"],
    ["mono", "Mono"],
    ["inter", "Inter"],
    ["dm-sans", "DM Sans"],
    ["space-grotesk", "Space Grotesk"],
    ["lora", "Lora"],
    ["playfair-display", "Playfair"],
  ] as const
).map(([value, label]) => ({
  value,
  label,
  preview: (
    <span className="text-3xl" style={{ fontFamily: fontFamilyFor(value) }}>
      Aa
    </span>
  ),
}));
export const alignmentChoices: VisualChoice[] = [
  { value: "", label: "Default", preview: <RotateCcw size={22} /> },
  { value: "left", label: "Left", preview: <AlignLeft size={24} /> },
  { value: "center", label: "Center", preview: <AlignCenter size={24} /> },
  { value: "right", label: "Right", preview: <AlignRight size={24} /> },
];
