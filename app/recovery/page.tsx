import { RecoveryForm } from "./recovery-form";

export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};

export default function RecoveryPage() {
  return <RecoveryForm />;
}
