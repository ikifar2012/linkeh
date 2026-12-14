import { CheckIcon as Check } from "@/components/ui/check";

export function SetupProgress({ step }: { step: number }) {
  return (
    <ol aria-label="Domain setup progress" className="mb-6 grid grid-cols-3 gap-2">
      {["Address", "Verify", "Connect"].map((label, index) => (
        <li
          key={label}
          aria-current={step === index ? "step" : undefined}
          className={`flex items-center gap-1.5 border-t-2 pt-3 text-xs font-medium sm:text-sm ${index < step ? "border-success text-success" : index === step ? "border-accent text-accent" : "border-line text-muted-foreground"}`}
        >
          {index < step ? <Check size={15} aria-label="Complete" /> : index + 1} {label}
        </li>
      ))}
    </ol>
  );
}
