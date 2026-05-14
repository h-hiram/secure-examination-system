"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import { monitoringMessage } from "@/lib/monitoringText";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";

type AuditLog = {
  id: number;
  event_type: string;
  details: string;
  created_at: string;
  student?: { full_name: string; registration_number: string };
  exam?: { id: number; title: string; unit_code: string; exam_code: string };
};

export default function AdminAuditLogsPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<AuditLog[]>([]);
  const [fetching, setFetching] = useState(true);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [perPage, setPerPage] = useState(50);

  useEffect(() => {
    if (!user) return;
    setFetching(true);
    api<{ items: AuditLog[]; pages: number }>(`/system/audit-logs?page=${page}&per_page=${perPage}`)
      .then((data) => {
        setItems(data.items);
        setPages(data.pages);
      })
      .catch(() => {})
      .finally(() => setFetching(false));
  }, [user, page, perPage]);

  if (authLoading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!user || user.role !== "system_admin") return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <header style={{ marginBottom: "2rem" }}>
          <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>Audit Logs</h1>
          <p style={{ color: "var(--muted-foreground)" }}>Comprehensive history of all proctoring events and violations.</p>
        </header>

        <Card>
          <CardContent style={{ padding: "1.5rem" }}>
            <div style={{ display: "flex", gap: "1rem", marginBottom: "2rem", alignItems: "center" }}>
              <select value={perPage} onChange={(e) => { setPerPage(Number(e.target.value)); setPage(1); }} style={{ padding: "0.5rem", borderRadius: "8px", border: "1px solid var(--border)" }}>
                <option value={20}>20 per page</option>
                <option value={50}>50 per page</option>
                <option value={100}>100 per page</option>
              </select>
              <div style={{ marginLeft: "auto" }}>
                <Link href="/admin/alerts" className="btn btn-secondary">View Alerts</Link>
              </div>
            </div>

            {fetching ? (
              <div style={{ color: "var(--muted-foreground)" }}>Loading...</div>
            ) : items.length === 0 ? (
              <div style={{ color: "var(--muted-foreground)" }}>No logs found.</div>
            ) : (
              <div className="table-container" style={{ border: "none" }}>
                <table style={{ borderCollapse: "separate", borderSpacing: 0 }}>
                  <thead>
                    <tr>
                      <th style={{ background: "var(--accent)", color: "var(--muted-foreground)", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", padding: "1rem 1.25rem" }}>Time</th>
                      <th style={{ background: "var(--accent)", color: "var(--muted-foreground)", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", padding: "1rem 1.25rem" }}>Event</th>
                      <th style={{ background: "var(--accent)", color: "var(--muted-foreground)", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", padding: "1rem 1.25rem" }}>Candidate</th>
                      <th style={{ background: "var(--accent)", color: "var(--muted-foreground)", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", padding: "1rem 1.25rem" }}>Exam</th>
                      <th style={{ background: "var(--accent)", color: "var(--muted-foreground)", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", padding: "1rem 1.25rem", textAlign: "right" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody style={{ background: "white" }}>
                    {items.map((it) => (
                      <tr key={it.id} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "1rem 1.25rem", whiteSpace: "nowrap" }}>{it.created_at ? formatInKenya(it.created_at) : "-"}</td>
                        <td style={{ padding: "1rem 1.25rem" }}>
                          <div style={{ fontWeight: 800 }}>{monitoringMessage(it.event_type)}</div>
                          {it.details && <div style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)" }}>{it.details}</div>}
                        </td>
                        <td style={{ padding: "1rem 1.25rem" }}>
                          <div style={{ fontWeight: 700 }}>{it.student?.full_name || "-"}</div>
                          <div style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)" }}>{it.student?.registration_number || "-"}</div>
                        </td>
                        <td style={{ padding: "1rem 1.25rem" }}>
                          <div style={{ fontWeight: 700 }}>{it.exam?.title || "-"}</div>
                          <div style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)" }}>{it.exam?.unit_code} • {it.exam?.exam_code}</div>
                        </td>
                        <td style={{ padding: "1rem 1.25rem", textAlign: "right" }}>
                          <Link href={`/exam-admin/${it.exam?.id || ""}/attempts`} className="btn btn-secondary" style={{ pointerEvents: it.exam?.id ? "auto" : "none", opacity: it.exam?.id ? 1 : 0.5 }}>
                            Attempts
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {pages > 1 && (
              <div style={{ display: "flex", justifyContent: "center", gap: "0.5rem", marginTop: "1rem" }}>
                <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                  Prev
                </Button>
                <div style={{ fontSize: "0.875rem", color: "var(--muted-foreground)", padding: "0.45rem 0.75rem" }}>
                  Page {page} of {pages}
                </div>
                <Button variant="secondary" size="sm" onClick={() => setPage((p) => Math.min(pages, p + 1))} disabled={page >= pages}>
                  Next
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
