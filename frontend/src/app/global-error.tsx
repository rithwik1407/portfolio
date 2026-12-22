"use client";

export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#08090d", color: "#f8fafc", fontFamily: "system-ui", padding: "20vh 10vw" }}>
        <title>DevVerse didn&apos;t load</title>
        <h1>The site didn&apos;t load</h1>
        <p>Something failed while starting the page.</p>
        <button type="button" onClick={() => retry()} style={{ padding: "0.7rem 1.4rem", font: "inherit" }}>Try again</button>
      </body>
    </html>
  );
}
