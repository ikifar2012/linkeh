import { writeFile } from "node:fs/promises";
import {
  renderRecoveryEmail,
  renderVerificationEmail,
} from "../lib/server/recovery/emails/templates";

const codePlaceholder = "LINKEH_VERIFICATION_CODE_PLACEHOLDER";
const urlPlaceholder = "https://email-placeholder.invalid/recovery#LINKEH_RECOVERY_TOKEN";
const verification = await renderVerificationEmail(codePlaceholder);
const recovery = await renderRecoveryEmail(urlPlaceholder);
if (!verification.includes(codePlaceholder) || recovery.split(urlPlaceholder).length !== 3) {
  throw new Error("Recovery email placeholders are missing or unexpected.");
}
const output = `${JSON.stringify({ verification, recovery }, null, 2)}\n`;
await writeFile(
  new URL("../lib/server/recovery/emails/generated-templates.json", import.meta.url),
  output,
);
