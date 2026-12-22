"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { buildMessage, validate, type ContactFields, type FieldErrors } from "./contact";

const field = "mt-2 w-full rounded-2xl border border-line bg-surface px-4 py-3 text-base outline-none transition-colors focus:border-violet aria-invalid:border-note";

/** Prepares the message in the visitor's own email app, so it needs no server and stores nothing. */
export function ContactForm({ email }: { email: string }) {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [draft, setDraft] = useState<{ href: string; text: string } | null>(null);
  const [copied, setCopied] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as ContactFields;
    const found = validate(values);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) {
      form.querySelector<HTMLElement>(`[name="${first}"]`)?.focus();
      return;
    }
    const message = buildMessage(email, values);
    setDraft(message);
    setCopied(false);
    location.href = message.href;
  }

  const input = (name: keyof ContactFields, label: string, props: { type?: string; autoComplete?: string } = {}) => (
    <div>
      <label htmlFor={name} className="font-medium">{label}</label>
      {name === "message" ? (
        <textarea id={name} name={name} rows={6} maxLength={1500} className={field} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} />
      ) : (
        <input id={name} name={name} maxLength={120} className={field} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} {...props} />
      )}
      {errors[name] && <p id={`${name}-error`} className="mt-1.5 text-base text-note">{errors[name]}</p>}
    </div>
  );

  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        {input("name", "Your name", { autoComplete: "name" })}
        {input("email", "Your email", { type: "email", autoComplete: "email" })}
      </div>
      {input("message", "Message")}
      <Button type="submit">Open in your email app</Button>
      <div role="status">
        {draft && (
          <div className="glass rounded-2xl p-5 text-base">
            <p>Your email app should have opened with the message ready to send. If it didn&apos;t, copy the message and send it to <a className="link break-all" href={`mailto:${email}`}>{email}</a>.</p>
            <button type="button" className="link mt-3" onClick={() => navigator.clipboard.writeText(draft.text).then(() => setCopied(true), () => setCopied(false))}>
              {copied ? "Message copied" : "Copy message"}
            </button>
          </div>
        )}
      </div>
    </form>
  );
}
