import templates from "./generated-templates.json";

const codePlaceholder = "LINKEH_VERIFICATION_CODE_PLACEHOLDER";
const urlPlaceholder = "https://email-placeholder.invalid/recovery#LINKEH_RECOVERY_TOKEN";

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return "&#x27;";
    }
  });
}

export function renderVerificationEmail(code: string) {
  return templates.verification.replaceAll(codePlaceholder, () => escapeHtml(code));
}

export function renderRecoveryEmail(url: string) {
  return templates.recovery.replaceAll(urlPlaceholder, () => escapeHtml(url));
}
