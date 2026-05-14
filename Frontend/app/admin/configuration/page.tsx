"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

type SystemSettings = {
  warning_threshold: number;
  results_release_delay_minutes: number;
  instructions: string[];
  consent_notice: string;
};

export default function AdminConfigurationPage() {
  const { user, loading: authLoading } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [instText, setInstText] = useState("");

  useEffect(() => {
    if (!user || user.role !== "system_admin") return;
    setLoading(true);
    fetchSystemSettings()
      .then((data) => {
        setSettings(data);
        setInstText(data.instructions.join("\n"));
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!user || user.role !== "system_admin") return <div className="main-content">Access denied.</div>;

  const onSave = async () => {
    if (!settings) return;
    setSaving(true);
    try {
      const payload = {
        ...settings,
        instructions: instText.split("\n").map(s => s.trim()).filter(Boolean)
      };
      await updateSystemSettings(payload);
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <header style={{ marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>System Configuration</h1>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>
            Manage system-wide security rules and results release behavior.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Integrity rule settings</CardTitle>
            <CardDescription>These settings apply across the entire system.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading || !settings ? (
              <div style={{ color: "var(--muted-foreground)" }}>Loading settings…</div>
            ) : (
              <div style={{ display: "grid", gap: "1.25rem" }}>
                <div style={{ display: "grid", gap: "0.5rem" }}>
                  <label style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                    Warning threshold (lockout after N violations)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    value={settings.warning_threshold}
                    onChange={(e) =>
                      setSettings((s) => (s ? { ...s, warning_threshold: Math.max(1, Number(e.target.value || 1)) } : s))
                    }
                  />
                </div>

                <div style={{ display: "grid", gap: "0.5rem" }}>
                  <label style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                    Results release delay (minutes)
                  </label>
                  <Input
                    type="number"
                    min={0}
                    value={settings.results_release_delay_minutes}
                    onChange={(e) =>
                      setSettings((s) => (s ? { ...s, results_release_delay_minutes: Math.max(0, Number(e.target.value || 0)) } : s))
                    }
                  />
                </div>

                <div style={{ display: "grid", gap: "0.5rem" }}>
                  <label style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                    Examination Instructions (One per line)
                  </label>
                  <textarea
                    rows={8}
                    style={{ width: "100%", padding: "0.75rem", borderRadius: "var(--radius)", border: "1px solid var(--border)", fontSize: "0.875rem" }}
                    value={instText}
                    onChange={(e) => setInstText(e.target.value)}
                  />
                </div>

                <div style={{ display: "grid", gap: "0.5rem" }}>
                  <label style={{ fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)" }}>
                    Consent Notice (Displayed below instructions)
                  </label>
                  <Input
                    value={settings.consent_notice}
                    onChange={(e) =>
                      setSettings((s) => (s ? { ...s, consent_notice: e.target.value } : s))
                    }
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button onClick={onSave} loading={saving}>
                    Save changes
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

async function fetchSystemSettings(): Promise<SystemSettings> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "");
  const res = await fetch(base + "/api/system/settings", {
    headers: token ? { Authorization: "Bearer " + token } : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || "Failed to load settings");
  return data as SystemSettings;
}

async function updateSystemSettings(payload: SystemSettings): Promise<void> {
  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const base = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000").replace(/\/$/, "");
  const res = await fetch(base + "/api/system/settings", {
    method: "PUT",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error || "Failed to save settings");
}

