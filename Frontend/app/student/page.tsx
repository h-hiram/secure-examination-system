"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api, Exam } from "@/lib/api";
import { getResumableAttempt, formatDeadlineCountdown, ResumableAttempt } from "@/lib/resumeService";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/Skeleton";

export default function StudentPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState<{ avg: number; completed: number } | null>(null);
  const [recentAttempts, setRecentAttempts] = useState<any[]>([]);
  const [loadingAttempts, setLoadingAttempts] = useState(true);
  const [resumable, setResumable] = useState<ResumableAttempt | null>(null);
  const [countdown, setCountdown] = useState("");

  React.useEffect(() => {
    if (!user) return;

    // Fetch stats
    api<{ avg: number; completed: number }>("/attempts/stats")
      .then(setStats)
      .catch(() => {});

    // Fetch recent submitted results (history)
    api<{ items: any[] }>("/attempts/my-results?per_page=5")
      .then(res => setRecentAttempts(res.items))
      .catch(() => {})
      .finally(() => setLoadingAttempts(false));

    // Separately fetch in-progress / personally unlocked attempts
    api<{ items: any[] }>("/attempts/my-pending")
      .then(res => {
        for (const a of (res.items || [])) {
          const r = getResumableAttempt(a, a.exam?.title ?? "Exam", a.exam?.unit_code ?? "");
          if (r) { setResumable(r); break; }
        }
      })
      .catch(() => {});
  }, [user]);

  // Live countdown ticker for personal window
  useEffect(() => {
    if (!resumable) return;
    const tick = () => setCountdown(formatDeadlineCountdown(resumable.personal_deadline));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [resumable]);

  if (authLoading) {
    return (
      <DashboardLayout>
        <div style={{ maxWidth: "800px", margin: "0 auto" }}>
          <Skeleton variant="text" width="60%" height={32} />
          <Skeleton variant="text" width="90%" height={20} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginTop: '2rem' }}>
            <Skeleton variant="rect" height={100} />
            <Skeleton variant="rect" height={100} />
          </div>
          <div className="card" style={{ marginTop: "2rem" }}>
            <Skeleton variant="rect" height={200} />
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!user || user.role !== "student") return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
        <header style={{ marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>Student Dashboard</h1>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>Welcome back, {user.full_name}.</p>
        </header>

        {/* URGENT: Unlocked exam resume banner */}
        {resumable && (
          <div style={{
            background: "linear-gradient(135deg, #059669 0%, #10b981 100%)",
            borderRadius: "var(--radius)",
            padding: "1.5rem 2rem",
            marginBottom: "2rem",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            boxShadow: "0 8px 24px rgba(5,150,105,0.3)",
          }}>
            <div style={{ color: "white" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>
                <strong style={{ fontSize: "1.125rem", fontWeight: 800 }}>Action Required - Your Exam Has Been Reopened</strong>
              </div>
              <p style={{ fontSize: "0.9375rem", opacity: 0.95, marginBottom: "0.25rem" }}>
                {resumable.exam_title} ({resumable.exam_unit})
              </p>
              <p style={{ fontSize: "0.875rem", opacity: 0.85 }}>
                Your lecturer unlocked your attempt. You must complete and submit before time runs out.
                {resumable.warning_count > 0 && ` Note: your ${resumable.warning_count} previous violation(s) are still on record.`}
              </p>
            </div>
            <div style={{ textAlign: "center", color: "white", flexShrink: 0, marginLeft: "2rem" }}>
              <div style={{ fontSize: "2rem", fontWeight: 900, fontVariantNumeric: "tabular-nums", background: "rgba(255,255,255,0.15)", padding: "0.5rem 1.25rem", borderRadius: "var(--radius)", marginBottom: "0.75rem" }}>
                {countdown || `${resumable.minutes_remaining}m`}
              </div>
              <Link
                href={`/student/exam/${resumable.exam_id}/take`}
                className="btn"
                style={{ background: "white", color: "#059669", fontWeight: 800, fontSize: "0.9375rem", padding: "0.625rem 1.5rem" }}
              >
                Resume Exam Now
              </Link>
            </div>
          </div>
        )}
<div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: "2.5rem" }}>
          <Card style={{ borderLeft: "4px solid var(--primary)" }}>
            <CardHeader className="mb-1">
              <CardDescription className="uppercase tracking-wide">Average Performance</CardDescription>
              <div style={{ fontSize: "2rem", color: "var(--primary)", fontWeight: 800 }}>{stats?.avg || 0}%</div>
            </CardHeader>
          </Card>
          
          <Card style={{ borderLeft: "4px solid var(--success)" }}>
            <CardHeader className="mb-1">
              <CardDescription className="uppercase tracking-wide">Exams Completed</CardDescription>
              <div style={{ fontSize: "2rem", fontWeight: 800 }}>{stats?.completed || 0}</div>
            </CardHeader>
          </Card>

          <Card style={{ borderLeft: "4px solid var(--warning)" }}>
            <CardHeader className="mb-1">
              <CardDescription className="uppercase tracking-wide">Active Status</CardDescription>
              <div style={{ fontSize: "1.25rem", display: "flex", alignItems: "center", gap: "0.5rem", height: "100%", marginTop: "0.5rem", fontWeight: 800 }}>
                <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: "var(--success)" }}></span>
                Ready for Exams
              </div>
            </CardHeader>
          </Card>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "2rem", alignItems: "start", marginBottom: "2.5rem" }}>
          <Card style={{ height: "100%", borderTop: "4px solid var(--success)" }}>
            <CardHeader className="pb-4">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div style={{ fontSize: "1.25rem", fontWeight: 800 }}>My Recent Exams</div>
                <Link href="/student/results" style={{ fontSize: "0.875rem", color: "var(--primary)", fontWeight: 700, display: "flex", alignItems: "center", gap: "0.25rem" }}>
                  View All History
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </Link>
              </div>
              <CardDescription>Quick overview of your last 5 submissions</CardDescription>
            </CardHeader>
            <CardContent>
              {loadingAttempts ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <Skeleton variant="rect" height={60} />
                  <Skeleton variant="rect" height={60} />
                  <Skeleton variant="rect" height={60} />
                </div>
              ) : recentAttempts.length === 0 ? (
                <div style={{ padding: "3rem 1.5rem", textAlign: "center", color: "var(--muted-foreground)", background: "var(--secondary)", borderRadius: "12px", border: "1px dashed var(--border)" }}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: "1rem", opacity: 0.5 }}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                  <p style={{ fontWeight: 600 }}>No examinations completed yet.</p>
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                  {recentAttempts.map((attempt) => {
                    const isVisible = attempt.results_visible;
                    const content = (
                      <div style={{ 
                        padding: "1rem 1.25rem", 
                        borderRadius: "12px", 
                        background: "var(--card)", 
                        border: "1px solid var(--border)",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        transition: "all 0.2s",
                        cursor: isVisible ? "pointer" : "default"
                      }} className={isVisible ? "hover-card" : ""}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "0.9375rem", color: "var(--foreground)" }}>{attempt.exam?.title}</div>
                          <div style={{ fontSize: "0.75rem", color: "var(--muted-foreground)", fontWeight: 500, marginTop: "0.1rem" }}>
                            {attempt.exam?.unit_code} • {attempt.submitted_at ? new Date(attempt.submitted_at).toLocaleDateString() : "Draft"}
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          {isVisible ? (
                            <span style={{ 
                              fontSize: "0.9375rem", 
                              fontWeight: 800, 
                              color: (attempt.score_percentage || 0) >= 50 ? "var(--success)" : "var(--destructive)",
                              background: (attempt.score_percentage || 0) >= 50 ? "rgba(16, 185, 129, 0.08)" : "rgba(239, 68, 68, 0.08)",
                              padding: "0.25rem 0.6rem",
                              borderRadius: "6px"
                            }}>
                              {attempt.score_percentage != null ? `${attempt.score_percentage}%` : "Marked"}
                            </span>
                          ) : (
                            <span style={{ 
                              fontSize: "0.75rem", 
                              fontWeight: 700, 
                              color: "var(--warning)",
                              background: "rgba(245, 158, 11, 0.08)",
                              padding: "0.25rem 0.6rem",
                              borderRadius: "6px",
                              textTransform: "uppercase"
                            }}>
                              Awaiting Release
                            </span>
                          )}
                        </div>
                      </div>
                    );

                    return isVisible ? (
                      <Link key={attempt.id} href={`/student/results/${attempt.id}/review`} style={{ textDecoration: "none", color: "inherit" }}>
                        {content}
                      </Link>
                    ) : (
                      <div key={attempt.id}>{content}</div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: "2rem" }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "2rem" }}>
            <Card>
              <CardHeader>
                <div style={{ fontSize: "1.1rem", fontWeight: 800, marginBottom: "0.25rem" }}>Need Assistance?</div>
                <CardDescription>If you're having trouble accessing an exam, please verify the code or contact your system administrator.</CardDescription>
              </CardHeader>
              <CardContent>
                <div style={{ paddingTop: 0 }}>
                <Link href="/faq" style={{ color: "var(--primary)", fontSize: "0.875rem", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  View Student FAQ
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
                </Link>
                </div>
              </CardContent>
            </Card>

            <Card style={{ background: "var(--accent)", border: "none" }}>
              <CardContent>
                <div style={{ display: "flex", alignItems: "center", gap: "1.5rem", padding: "1.5rem" }}>
                <div style={{ 
                  width: "56px", 
                  height: "56px", 
                  borderRadius: "16px", 
                  background: "white", 
                  color: "var(--primary)", 
                  display: "flex", 
                  alignItems: "center", 
                  justifyContent: "center",
                  boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)"
                }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
                </div>
                <div>
                  <p style={{ fontSize: "1rem", fontWeight: 700, marginBottom: "0.25rem" }}>Integrity Monitoring Active</p>
                  <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)", lineHeight: 1.4 }}>Please ensure your camera and microphone are functional before starting any examination.</p>
                </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
