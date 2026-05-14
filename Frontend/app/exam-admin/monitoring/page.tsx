"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api, Exam } from "@/lib/api";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import Link from "next/link";

export default function LiveMonitoringPage() {
  const { user, loading: authLoading } = useAuth();
  const { showAlert } = useAlert();
  const [activeExams, setActiveExams] = useState<Exam[]>([]);
  const [allExams, setAllExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || user.role !== "exam_admin") return;
    setLoading(true);
    // Backend already includes stats for exam_admin role
    api<{ items: Exam[] }>("/exams?per_page=100")
      .then((res) => {
        const items = res.items || [];
        setAllExams(items);
        setActiveExams(items.filter((e) => e.status === "active"));
      })
      .catch(() => showAlert("Failed to load exams.", "error"))
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading) return <DashboardLayout><div style={{ padding: "2rem" }}>Loading...</div></DashboardLayout>;
  if (!user || user.role !== "exam_admin") return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <header style={{ marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>Live Exam Monitoring</h1>
        <p style={{ color: "var(--muted-foreground)" }}>
          Real-time integrity tracking for ongoing examination sessions.
          {!loading && ` Showing ${activeExams.length} active of ${allExams.length} total.`}
        </p>
      </header>

      <div style={{ display: "grid", gap: "1.5rem" }}>
        {loading ? (
          <div style={{ padding: "3rem", textAlign: "center", color: "var(--muted-foreground)" }}>
            <div style={{ fontSize: "1.25rem", fontWeight: 600, marginBottom: "0.5rem" }}>Scanning for active sessions…</div>
          </div>
        ) : activeExams.length === 0 ? (
          <Card>
            <CardContent>
              <div style={{ padding: "4rem 2rem", textAlign: "center" }}>
                <div style={{ width: "64px", height: "64px", borderRadius: "50%", background: "var(--accent)", color: "var(--muted-foreground)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" />
                  </svg>
                </div>
                <h3 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem" }}>No Active Sessions</h3>
                <p style={{ color: "var(--muted-foreground)" }}>There are no examinations currently in progress.</p>
                {allExams.length > 0 && (
                  <p style={{ color: "var(--muted-foreground)", fontSize: "0.875rem", marginTop: "0.75rem" }}>
                    You have {allExams.length} exam(s). Check{" "}
                    <Link href="/exam-admin/exams" style={{ color: "var(--primary)" }}>Manage Exams</Link> for schedule.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          activeExams.map((exam) => (
            <Card key={exam.id} style={{ borderLeft: "4px solid var(--success)" }}>
              <CardContent>
                <div style={{ padding: "1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: "1rem", marginBottom: "0.5rem" }}>
                      <Badge variant="success">LIVE NOW</Badge>
                      <h3 style={{ fontSize: "1.125rem", fontWeight: 700 }}>{exam.title}</h3>
                    </div>
                    <div style={{ display: "flex", gap: "1.5rem", fontSize: "0.875rem", color: "var(--muted-foreground)" }}>
                      <span>Code: <strong>{exam.exam_code}</strong></span>
                      <span>Unit: {exam.unit_code}</span>
                      {(exam.total_attempts_count ?? 0) > 0 && (
                        <span><strong>{exam.total_attempts_count}</strong> candidate(s) active</span>
                      )}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: "1rem" }}>
                    <Link href={`/exam-admin/${exam.id}/attempts`}>
                      <Button variant="outline">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: "0.5rem" }}>
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" />
                        </svg>
                        View Live Proctoring
                      </Button>
                    </Link>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </DashboardLayout>
  );
}
