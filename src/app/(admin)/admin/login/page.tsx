"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getApiClient, PetalsApiError } from "@/services/api";
import { SEED_STAFF_USERS } from "@/services/mocks/fixtures/admin.fixtures";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("owner@petalsandcompany.in");
  const [password, setPassword] = useState("AtelierMfa#2026");
  const [totpCode, setTotpCode] = useState("482910");
  const [error, setError] = useState<{ code: string; message: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const staff = await getApiClient().admin.loginStaff({
        email,
        password,
        totp_code: totpCode,
      });
      router.push(
        staff.role === "OWNER"
          ? "/admin/owner/finance"
          : "/admin/employee/inventory"
      );
    } catch (err) {
      if (err instanceof PetalsApiError) {
        setError({ code: err.code, message: err.message });
      } else {
        setError({
          code: "LOGIN_ERROR",
          message: "Unable to authenticate staff account.",
        });
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 md:px-8">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="rounded-md border border-border-hairline bg-surface-elevated p-6 shadow-card-hover lg:col-span-6">
          <p className="text-xs font-semibold tracking-widest uppercase text-brand-teal-link">
            Isolated Staff Auth • aud: petals-admin
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold text-ink-heading">
            Admin Portal Sign-In
          </h1>
          <p className="mt-2 text-sm text-ink-body">
            Login requires Email, Password, 6-digit TOTP MFA,{" "}
            <code className="font-mono text-xs">
              approval_status === &apos;APPROVED&apos;
            </code>
            , and <code className="font-mono text-xs">is_active === true</code>.
          </p>

          <form onSubmit={handleLogin} className="mt-6 flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink-heading">
              <span>Staff Email</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm font-normal text-ink-body"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink-heading">
              <span>Password</span>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm font-normal text-ink-body"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-semibold text-ink-heading">
              <span>6-Digit TOTP MFA Code</span>
              <input
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                required
                value={totpCode}
                onChange={(e) => setTotpCode(e.target.value)}
                className="price-tabular min-h-11 rounded-sm border border-border-input bg-surface-elevated px-3 text-sm font-normal text-ink-body"
              />
            </label>

            {error && (
              <div
                role="alert"
                className="rounded-sm border border-semantic-error/30 bg-semantic-error-bg p-3.5 text-sm text-semantic-error"
              >
                <p className="font-semibold">Access Blocked ({error.code})</p>
                <p className="mt-1 text-xs">{error.message}</p>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 inline-flex min-h-12 items-center justify-center rounded-sm bg-cta-primary px-6 text-sm font-semibold text-ink-inverse transition-colors duration-150 hover:bg-cta-hover disabled:opacity-60"
            >
              {submitting ? "Verifying MFA & Approval..." : "Sign In to Admin"}
            </button>
          </form>
        </section>

        <aside className="rounded-md border border-border-hairline bg-surface-card p-6 lg:col-span-6">
          <h2 className="font-display text-xl font-semibold text-ink-heading">
            Stage A QA Staff Accounts
          </h2>
          <p className="mt-1 text-xs text-ink-muted">
            Select any seeded staff account to test Owner RBAC, Approved
            Employee direct-publish toggles, or the PENDING_APPROVAL / SUSPENDED
            login block.
          </p>

          <ul className="mt-4 flex flex-col gap-3">
            {SEED_STAFF_USERS.map((account) => {
              const badgeClass =
                account.approval_status === "APPROVED" && account.is_active
                  ? "bg-semantic-success-bg text-semantic-success"
                  : account.approval_status === "PENDING_APPROVAL"
                    ? "bg-semantic-cliff-bg text-semantic-warning-ink"
                    : "bg-semantic-error-bg text-semantic-error";

              return (
                <li
                  key={account.id}
                  className="flex flex-col gap-2 rounded-sm border border-border-hairline bg-surface-elevated p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-ink-heading">
                        {account.full_name}
                      </p>
                      <p className="font-mono text-xs text-ink-muted">
                        {account.email}
                      </p>
                    </div>
                    <span
                      className={`rounded-pill px-2.5 py-1 text-xs font-semibold ${badgeClass}`}
                    >
                      {account.role} • {account.approval_status}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEmail(account.email);
                      setError(null);
                    }}
                    className="inline-flex min-h-11 w-fit items-center rounded-sm border border-brand-anchor px-3 text-xs font-semibold text-brand-anchor hover:bg-surface-card"
                  >
                    Use {account.role === "OWNER" ? "Owner" : account.full_name.split(" ")[0]} Credentials
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>
      </div>
    </main>
  );
}
