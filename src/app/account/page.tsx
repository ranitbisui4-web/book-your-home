"use client";

import React, { useState } from "react";
import { UserCircle2, LogOut, Download, Trash2, Bell } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { Badge, Button, Card, FormField, Input } from "@/components/ui/primitives";

export default function AccountPage() {
  const { user, availableDemoUsers, switchDemoUser, logout, refresh } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [isAdultConfirmed, setIsAdultConfirmed] = useState(false);
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [requestOwnerRole, setRequestOwnerRole] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleSignup = async (provider: "email" | "google") => {
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName: fullName || (provider === "google" ? "Google Student" : ""),
        email: email || (provider === "google" ? "student.google@campusnest.in" : ""),
        phone: phone || "9830099999",
        isAdultConfirmed,
        consentConfirmed,
        requestOwnerRole,
        provider
      })
    });
    const out = (await res.json()) as { error?: string };
    if (res.ok) {
      setFeedback({ ok: true, text: "Signed in! Your account session is active." });
      await refresh();
    } else {
      setFeedback({ ok: false, text: out.error ?? "Signup failed." });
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
        <h1 className="text-2xl font-bold text-ink">Account & Role Switcher</h1>
        <p className="text-sm text-muted">
          Accounts are strictly for users aged 18+. One person can hold multiple roles (e.g. student + owner).
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-card border p-3 text-sm font-medium ${
            feedback.ok
              ? "border-success/30 bg-success-soft text-success"
              : "border-danger/30 bg-danger-soft text-danger"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Quick Role Switcher for Demo / Evaluation */}
      <Card className="space-y-3 border-primary/30 bg-primary-soft/40">
        <h2 className="text-sm font-bold text-ink">Quick switch demo profile (test all 5 roles)</h2>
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

      {user ? (
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="space-y-4">
            <div className="flex items-center gap-3">
              <UserCircle2 className="h-10 w-10 text-primary" aria-hidden="true" />
              <div>
                <h2 className="text-lg font-bold text-ink">{user.fullName}</h2>
                <p className="text-xs text-muted">{user.email} · {user.phone}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {user.roles.map((r) => (
                <Badge key={r} tone="primary" className="capitalize">{r.replace("_", " ")}</Badge>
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
            <p className="text-xs text-muted">CampusNest sends only the email and push alerts you choose.</p>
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
              Delete account & data
            </Button>
          </Card>
        </div>
      ) : (
        <Card className="space-y-4">
          <h2 className="text-base font-bold text-ink">Create account or sign in</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <FormField id="su-name" label="Full real name">
              <Input id="su-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </FormField>
            <FormField id="su-email" label="Email">
              <Input id="su-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </FormField>
            <FormField id="su-phone" label="Phone">
              <Input id="su-phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </FormField>
          </div>
          <div className="space-y-2 text-xs text-ink">
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={isAdultConfirmed} onChange={(e) => setIsAdultConfirmed(e.target.checked)} />
              I confirm I am 18 years of age or older (required).
            </label>
            <label className="flex items-center gap-2 font-medium">
              <input type="checkbox" checked={consentConfirmed} onChange={(e) => setConsentConfirmed(e.target.checked)} />
              I consent to CampusNest storing my account data per the DPDP privacy rules.
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={requestOwnerRole} onChange={(e) => setRequestOwnerRole(e.target.checked)} />
              Also enable Owner role (multiple roles allowed)
            </label>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => void handleSignup("email")}>Sign up with Email</Button>
            <Button variant="secondary" onClick={() => void handleSignup("google")}>Continue with Google</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
