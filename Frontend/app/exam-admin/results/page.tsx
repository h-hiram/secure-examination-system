"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api, Exam } from "@/lib/api";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import Link from "next/link";
import { formatInKenya } from "@/lib/dateUtils";

export default function ReviewResultsPage() {
  const { user, loading: authLoading } = useAuth();
  const { showAlert } = useAlert();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user || user.role !== "exam_admin") return;
    setLoading(true);
    // Backend includes stats (pending_grading_count, total_attempts_count) for exam_admin
    api<{ items: Exam[] }>("/exams?per_page=100")
      .then((res) => setExams(res.items || []))
      .catch(() => showAlert("Failed to load exams.", "error"))
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading) return <DashboardLayout><div style={{ padding: "2rem" }}>Loading...</div></DashboardLayout>;
  if (!user || user.role !== "exam_admin") return <div className="main-content">Access denied.</div>;

  // Separate active exams (cannot grade) from others
  const gradeable = exams.filter((e) => e.status !== "active");
  const active = exams.filter((e) => e.status === "active");

  return (
    <DashboardLayout>
      <header style={{ marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>Grade & Results</h1>
        <p style={{ color: "var(--muted-foreground)" }}>
          Select an examination to review submissions, award marks, and publish results.
          Grading is disabled for ongoing exams.
        </p>
      </header>

      <div style={{ display: "grid", gap: "1.5rem" }}>
        {loading ? (
          <div style={{ padding: "3rem", textAlign: "center", color: "var(--muted-foreground)" }}>Loading examinations…</div>
        ) : exams.length === 0 ? (
          <Card>
            <CardContent>
              <div style={{ padding: "3rem", textAlign: "center", color: "var(--muted-foreground)" }}>
                No examinations created yet.
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* Active exams — grading locked */}
            {active.length > 0 && (
              <div>
                <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "1rem" }}>
                  In Progress - Grading Locked
                </h2>
                {active.map((exam) => (
                  <div
                    key={exam.id}
                    className="card"
                    style={{ borderLeft: "4px solid var(--success)", marginBottom: "1rem", opacity: 0.88, padding: "1.25rem 1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}
                  >
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.25rem" }}>
                        <span style={{ fontSize: "0.7rem", fontWeight: 800, background: "rgba(5,150,105,0.1)", color: "var(--success)", padding: "0.2rem 0.5rem", borderRadius: "4px", textTransform: "uppercase" }}>LIVE</span>
                        <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--primary)", background: "rgba(37,99,235,0.1)", padding: "0.2rem 0.5rem", borderRadius: "4px" }}>{exam.exam_code}</span>
                        <h3 style={{ fontSize: "1.125rem", fontWeight: 700 }}>{exam.title}</h3>
                      </div>
                      <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)" }}>
                        {exam.unit_code} - Ongoing, grading available after exam ends.
                      </p>
                    </div>
                    {/* Grade button with tooltip explaining lock */}
                    <div
                      style={{ position: "relative", display: "inline-block" }}
                      onMouseEnter={(e) => {
                        const tip = e.currentTarget.querySelector(".grade-tip") as HTMLElement;
                        if (tip) tip.style.display = "block";
                      }}
                      onMouseLeave={(e) => {
                        const tip = e.currentTarget.querySelector(".grade-tip") as HTMLElement;
                        if (tip) tip.style.display = "none";
                      }}
                    >
                      <Link href={`/exam-admin/${exam.id}/attempts`}>
                        <button className="btn btn-secondary" style={{ fontSize: "0.875rem" }}>Monitor Live</button>
                      </Link>
                      <div
                        className="grade-tip"
                        style={{
                          display: "none",
                          position: "absolute",
                          bottom: "calc(100% + 8px)",
                          right: 0,
                          width: "230px",
                          background: "#1e293b",
                          color: "white",
                          padding: "0.625rem 0.875rem",
                          borderRadius: "8px",
                          fontSize: "0.75rem",
                          fontWeight: 500,
                          lineHeight: 1.5,
                          pointerEvents: "none",
                          zIndex: 50,
                          boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
                        }}
                      >
                        <div style={{ fontWeight: 700, marginBottom: "0.25rem", color: "#f59e0b" }}>
                          Grading Locked
                        </div>
                        This exam is currently in progress. Grading and result review will be available once all students have submitted or the exam window closes.
                        <div style={{
                          position: "absolute", bottom: "-6px", right: "18px",
                          width: 0, height: 0,
                          borderLeft: "6px solid transparent",
                          borderRight: "6px solid transparent",
                          borderTop: "6px solid #1e293b",
                        }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Gradeable exams */}
            {gradeable.length > 0 && (
              <div>
                {active.length > 0 && (
                  <h2 style={{ fontSize: "1rem", fontWeight: 700, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "1rem" }}>
                    Completed Exams
                  </h2>
                )}
                {gradeable
                  .sort((a, b) => (b.pending_grading_count || 0) - (a.pending_grading_count || 0))
                  .map((exam) => (
                    <Card
                      key={exam.id}
                      style={{
                        marginBottom: "1rem",
                        borderLeft: (exam.pending_grading_count || 0) > 0 ? "4px solid var(--warning)" : "1px solid var(--border)",
                        transition: "all 0.2s",
                      }}
                    >
                      <CardContent>
                        <div style={{ padding: "1.5rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div>
                            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.25rem" }}>
                              <span style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--primary)", background: "rgba(37,99,235,0.1)", padding: "0.2rem 0.5rem", borderRadius: "4px" }}>
                                {exam.exam_code}
                              </span>
                              <h3 style={{ fontSize: "1.125rem", fontWeight: 700 }}>{exam.title}</h3>
                              {(exam.pending_grading_count || 0) > 0 && (
                                <Badge variant="warning" style={{ fontSize: "0.65rem" }}>
                                  {exam.pending_grading_count} PENDING
                                </Badge>
                              )}
                            </div>
                            <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)" }}>
                              {exam.unit_code} • Conducted {formatInKenya(exam.start_at)}
                              {exam.total_attempts_count != null && ` • ${exam.total_attempts_count} attempts`}
                            </p>
                          </div>
                          <Link href={`/exam-admin/${exam.id}/attempts`}>
                            <Button variant={(exam.pending_grading_count || 0) > 0 ? "primary" : "secondary"}>
                              {(exam.pending_grading_count || 0) > 0 ? "Grade Attempts" : "View Results"}
                            </Button>
                          </Link>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
