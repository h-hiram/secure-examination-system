"use client";

import { useEffect, useState, Suspense, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api, Exam } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Badge } from "@/components/ui/Badge";

export default function ExamAdminPage() {
  return (
    <Suspense fallback={<DashboardLayout><div style={{ padding: "2rem" }}>Loading dashboard...</div></DashboardLayout>}>
      <ExamAdminContent />
    </Suspense>
  );
}

function ExamAdminContent() {
  const { user, loading: authLoading } = useAuth();
  const { showAlert } = useAlert();
  const [exams, setExams] = useState<Exam[]>([]);
  const [stats, setStats] = useState<{ total_exams: number; active_exams: number; pending_grading: number } | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(() => {
    if (!user || user.role !== "exam_admin") return;
    setLoading(true);
    Promise.all([
      api<{ total_exams: number; active_exams: number; pending_grading: number }>("/exams/stats"),
      api<{ items: Exam[] }>("/exams?per_page=50"),
    ])
      .then(([s, e]) => {
        setStats(s);
        setExams(e.items || []);
      })
      .catch(() => showAlert("Failed to load dashboard.", "error"))
      .finally(() => setLoading(false));
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  if (authLoading) return <DashboardLayout><div style={{ padding: "2rem" }}>Loading...</div></DashboardLayout>;
  if (!user || user.role !== "exam_admin") return <div className="main-content">Access denied.</div>;

  // Derive quick-access sections from exam list
  const activeExams = exams.filter((e) => e.status === "active");
  const needsGrading = exams.filter((e) => (e.pending_grading_count ?? 0) > 0 && e.status !== "active");
  const lockedExams = exams.filter((e) => e.status === "ended" && (e.total_attempts_count ?? 0) > 0 && (e.pending_grading_count ?? 0) === 0);

  return (
    <DashboardLayout>
      {/* Welcome header */}
      <header style={{ marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2.25rem", fontWeight: 800, letterSpacing: "-0.025em" }}>
          Welcome, {user.full_name.split(" ")[0]}
        </h1>
        <p style={{ color: "var(--muted-foreground)", fontSize: "1rem", marginTop: "0.25rem" }}>
          Lecturer Dashboard - all your exams in one place.
        </p>
      </header>

      {/* Stats strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "1.25rem", marginBottom: "2.5rem" }}>
        <Link href="/exam-admin/exams" style={{ textDecoration: "none" }}>
          <div className="card" style={{ padding: "1.5rem", borderLeft: "4px solid var(--primary)", cursor: "pointer", transition: "all 0.2s" }}>
            <div style={{ fontSize: "0.7rem", fontWeight: 800, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.5rem" }}>Total Exams</div>
            <div style={{ fontSize: "2.5rem", fontWeight: 900, color: "var(--primary)", lineHeight: 1 }}>{loading ? "..." : stats?.total_exams ?? 0}</div>
            <div style={{ fontSize: "0.8125rem", color: "var(--primary)", fontWeight: 600, marginTop: "0.75rem" }}>Manage Exams</div>
          </div>
        </Link>

        <Link href="/exam-admin/monitoring" style={{ textDecoration: "none" }}>
          <div className="card" style={{ padding: "1.5rem", borderLeft: "4px solid var(--success)", cursor: "pointer", transition: "all 0.2s" }}>
            <div style={{ fontSize: "0.7rem", fontWeight: 800, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.5rem" }}>Live Sessions</div>
            <div style={{ fontSize: "2.5rem", fontWeight: 900, color: "var(--success)", lineHeight: 1 }}>{loading ? "..." : stats?.active_exams ?? 0}</div>
            <div style={{ fontSize: "0.8125rem", color: "var(--success)", fontWeight: 600, marginTop: "0.75rem" }}>Monitor Live</div>
          </div>
        </Link>

        <Link href="/exam-admin/results" style={{ textDecoration: "none" }}>
          <div className="card" style={{ padding: "1.5rem", borderLeft: "4px solid var(--warning)", cursor: "pointer", transition: "all 0.2s", background: (stats?.pending_grading ?? 0) > 0 ? "rgba(245,158,11,0.04)" : undefined }}>
            <div style={{ fontSize: "0.7rem", fontWeight: 800, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.5rem" }}>Needs Grading</div>
            <div style={{ fontSize: "2.5rem", fontWeight: 900, color: "var(--warning)", lineHeight: 1 }}>{loading ? "..." : stats?.pending_grading ?? 0}</div>
            <div style={{ fontSize: "0.8125rem", color: "var(--warning)", fontWeight: 600, marginTop: "0.75rem" }}>Go to Grading</div>
          </div>
        </Link>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 320px", gap: "2rem", alignItems: "start" }}>

        {/* LEFT: Action required sections */}
        <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>

          {/* Active exams */}
          {!loading && activeExams.length > 0 && (
            <section>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 style={{ fontSize: "1rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--success)" }}>
                  Live Now ({activeExams.length})
                </h2>
                <Link href="/exam-admin/monitoring" style={{ fontSize: "0.8125rem", color: "var(--primary)", fontWeight: 600 }}>See all</Link>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {activeExams.map((exam) => (
                  <div key={exam.id} className="card" style={{ padding: "1rem 1.25rem", borderLeft: "4px solid var(--success)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                        <span style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--success)", display: "inline-block", animation: "pulse 2s infinite" }} />
                        <span style={{ fontWeight: 700 }}>{exam.title}</span>
                        <Badge variant="success" style={{ fontSize: "0.6rem" }}>LIVE</Badge>
                      </div>
                      <div style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)", marginTop: "0.25rem" }}>
                        {exam.unit_code} - {exam.exam_code} - Started {formatInKenya(exam.start_at)}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <Link href={`/exam-admin/${exam.id}/attempts`} className="btn btn-secondary" style={{ fontSize: "0.8125rem", padding: "0.4rem 0.875rem" }}>
                        View Attempts
                      </Link>
                      <Link href="/exam-admin/monitoring" className="btn btn-primary" style={{ fontSize: "0.8125rem", padding: "0.4rem 0.875rem" }}>
                        Monitor
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Needs grading */}
          {!loading && needsGrading.length > 0 && (
            <section>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem" }}>
                <h2 style={{ fontSize: "1rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "#d97706" }}>
                  Needs Grading ({needsGrading.length})
                </h2>
                <Link href="/exam-admin/results" style={{ fontSize: "0.8125rem", color: "var(--primary)", fontWeight: 600 }}>See all</Link>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {needsGrading.map((exam) => (
                  <div key={exam.id} className="card" style={{ padding: "1rem 1.25rem", borderLeft: "4px solid var(--warning)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                        <span style={{ fontWeight: 700 }}>{exam.title}</span>
                        <Badge variant="warning" style={{ fontSize: "0.6rem" }}>{exam.pending_grading_count} PENDING</Badge>
                      </div>
                      <div style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)", marginTop: "0.25rem" }}>
                        {exam.unit_code} - {exam.total_attempts_count ?? 0} total attempts
                      </div>
                    </div>
                    <Link href={`/exam-admin/${exam.id}/attempts`} className="btn btn-primary" style={{ fontSize: "0.8125rem", padding: "0.4rem 0.875rem" }}>
                      Grade Now
                    </Link>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* No action needed state */}
          {!loading && activeExams.length === 0 && needsGrading.length === 0 && (
            <div className="card" style={{ padding: "3rem", textAlign: "center", color: "var(--muted-foreground)", border: "1px dashed var(--border)" }}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ margin: "0 auto 1.25rem", opacity: 0.4, display: "block" }}>
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
              </svg>
              <div style={{ fontWeight: 700, fontSize: "1.125rem", marginBottom: "0.5rem", color: "var(--foreground)" }}>All caught up!</div>
              <p style={{ fontSize: "0.9rem" }}>No active exams or pending grading right now.</p>
              <Link href="/exam-admin/create" className="btn btn-primary" style={{ display: "inline-flex", marginTop: "1.5rem" }}>
                Create an Exam
              </Link>
            </div>
          )}

          {/* Loading skeleton */}
          {loading && (
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              {[1, 2, 3].map((i) => (
                <div key={i} className="card" style={{ padding: "1rem 1.25rem", height: "72px", background: "var(--secondary)", animation: "pulse 1.5s infinite" }} />
              ))}
            </div>
          )}
        </div>

        {/* RIGHT: Quick actions panel */}
        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          <div className="card" style={{ padding: "1.5rem" }}>
            <h3 style={{ fontSize: "0.875rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--muted-foreground)", marginBottom: "1.25rem" }}>
              Quick Actions
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "0.625rem" }}>
              {[
                { label: "Create New Exam", href: "/exam-admin/create", desc: "Set up a new assessment", color: "var(--primary)" },
                { label: "Manage All Exams", href: "/exam-admin/exams", desc: "View, edit & configure", color: "var(--primary)" },
                { label: "Grade & Results", href: "/exam-admin/results", desc: "Mark submissions", color: "#d97706" },
                { label: "Live Monitoring", href: "/exam-admin/monitoring", desc: "Watch active sessions", color: "var(--success)" },
                { label: "Student Feedback", href: "/exam-admin/comments", desc: "Review & respond", color: "var(--primary)" },
              ].map((action) => (
                <Link key={action.href} href={action.href} style={{ textDecoration: "none" }}>
                  <div style={{ padding: "0.75rem 1rem", borderRadius: "var(--radius)", border: "1px solid var(--border)", display: "flex", justifyContent: "space-between", alignItems: "center", transition: "all 0.15s", cursor: "pointer" }}
                    onMouseEnter={(e) => (e.currentTarget.style.borderColor = action.color)}
                    onMouseLeave={(e) => (e.currentTarget.style.borderColor = "var(--border)")}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "0.875rem", color: "var(--foreground)" }}>{action.label}</div>
                      <div style={{ fontSize: "0.75rem", color: "var(--muted-foreground)" }}>{action.desc}</div>
                    </div>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--muted-foreground)" strokeWidth="2">
                      <path d="M9 18l6-6-6-6"/>
                    </svg>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Proctoring status */}
          <div className="card" style={{ padding: "1.25rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
              <span style={{ width: 10, height: 10, borderRadius: "50%", background: "var(--success)", display: "inline-block" }} />
              <span style={{ fontSize: "0.875rem", fontWeight: 700 }}>Proctoring Online</span>
            </div>
            <p style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)", lineHeight: 1.5 }}>
              Face and environment scanning active for all ongoing sessions. Violations appear in Live Monitoring.
            </p>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
