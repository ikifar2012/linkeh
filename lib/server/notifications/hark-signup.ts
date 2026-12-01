export type HarkSignupMessage = {
  type: "linkeh.user.signup";
  payload: { userId: string; name: string };
};

export function createHarkSignupNotification(
  signup: HarkSignupMessage["payload"],
  appUrl: string,
) {
  const name = signup.name.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ").trim();
  const accountUrl = new URL(`/dashboard/admin/${encodeURIComponent(signup.userId)}`, appUrl);
  return {
    body: [`New Linkeh signup: ${name || "New creator"}`, `Account: ${accountUrl.href}`].join("\n"),
    idempotencyKey: `linkeh-signup-${signup.userId}`,
  };
}
