"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { api } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import { monitoringMessage } from "@/lib/monitoringText";

export default function AdminAlertsPage() {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<any[]>([]);
  const [fetching, setFetching] = useState(true);

  const isAuthorized = !!user && user.role === "system_admin";

  useEffect(() => {
    if (loading || !isAuthorized) return;
    setFetching(true);
    api<{ items: any[] }>("/system/alerts?limit=40")
      .then((res) => setItems(res.items || []))
      .finally(() => setFetching(false));
  }, [loading, isAuthorized]);

  if (loading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!isAuthorized) return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <header style={{ marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>Alerts</h1>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>
            High-signal integrity alerts and operational warnings.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Alerts feed</CardTitle>
            <CardDescription>Recent severe integrity events and lockouts.</CardDescription>
          </CardHeader>
          <CardContent>
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "1rem" }}>
              <Link href="/admin/audit-logs" className="btn btn-secondary">Open Audit Logs</Link>
            </div>

            {fetching ? (
              <div style={{ color: "var(--muted-foreground)" }}>Loading…</div>
            ) : items.length === 0 ? (
              <div style={{ color: "var(--muted-foreground)" }}>No alerts right now.</div>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {items.map((it, idx) => (
                  <div key={idx} className="card" style={{ padding: "1rem 1.25rem", borderLeft: "4px solid var(--warning)" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "flex-start" }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 900 }}>
                          {it.type === "attempt_locked" ? "Attempt locked" : "Integrity event"}{" "}
                          <span style={{ color: "var(--muted-foreground)", fontWeight: 700, marginLeft: "0.5rem" }}>
                            {it.event_type ? monitoringMessage(it.event_type) : ""}
                          </span>
                        </div>
                        <div style={{ marginTop: "0.35rem", color: "var(--muted-foreground)" }}>
                          {it.message || it.details || "-"}
                        </div>
                        <div style={{ marginTop: "0.5rem", fontSize: "0.8125rem", color: "var(--muted-foreground)" }}>
                          Candidate: <strong>{it.student?.full_name || "-"}</strong> {it.student?.registration_number ? `(${it.student.registration_number})` : ""} •{" "}
                          Exam: <strong>{it.exam?.title || "-"}</strong> {it.exam?.exam_code ? `(${it.exam.exam_code})` : ""}
                        </div>
                      </div>
                      <div style={{ textAlign: "right", whiteSpace: "nowrap", fontSize: "0.8125rem", color: "var(--muted-foreground)" }}>
                        {it.created_at ? formatInKenya(it.created_at) : "-"}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

