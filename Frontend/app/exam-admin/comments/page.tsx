"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { api, Exam } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";

type ExamRow = Exam & {
  total_attempts_count?: number;
  pending_grading_count?: number;
};

export default function ExamAdminCommentsPage() {
  const { user, loading } = useAuth();
  const [exams, setExams] = useState<ExamRow[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const isAuthorized = !!user && user.role === "exam_admin";

  useEffect(() => {
    if (loading || !isAuthorized) return;
    setLoadingData(true);
    // Backend already returns stats for exam_admin, no N+1 needed
    api<{ items: ExamRow[] }>("/exams?per_page=100")
      .then((res) => setExams(res.items || []))
      .catch(() => {})
      .finally(() => setLoadingData(false));
  }, [loading, isAuthorized]);

  if (loading) return <DashboardLayout><div style={{ padding: "2rem" }}>Loading…</div></DashboardLayout>;
  if (!isAuthorized) return <div className="main-content">Access denied.</div>;

  // Only show exams that have ended (completed), have attempts, and may have feedback to give
  const withAttempts = exams
    .filter((e) => (e.total_attempts_count ?? 0) > 0)
    .sort((a, b) => (b.pending_grading_count ?? 0) - (a.pending_grading_count ?? 0));

  return (
    <DashboardLayout>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <header style={{ marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>Exam Feedback</h1>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>
            Provide written feedback for candidates. Open an exam's attempts to add comments per answer.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Feedback Queue</CardTitle>
            <CardDescription>
              Exams with submitted attempts that may need feedback.
              {withAttempts.length > 0 && ` ${withAttempts.filter((e) => (e.pending_grading_count ?? 0) > 0).length} exam(s) have pending reviews.`}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loadingData ? (
              <div style={{ color: "var(--muted-foreground)", padding: "2rem" }}>Loading exams…</div>
            ) : withAttempts.length === 0 ? (
              <div style={{ color: "var(--muted-foreground)", padding: "3rem", textAlign: "center" }}>
                <div style={{ fontSize: "1.125rem", fontWeight: 700, marginBottom: "0.5rem" }}>No attempts yet</div>
                <p>Student attempts will appear here once exams have been taken.</p>
              </div>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {withAttempts.map((exam) => (
                  <div
                    key={exam.id}
                    className="card"
                    style={{
                      padding: "1rem 1.25rem",
                      borderLeft: (exam.pending_grading_count ?? 0) > 0 ? "4px solid var(--warning)" : "1px solid var(--border)",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
                          <span style={{ fontWeight: 900 }}>{exam.title}</span>
                          {(exam.pending_grading_count ?? 0) > 0 && (
                            <Badge variant="warning" style={{ fontSize: "0.65rem" }}>
                              {exam.pending_grading_count} NEEDS FEEDBACK
                            </Badge>
                          )}
                          {exam.status === "active" && <Badge variant="success" style={{ fontSize: "0.65rem" }}>LIVE</Badge>}
                        </div>
                        <div style={{ color: "var(--muted-foreground)", fontSize: "0.8125rem", marginTop: "0.25rem" }}>
                          {exam.unit_code} • {exam.exam_code} •{" "}
                          {exam.status === "active" ? "In progress" : `Conducted ${formatInKenya(exam.start_at)}`}{" "}
                          • {exam.total_attempts_count} attempt(s)
                        </div>
                      </div>
                      <Link
                        href={`/exam-admin/${exam.id}/attempts`}
                        className="btn btn-secondary"
                        style={{ flexShrink: 0, fontWeight: (exam.pending_grading_count ?? 0) > 0 ? 800 : 600 }}
                      >
                        Open Attempts
                      </Link>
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
