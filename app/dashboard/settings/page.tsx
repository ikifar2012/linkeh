import SettingsForm from "./form";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/server/auth";
import { accountName } from "@/lib/server/account/name";

export default async function SettingsPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login?next=/dashboard/settings");
  const name = await accountName(session.user.id);
  return (
    <SettingsForm
      userId={session.user.id}
      currentSessionId={session.session.id}
      firstName={name?.firstName ?? ""}
      lastName={name?.lastName ?? ""}
    />
  );
}
