import { requestSession } from "@/lib/server/account/request-session";
import SettingsForm from "./form";
import { redirect } from "next/navigation";
import { accountName } from "@/lib/server/account/name";

export default async function SettingsPage() {
  const session = await requestSession();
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
