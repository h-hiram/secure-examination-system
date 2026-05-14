"use client";

import { useEffect, useState, useMemo, lazy, Suspense, useCallback } from "react";
import { useParams, useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, ExamAttempt, Exam } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import { formatDeadlineCountdown, isPersonalWindowExpired } from "@/lib/resumeService";
import toast from "react-hot-toast";

import { Skeleton, TableRowSkeleton } from "@/components/Skeleton";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Badge } from "@/components/ui/Badge";

const MarkingModal = lazy(() => import("@/components/MarkingModal"));
const EventModal = lazy(() => import("@/components/EventModal"));

export default function ExamAttemptsPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div className="p-8">Loading attempts...</div>}>
        <ExamAttemptsContent />
      </Suspense>
    </DashboardLayout>
  );
}

// ─── Unlock Modal ────────────────────────────────────────────────────────────
function UnlockModal({
  attempt,
  warningThreshold,
  onClose,
  onUnlocked,
}: {
  attempt: ExamAttempt;
  warningThreshold: number;
  onClose: () => void;
  onUnlocked: (updated: ExamAttempt) => void;
}) {
  const [reason, setReason] = useState("");
  const [graceMinutes, setGraceMinutes] = useState(60);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (reason.trim().length < 10) {
      toast.error("Please enter a more descriptive reason (at least 10 characters).");
      return;
    }
    setSaving(true);
    try {
      const updated = await api<ExamAttempt & { message: string }>(
        `/attempts/${attempt.id}/unlock`,
        { method: "POST", body: { reason: reason.trim(), grace_minutes: graceMinutes } }
      );
      toast.success(updated.message || "Attempt unlocked.");
      onUnlocked(updated);
    } catch (e: any) {
      toast.error(e?.message || "Failed to unlock attempt.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        position: "fixed", inset: 0, zIndex: 1000,
        background: "rgba(0,0,0,0.55)", display: "flex",
        alignItems: "center", justifyContent: "center", padding: "1rem",
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div
        className="card"
        style={{ maxWidth: 520, width: "100%", padding: "2rem", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.35)" }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "1.5rem" }}>
          <div>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 800, marginBottom: "0.25rem" }}>Unlock Student Attempt</h2>
            <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)" }}>
              {attempt.user_full_name} ({attempt.user_registration_number})
            </p>
          </div>
          <button onClick={onClose} className="btn btn-ghost" style={{ padding: "0.25rem" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Warning notice */}
        <div style={{
          background: "rgba(245,158,11,0.1)", border: "1px solid rgba(245,158,11,0.3)",
          borderRadius: "var(--radius)", padding: "1rem", marginBottom: "1.5rem",
        }}>
          <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-start" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" style={{ flexShrink: 0, marginTop: "0.1rem" }}>
              <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <div style={{ fontSize: "0.875rem", color: "#92400e" }}>
              <strong>Violation history is preserved.</strong> This student already has{" "}
              <strong>{attempt.warning_count}</strong> violation(s) out of the {warningThreshold}-warning threshold.
              Any further violations will count cumulatively. Only unlock if the student had a valid reason.
            </div>
          </div>
        </div>

        <div style={{ marginBottom: "1.5rem" }}>
          <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 700, marginBottom: "0.5rem" }}>
            Reopen Duration (minutes) <span style={{ color: "var(--destructive)" }}>*</span>
          </label>
          <input
            type="number"
            min={5}
            value={graceMinutes}
            onChange={(e) => setGraceMinutes(parseInt(e.target.value) || 0)}
            className="input"
            style={{ width: "100%", marginBottom: "1rem" }}
          />

          <label style={{ display: "block", fontSize: "0.875rem", fontWeight: 700, marginBottom: "0.5rem" }}>
            Reason for Unlocking <span style={{ color: "var(--destructive)" }}>*</span>
          </label>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            placeholder="e.g. Student experienced a network failure and was incorrectly flagged for multiple faces due to a known camera driver issue..."
            style={{
              width: "100%", padding: "0.75rem", border: "1px solid var(--border)",
              borderRadius: "var(--radius)", fontSize: "0.875rem", resize: "vertical",
              background: "var(--secondary)", color: "var(--foreground)",
            }}
          />
          <div style={{ fontSize: "0.75rem", color: reason.length < 10 ? "var(--destructive)" : "var(--muted-foreground)", marginTop: "0.25rem" }}>
            {reason.length}/10 minimum characters
          </div>
        </div>

        <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end" }}>
          <button onClick={onClose} className="btn btn-secondary" disabled={saving}>Cancel</button>
          <button
            onClick={submit}
            className="btn btn-primary"
            disabled={saving || reason.trim().length < 10}
          >
            {saving ? "Unlocking…" : "Confirm Unlock"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Content ─────────────────────────────────────────────────────────────
function ExamAttemptsContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const examId = Number(params.id);
  const { user, loading: authLoading } = useAuth();

  const [exam, setExam] = useState<Exam | null>(null);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [loading, setLoading] = useState(true);
  const [isLive, setIsLive] = useState(false);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const currentPage = Number(searchParams?.get("page") || "1");

  const [markingAttemptId, setMarkingAttemptId] = useState<number | null>(null);
  const [selectedAttemptId, setSelectedAttemptId] = useState<number | null>(null);
  const [unlockAttempt, setUnlockAttempt] = useState<ExamAttempt | null>(null);

  const isAuthorized = !!user && (user.role === "exam_admin" || user.role === "system_admin");

  // Fetch exam details to know if it's active
  useEffect(() => {
    if (!examId) return;
    api<Exam>(`/exams/${examId}`)
      .then(setExam)
      .catch(() => {});
  }, [examId]);

  const fetchAttempts = useCallback((page = currentPage) => {
    if (!examId) return;
    setLoading(true);
    api<{ items: ExamAttempt[]; total: number; pages: number }>(`/exams/${examId}/attempts?page=${page}`)
      .then((res) => {
        setAttempts(res.items);
        setTotal(res.total);
        setPages(res.pages);
      })
      .catch(() => toast.error("Failed to load attempts"))
      .finally(() => setLoading(false));
  }, [examId, currentPage]);

  useEffect(() => {
    if (!isAuthorized) return;
    fetchAttempts();
  }, [examId, currentPage, isAuthorized, fetchAttempts]);

  // Live polling
  useEffect(() => {
    if (!isLive) return;
    const interval = setInterval(() => fetchAttempts(currentPage), 10000);
    return () => clearInterval(interval);
  }, [isLive, currentPage, fetchAttempts]);

  // Stats
  const stats = useMemo(() => {
    const submittedCount = attempts.filter((a) => !!a.submitted_at).length;
    const lockedCount = attempts.filter((a) => a.is_locked).length;
    const flaggedCount = attempts.filter((a) => (a.warning_count ?? 0) > 0).length;
    const scores = attempts.map((a) => a.total_marks_manual ?? a.total_marks_auto).filter((s) => s != null) as number[];
    const avgScore = scores.length > 0 ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : "-";
    return { submittedCount, lockedCount, flaggedCount, avgScore };
  }, [attempts]);

  const isExamActive = exam?.status === "active";
  const warningThreshold = 5; // default; ideally from attempt data

  const openMarking = async (a: ExamAttempt) => {
    if (isExamActive) {
      toast.error("Grading is disabled while the exam is in progress.");
      return;
    }
    
    // If the attempt is not submitted and not locked...
    if (!a.submitted_at && !a.is_locked) {
      // Check if they have an expired personal deadline
      if (a.personal_deadline && isPersonalWindowExpired({ personal_deadline: a.personal_deadline })) {
        try {
          // Force submit the expired attempt
          toast.loading("Auto-submitting expired attempt...", { id: "force-submit" });
          const updated = await api<ExamAttempt>(`/attempts/${a.id}/force-submit`, { method: "POST" });
          setAttempts(prev => prev.map(old => old.id === updated.id ? { ...old, ...updated } : old));
          toast.success("Attempt submitted automatically.", { id: "force-submit" });
          setMarkingAttemptId(a.id);
        } catch (e: any) {
          toast.error(e?.message || "Failed to force submit attempt.", { id: "force-submit" });
        }
        return;
      }
      
      toast.error("Only submitted or locked attempts can be marked.");
      return;
    }
    
    setMarkingAttemptId(a.id);
  };

  const handleDeleteAttempt = async (a: ExamAttempt) => {
    if (!confirm(`DANGER ZONE: Are you sure you want to completely delete the attempt for ${a.user_full_name}? This action cannot be undone and will allow them to retake the exam from scratch.`)) {
      return;
    }
    try {
      const res = await api<{ message: string }>(`/attempts/${a.id}`, { method: "DELETE" });
      toast.success(res.message);
      fetchAttempts(currentPage);
    } catch (e: any) {
      toast.error(e?.message || "Failed to delete attempt.");
    }
  };

  const handleMarkingSaved = (updated: ExamAttempt) => {
    setAttempts((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
    setMarkingAttemptId(null);
  };

  const handleUnlocked = (updated: ExamAttempt) => {
    setAttempts((prev) => prev.map((a) => (a.id === updated.id ? { ...a, ...updated } : a)));
    setUnlockAttempt(null);
  };

  const handlePageChange = (p: number) => {
    const sp = new URLSearchParams(searchParams?.toString());
    sp.set("page", String(p));
    router.push("?" + sp.toString());
  };

  const handleExport = (type: "excel" | "pdf") => {
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    const baseUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
    window.open(`${baseUrl}/api/export/exam/${examId}/${type}?token=${token}`, "_blank");
  };

  if (authLoading) return <div>Loading...</div>;
  if (!isAuthorized) return <div className="main-content">Access denied.</div>;

  if (loading && attempts.length === 0) {
    return (
      <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
        <header style={{ marginBottom: "2rem" }}>
          <Skeleton variant="text" width="30%" height={32} />
        </header>
        <div className="table-container">
          <table><tbody>
            <TableRowSkeleton columns={5} />
            <TableRowSkeleton columns={5} />
            <TableRowSkeleton columns={5} />
          </tbody></table>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: "1200px", margin: "0 auto" }}>
      {/* Header */}
      <header style={{ marginBottom: "2.5rem", display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
            <Link href={`/exam-admin/${examId}`} style={{ color: "var(--muted-foreground)", display: "flex" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M19 12H5" /><path d="m12 19-7-7 7-7" />
              </svg>
            </Link>
            <h1 style={{ fontSize: "2.25rem", fontWeight: 800, letterSpacing: "-0.025em" }}>Student Attempts</h1>
            {isExamActive && (
              <Badge variant="success" style={{ fontSize: "0.7rem", animation: "pulse 2s infinite" }}>LIVE</Badge>
            )}
          </div>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>
            {exam?.title || `Exam #${examId}`} - Review performance and integrity flags.
          </p>
          {isExamActive && (
            <p style={{ fontSize: "0.875rem", color: "#d97706", fontWeight: 600, marginTop: "0.5rem" }}>
              ⚠ Grading is disabled while the exam is in progress.
            </p>
          )}
        </div>
        <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", justifyContent: "flex-end" }}>
          <Link href={`/exam-admin/${examId}/administration`} className="btn" style={{ background: "var(--accent)", color: "var(--foreground)", border: "1px solid var(--border)", fontWeight: 700 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
            Administration
          </Link>
          <button
            onClick={() => setIsLive(!isLive)}
            className={`btn ${isLive ? "btn-primary" : "btn-secondary"}`}
            style={{ fontWeight: 700 }}
          >
            <span style={{ width: 10, height: 10, borderRadius: "50%", background: isLive ? "#fff" : "#10b981", display: "inline-block", marginRight: "0.5rem" }} />
            {isLive ? "LIVE ON" : "GO LIVE"}
          </button>
          <button className="btn btn-secondary" onClick={() => handleExport("excel")} title="Export Excel">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
            </svg>
          </button>
          <button className="btn btn-secondary" onClick={() => handleExport("pdf")} title="Export PDF">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
            </svg>
          </button>
        </div>
      </header>

      {/* Stats strip */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "1.5rem", marginBottom: "3rem" }}>
        {[
          { label: "Total Candidates", value: total, color: "var(--primary)" },
          { label: "Submissions", value: stats.submittedCount, color: "var(--success)" },
          { label: "Locked Out", value: stats.lockedCount, color: "var(--destructive)" },
          { label: "Avg. Marks", value: stats.avgScore, color: "var(--info)" },
          { label: "Flagged", value: stats.flaggedCount, color: "var(--warning)" },
        ].map((s) => (
          <div key={s.label} className="card" style={{ padding: "1.5rem", borderLeft: `4px solid ${s.color}` }}>
            <div style={{ fontSize: "0.75rem", fontWeight: 800, color: "var(--muted-foreground)", textTransform: "uppercase", letterSpacing: "0.05em", marginBottom: "0.5rem" }}>{s.label}</div>
            <div style={{ fontSize: "2rem", fontWeight: 900, color: s.color }}>{s.value}</div>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="card" style={{ padding: 0, overflow: "hidden", border: "1px solid var(--border)", boxShadow: "0 4px 6px -1px rgba(0,0,0,0.1)" }}>
        <div className="table-container" style={{ border: "none" }}>
          <table style={{ borderCollapse: "separate", borderSpacing: 0 }}>
            <thead>
              <tr>
                {["Student Details", "Session Status", "Integrity", "Performance", "Actions"].map((h, i) => (
                  <th key={h} style={{ background: "var(--accent)", color: "var(--muted-foreground)", fontWeight: 700, fontSize: "0.75rem", textTransform: "uppercase", padding: "1rem 1.5rem", textAlign: i === 4 ? "right" : "left" }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {attempts.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ textAlign: "center", padding: "5rem 2rem", color: "var(--muted-foreground)" }}>
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: "1rem", opacity: 0.5 }}>
                      <circle cx="12" cy="12" r="10" /><path d="M12 8v4" /><path d="M12 16h.01" />
                    </svg>
                    <p style={{ fontWeight: 600 }}>No examination attempts recorded yet.</p>
                  </td>
                </tr>
              ) : (
                attempts.map((a) => {
                  const isExpired = a.personal_deadline && isPersonalWindowExpired({ personal_deadline: a.personal_deadline });
                  const canGrade = !isExamActive && (!!a.submitted_at || a.is_locked || isExpired);

                  return (
                    <tr key={a.id} style={{ borderBottom: "1px solid var(--border)" }}>
                      {/* Student */}
                      <td style={{ padding: "1.25rem 1.5rem" }}>
                        <div style={{ fontWeight: 700, fontSize: "0.9375rem" }}>{a.user_full_name}</div>
                        <div style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)", marginTop: "0.25rem" }}>{a.user_registration_number}</div>
                      </td>

                      {/* Status */}
                      <td style={{ padding: "1.25rem 1.5rem" }}>
                        <div style={{ fontSize: "0.875rem" }}>Started: {formatInKenya(a.started_at)}</div>
                        {a.is_locked ? (
                          <div style={{ color: "var(--destructive)", fontSize: "0.75rem", fontWeight: 800, marginTop: "0.4rem" }}>
                            🔒 LOCKED: {a.lock_reason}
                          </div>
                        ) : a.submitted_at ? (
                          <div style={{ color: "var(--success)", fontSize: "0.75rem", fontWeight: 800, marginTop: "0.4rem" }}>✓ SUBMITTED</div>
                        ) : a.personal_deadline ? (
                          <div style={{ color: "#059669", fontSize: "0.75rem", fontWeight: 800, marginTop: "0.4rem" }}>
                            <span style={{ background: "#d1fae5", padding: "0.2rem 0.4rem", borderRadius: "4px", marginRight: "0.4rem" }}>REOPENED</span>
                            <CountdownTimer deadline={a.personal_deadline} />
                          </div>
                        ) : (
                          <div style={{ color: "var(--warning)", fontSize: "0.75rem", fontWeight: 800, marginTop: "0.4rem" }}>⏳ IN PROGRESS</div>
                        )}
                      </td>

                      {/* Integrity */}
                      <td style={{ padding: "1.25rem 1.5rem" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                          <div style={{ width: "80px", height: "6px", background: "var(--secondary)", borderRadius: "3px", overflow: "hidden" }}>
                            <div style={{ width: `${Math.max(0, 100 - (a.warning_count ?? 0) * 10)}%`, height: "100%", background: (a.warning_count ?? 0) > 0 ? "var(--destructive)" : "var(--success)" }} />
                          </div>
                          <button
                            onClick={() => setSelectedAttemptId(a.id)}
                            className="btn btn-ghost"
                            style={{ padding: "0.25rem 0.5rem", fontSize: "0.75rem", fontWeight: 700, color: (a.warning_count ?? 0) > 0 ? "var(--destructive)" : "var(--muted-foreground)", background: (a.warning_count ?? 0) > 0 ? "rgba(239,68,68,0.08)" : "var(--accent)" }}
                          >
                            {a.warning_count ?? 0} FLAGS
                          </button>
                        </div>
                      </td>

                      {/* Performance */}
                      <td style={{ padding: "1.25rem 1.5rem" }}>
                        <div style={{ fontWeight: 800, fontSize: "1.125rem" }}>
                          {a.total_marks_manual ?? a.total_marks_auto ?? "-"}
                          <span style={{ fontSize: "0.8125rem", fontWeight: 600, color: "var(--muted-foreground)", marginLeft: "0.25rem" }}>/ {a.max_marks ?? "?"}</span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td style={{ padding: "1.25rem 1.5rem", textAlign: "right" }}>
                        <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end" }}>
                          {/* Unlock button: show whenever the attempt is locked, regardless of exam state */}
                          {a.is_locked && user?.role === "exam_admin" && (
                            <button
                              onClick={() => setUnlockAttempt(a)}
                              className="btn btn-ghost"
                              style={{ fontSize: "0.75rem", fontWeight: 700, color: "#059669", background: "rgba(5,150,105,0.08)", border: "1px solid rgba(5,150,105,0.2)" }}
                              title="Re-open this student's locked attempt"
                            >
                              Unlock Student
                            </button>
                          )}

                          {/* Delete Attempt button */}
                          {user?.role === "exam_admin" && (
                            <button
                              onClick={() => handleDeleteAttempt(a)}
                              className="btn btn-ghost"
                              style={{ padding: "0.5rem", color: "var(--destructive)", background: "rgba(239,68,68,0.08)" }}
                              title="Delete Attempt (Allow Retake)"
                            >
                              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                            </button>
                          )}

                          {/* Grade button with proper hover tooltip */}
                          <div
                            style={{ position: "relative", display: "inline-block" }}
                            onMouseEnter={(e) => {
                              if (!isExamActive) return;
                              const tip = e.currentTarget.querySelector(".grade-tip") as HTMLElement;
                              if (tip) tip.style.display = "block";
                            }}
                            onMouseLeave={(e) => {
                              const tip = e.currentTarget.querySelector(".grade-tip") as HTMLElement;
                              if (tip) tip.style.display = "none";
                            }}
                          >
                            {/* Invisible overlay to capture hover when button is disabled */}
                            {isExamActive && (
                              <div style={{ position: "absolute", inset: 0, cursor: "not-allowed", zIndex: 1 }} />
                            )}
                            <button
                              onClick={() => openMarking(a)}
                              className="btn"
                              disabled={isExamActive}
                              style={{
                                padding: "0.5rem 1rem",
                                fontSize: "0.875rem",
                                fontWeight: 700,
                                opacity: isExamActive ? 0.45 : 1,
                                cursor: isExamActive ? "not-allowed" : "pointer",
                                background: canGrade && a.total_marks_manual == null ? "var(--primary)" : "var(--secondary)",
                                color: canGrade && a.total_marks_manual == null ? "white" : "inherit",
                                border: "none",
                                position: "relative",
                              }}
                            >
                              {canGrade && a.total_marks_manual == null ? "Grade Now" : "Review & Grade"}
                            </button>
                            {/* Tooltip: only rendered for active exams */}
                            {isExamActive && (
                              <div
                                className="grade-tip"
                                style={{
                                  display: "none",
                                  position: "absolute",
                                  bottom: "calc(100% + 8px)",
                                  right: 0,
                                  width: "220px",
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
                                Grading is unavailable while this exam is still in progress. Wait for the exam to end before reviewing or marking attempts.
                                <div style={{
                                  position: "absolute", bottom: "-6px", right: "18px",
                                  width: 0, height: 0,
                                  borderLeft: "6px solid transparent",
                                  borderRight: "6px solid transparent",
                                  borderTop: "6px solid #1e293b",
                                }} />
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {pages > 1 && (
          <div style={{ padding: "1.5rem", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "center", gap: "0.5rem" }}>
            {Array.from({ length: pages }).map((_, i) => (
              <button
                key={i}
                onClick={() => handlePageChange(i + 1)}
                className={`btn btn-sm ${currentPage === i + 1 ? "btn-primary" : "btn-secondary"}`}
                style={{ minWidth: "36px", height: "36px", padding: 0 }}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      <Suspense fallback={null}>
        {markingAttemptId && (
          <MarkingModal
            attemptId={markingAttemptId}
            examId={examId}
            onClose={() => setMarkingAttemptId(null)}
            onSaved={handleMarkingSaved}
          />
        )}
        {selectedAttemptId && (
          <EventModal
            attemptId={selectedAttemptId}
            onClose={() => setSelectedAttemptId(null)}
          />
        )}
      </Suspense>

      {unlockAttempt && (
        <UnlockModal
          attempt={unlockAttempt}
          warningThreshold={warningThreshold}
          onClose={() => setUnlockAttempt(null)}
          onUnlocked={handleUnlocked}
        />
      )}
    </div>
  );
}

// Helper component for live countdown ticking
function CountdownTimer({ deadline }: { deadline: string }) {
  const [str, setStr] = useState("");
  useEffect(() => {
    const tick = () => {
      if (isPersonalWindowExpired({ personal_deadline: deadline })) {
        setStr("Time Expired (Awaiting Auto-submit)");
      } else {
        setStr(`${formatDeadlineCountdown(deadline)} left`);
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [deadline]);

  return <span>{str}</span>;
}
