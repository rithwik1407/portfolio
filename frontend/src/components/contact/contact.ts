export type ContactFields = { name: string; email: string; message: string };
export type FieldErrors = Partial<Record<keyof ContactFields, string>>;

export function validate({ name, email, message }: ContactFields): FieldErrors {
  const errors: FieldErrors = {};
  if (!name.trim()) errors.name = "Enter your name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = "Enter an email address like name@company.com.";
  if (message.trim().length < 10) errors.message = "Write at least a sentence.";
  return errors;
}

export function buildMessage(to: string, { name, email, message }: ContactFields) {
  const subject = `Portfolio message from ${name.trim().replace(/\s+/g, " ")}`;
  const text = `${message.trim()}\n\n${name.trim()}\n${email.trim()}`;
  return { text, href: `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}` };
}
