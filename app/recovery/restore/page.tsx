import { RestorePasskey } from "./restore-passkey";

export const metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer" as const,
};
export default function RestorePage() {
  return <RestorePasskey />;
}
