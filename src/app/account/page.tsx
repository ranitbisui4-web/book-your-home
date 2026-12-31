"use client";

import React, { useState } from "react";
import { UserCircle2, LogOut, Download, Trash2, Bell, ShieldCheck, AlertTriangle } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { Badge, Button, Card, FormField, Input } from "@/components/ui/primitives";

export default function AccountPage() {
  const {
    user,
    availableDemoUsers,
    demoAuthEnabled,
    supabaseAuthEnabled,
    switchDemoUser,
    logout,
    refresh
  } = useAuth();
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [isAdultConfirmed, setIsAdultConfirmed] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [requestOwnerRole, setRequestOwnerRole] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleLogin = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const out = (await res.json()) as { error?: string };
      if (res.ok) {
        setFeedback({ ok: true, text: "Signed in securely." });
        setPassword("");
        await refresh();
      } else {
        setFeedback({ ok: false, text: out.error ?? "Sign-in failed." });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignup = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          email,
          password,
          phone,
          isAdultConfirmed,
          consentConfirmed,
          requestOwnerRole,
          provider: "email"
        })
      });
      const out = (await res.json()) as { error?: string; requiresEmailConfirmation?: boolean };
      if (res.ok) {
        setFeedback({
          ok: true,
          text: out.requiresEmailConfirmation
            ? "Account created! Please confirm your email address to sign in."
            : "Account created! Your session is now active."
        });
        setPassword("");
        await refresh();
      } else {
        setFeedback({ ok: false, text: out.error ?? "Signup failed." });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleOAuth = async () => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/auth/oauth/google", { method: "POST" });
      const out = (await res.json()) as { url?: string; error?: string };
      if (res.ok && out.url) {
        window.location.href = out.url;
      } else {
        setFeedback({ ok: false, text: out.error ?? "Google sign-in is unavailable." });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const toggleAlert = async (field: "emailAlerts" | "pushAlerts", val: boolean) => {
    const res = await fetch("/api/auth/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ [field]: val })
    });
    if (res.ok) {
      setFeedback({ ok: true, text: "Notification preferences saved." });
      await refresh();
    }
  };

  const exportData = async () => {
    const res = await fetch("/api/auth/export");
    if (!res.ok) return;
    const blob = new Blob([JSON.stringify(await res.json(), null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "campusnest-my-data.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const deleteAccount = async () => {
    const res = await fetch("/api/auth/delete", { method: "DELETE" });
    if (res.ok) {
      setFeedback({ ok: true, text: "Account deleted under DPDP deletion right." });
      await refresh();
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink">Account &amp; Security</h1>
        <p className="text-sm text-muted">
          Accounts are strictly for users aged 18+. One person can hold multiple roles assigned securely by administrators.
        </p>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-card border p-3 text-sm font-medium ${
            feedback.ok
              ? "border-success/30 bg-success-soft text-success"
              : "border-danger/30 bg-danger-soft text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {!supabaseAuthEnabled && (
        <div className="flex items-start gap-2.5 rounded-card border border-warning/40 bg-warning-soft p-3 text-xs text-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden="true" />
          <p>
            <strong>Supabase Auth is not configured yet.</strong> Sign-in and Google OAuth require{" "}
            <code className="rounded bg-canvas px-1 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code className="rounded bg-canvas px-1 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
            in your environment. Demo role switching is disabled in production.
          </p>
        </div>
      )}

      {/* Demo Role Switcher — ONLY rendered when explicitly enabled in non-production dev */}
      {demoAuthEnabled && availableDemoUsers.length > 0 && (
        <Card className="space-y-3 border-primary/30 bg-primary-soft/40">
          <h2 className="text-sm font-bold text-ink">
            Local Dev Role Switcher (disabled in production)
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {availableDemoUsers.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={() => void switchDemoUser(u.id)}
                className={`flex flex-col items-start rounded-control border p-3 text-left text-xs transition ${
                  user?.id === u.id
                    ? "border-primary bg-surface ring-2 ring-primary/20"
                    : "border-border bg-surface hover:border-primary/40"
                }`}
              >
                <strong className="text-sm text-ink">{u.fullName}</strong>
                <span className="text-muted">{u.roles.join(", ")}</span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {user ? (
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4">
            <div className="flex items-center gap-3">
              <UserCircle2 className="h-10 w-10 text-primary" aria-hidden="true" />
              <div className="min-w-0">
                <h2 className="truncate text-lg font-bold text-ink">{user.fullName}</h2>
                <p className="truncate text-xs text-muted">
                  {user.email} {user.phone ? `· ${user.phone}` : ""}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {user.roles.map((r) => (
                <Badge key={r} tone="primary" className="capitalize">
                  {r.replace("_", " ")}
                </Badge>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              <Button variant="secondary" size="sm" onClick={() => void exportData()}>
                <Download className="h-4 w-4" aria-hidden="true" />
                Export my data (DPDP)
              </Button>
              <Button variant="ghost" size="sm" onClick={() => void logout()}>
                <LogOut className="h-4 w-4" aria-hidden="true" />
                Sign out
              </Button>
            </div>
          </Card>

          <Card className="space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-ink">
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
              Notification preferences
            </h2>
            <p className="text-xs text-muted">
              CampusNest sends only the email and push alerts you choose.
            </p>
            <label className="flex min-h-[44px] items-center justify-between rounded-control border border-border px-3 text-sm">
              <span>Email alerts (Resend)</span>
              <input
                type="checkbox"
                checked={user.emailAlerts}
                onChange={(e) => void toggleAlert("emailAlerts", e.target.checked)}
              />
            </label>
            <label className="flex min-h-[44px] items-center justify-between rounded-control border border-border px-3 text-sm">
              <span>Web push alerts (Firebase)</span>
              <input
                type="checkbox"
                checked={user.pushAlerts}
                onChange={(e) => void toggleAlert("pushAlerts", e.target.checked)}
              />
            </label>
            <Button variant="danger" size="sm" onClick={() => void deleteAccount()}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Delete account &amp; data
            </Button>
          </Card>
        </div>
      ) : (
        <Card className="space-y-5">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" />
              <h2 className="text-base font-bold text-ink">
                {authMode === "signin" ? "Sign in to CampusNest" : "Create your CampusNest account"}
              </h2>
            </div>
            <div className="flex gap-1 rounded-control border border-border bg-surface p-1">
              <button
                type="button"
                onClick={() => setAuthMode("signin")}
                className={`rounded-control px-3 py-1.5 text-xs font-medium ${
                  authMode === "signin" ? "bg-primary text-white" : "text-ink"
                }`}
              >
                Sign in
              </button>
              <button
                type="button"
                onClick={() => setAuthMode("signup")}
                className={`rounded-control px-3 py-1.5 text-xs font-medium ${
                  authMode === "signup" ? "bg-primary text-white" : "text-ink"
                }`}
              >
                Sign up
              </button>
            </div>
          </div>

          {authMode === "signin" ? (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void handleLogin();
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField id="si-email" label="Email">
                  <Input
                    id="si-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </FormField>
                <FormField id="si-password" label="Password">
                  <Input
                    id="si-password"
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Signing in..." : "Sign in with Email"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => void handleGoogleOAuth()}
                >
                  Continue with Google
                </Button>
              </div>
            </form>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                void handleSignup();
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField id="su-name" label="Full real name">
                  <Input
                    id="su-name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </FormField>
                <FormField id="su-phone" label="Phone number">
                  <Input
                    id="su-phone"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                  />
                </FormField>
                <FormField id="su-email" label="Email">
                  <Input
                    id="su-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </FormField>
                <FormField id="su-password" label="Password (min. 8 characters)">
                  <Input
                    id="su-password"
                    type="password"
                    required
                    minLength={8}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="space-y-2 text-xs text-ink">
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={isAdultConfirmed}
                    onChange={(e) => setIsAdultConfirmed(e.target.checked)}
                  />
                  I confirm I am 18 years of age or older (required).
                </label>
                <label className="flex items-center gap-2 font-medium">
                  <input
                    type="checkbox"
                    checked={consentConfirmed}
                    onChange={(e) => setConsentConfirmed(e.target.checked)}
                  />
                  I consent to CampusNest storing my account data per the DPDP privacy rules.
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={requestOwnerRole}
                    onChange={(e) => setRequestOwnerRole(e.target.checked)}
                  />
                  Also enable Owner role (multiple roles allowed)
                </label>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button type="submit" disabled={submitting}>
                  {submitting ? "Creating account..." : "Create account"}
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={submitting}
                  onClick={() => void handleGoogleOAuth()}
                >
                  Continue with Google
                </Button>
              </div>
            </form>
          )}
        </Card>
      )}
    </div>
  );
}
