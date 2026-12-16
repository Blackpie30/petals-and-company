"use client";

import "./tokens.css";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-canvas px-4 text-ink-body">
        <main className="flex max-w-md flex-col items-center gap-4 rounded-md border border-border-hairline bg-surface-card p-8 text-center">
          <h1 className="font-serif text-2xl font-semibold text-ink-heading">
            Something went wrong
          </h1>
          <p className="text-sm text-ink-muted">
            We could not complete your request. Please try again.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex min-h-11 items-center justify-center rounded-sm bg-cta-primary px-6 py-3 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover"
          >
            Try Again
          </button>
        </main>
      </body>
    </html>
  );
}
