// Keep personal data out of logs. Logs are copied to third-party log
// storage and kept far longer than the data they describe, so an email
// address should never appear there in full.

/** "john.doe@example.com" → "j***@example.com". Keeps the domain for debugging deliverability. */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return "";
  const at = email.lastIndexOf("@");
  if (at < 1) return "***";
  return `${email[0]}***${email.slice(at)}`;
}

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

/** Mask every email address found inside free text (log lines, audit details). */
export function redactEmails(text: string): string {
  return text.replace(EMAIL_RE, (m) => maskEmail(m));
}
