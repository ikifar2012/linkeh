"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";

export function Slider({
  label,
  value,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  disabled = false,
}: {
  label: string;
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  disabled?: boolean;
}) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      value={value}
      onValueChange={onValueChange}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      thumbAlignment="center"
      className="w-full px-2.5"
    >
      <SliderPrimitive.Control className="relative flex min-h-11 w-full touch-pan-y items-center select-none data-disabled:opacity-50">
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-muted"
        >
          <SliderPrimitive.Indicator data-slot="slider-range" className="h-full bg-primary" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb
          data-slot="slider-thumb"
          getAriaLabel={() => label}
          className="relative block size-5 shrink-0 rounded-full border border-ring bg-accent shadow-sm outline-none after:absolute after:-inset-3 focus-within:ring-4 focus-within:ring-ring/40"
        />
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}
