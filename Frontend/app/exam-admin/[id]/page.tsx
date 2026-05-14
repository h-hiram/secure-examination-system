"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, Exam } from "@/lib/api";
import { formatInKenya, formatInKenyaForDateTimeLocal, parseKenyaDateTimeToISO, parseUTC } from "@/lib/dateUtils";
import { DEMO_FEATURES } from "@/lib/demoMode";
import toast from "react-hot-toast";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

import { Skeleton } from "@/components/Skeleton";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ShareExamCode } from "@/components/ShareExamCode";

export default function ExamManagePage() {
  const params = useParams();
  const id = Number(params.id);
  const { user, loading: authLoading } = useAuth();
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editUnitCode, setEditUnitCode] = useState("");
  const [editStartAt, setEditStartAt] = useState("");
  const [editDuration, setEditDuration] = useState(60);

  useEffect(() => {
    if (!id) return;
    api<Exam>("/exams/" + id)
      .then((e) => {
        setExam(e);
        setEditTitle(e.title);
        setEditUnitCode(e.unit_code);
        const start = parseUTC(e.start_at);
        if (start) setEditStartAt(formatInKenyaForDateTimeLocal(start));
        setEditDuration(e.duration_minutes);
      })
      .catch(() => toast.error("Failed to load exam"))
      .finally(() => setLoading(false));
  }, [id]);

  const publishResults = async () => {
    if (!exam) return;
    try {
      await api("/exams/" + exam.id + "/publish-results", { method: "POST" });
      setExam((e) => (e ? { ...e, results_published: true } : null));
      toast.success("Results published.");
    } catch {
      toast.error("Failed to publish.");
    }
  };

  const downloadExport = async (format: "excel" | "pdf") => {
    if (!exam) return;
    const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
    if (!token) return;
    const url = API_URL + "/api/export/exam/" + exam.id + "/" + (format === "excel" ? "excel" : "pdf");
    try {
      const res = await fetch(url, { headers: { Authorization: "Bearer " + token } });
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const name = "exam_" + exam.exam_code + "_results." + (format === "excel" ? "xlsx" : "pdf");
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = name;
      a.click();
      URL.revokeObjectURL(a.href);
      toast.success("Download started.");
    } catch {
      toast.error("Export failed.");
    }
  };

  const enterEditMode = () => {
    if (!exam) return;
    setEditTitle(exam.title);
    setEditUnitCode(exam.unit_code);
    const start = parseUTC(exam.start_at);
    if (start) setEditStartAt(formatInKenyaForDateTimeLocal(start));
    setEditDuration(exam.duration_minutes);
    setEditing(true);
  };

  const updateExam = async () => {
    if (!exam) return;
    try {
      const updated = await api<Exam>("/exams/" + exam.id, {
        method: "PUT",
        body: {
          title: editTitle.trim(),
          unit_code: editUnitCode.trim(),
          start_at: parseKenyaDateTimeToISO(editStartAt),
          duration_minutes: editDuration,
        },
      });
      
      setExam({ ...updated, questions: exam.questions });
      setEditing(false);
      toast.success("Exam updated.");
    } catch {
      toast.error("Failed to update exam.");
    }
  };

  if (authLoading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!user || user.role !== "exam_admin") return <div className="main-content">Access denied.</div>;
  
  if (loading) {
    return (
      <DashboardLayout>
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <Skeleton variant="text" width="40%" height={32} />
          <Skeleton variant="text" width="60%" height={20} style={{ marginTop: '1rem' }} />
        </div>
        <div className="card">
          <Skeleton variant="rect" height={300} />
        </div>
      </DashboardLayout>
    );
  }

  if (!exam) return <DashboardLayout>Exam not found.</DashboardLayout>;

  const questions = exam.questions || [];

  return (
    <DashboardLayout>
        <header style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div>
            {editing ? (
              <div style={{ marginBottom: '1rem' }}>
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="Exam title"
                  style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem', width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}
                />
                <div style={{ display: 'flex', gap: '1rem', color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>
                  <span>Code: <strong>{exam.exam_code}</strong></span>
                  <span>•</span>
                  <input
                    value={editUnitCode}
                    onChange={(e) => setEditUnitCode(e.target.value)}
                    placeholder="Unit code"
                    style={{ padding: '0.25rem 0.5rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: '80px' }}
                  />
                </div>
                <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem', alignItems: 'center' }}>
                  <label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Start Time (EAT):</label>
                  <input
                    type="datetime-local"
                    value={editStartAt}
                    onChange={(e) => setEditStartAt(e.target.value)}
                    style={{ padding: '0.5rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)' }}
                  />
                  <label style={{ fontSize: '0.875rem', fontWeight: 500 }}>Duration:</label>
                  <input
                    type="number"
                    min={1}
                    value={editDuration}
                    onChange={(e) => setEditDuration(parseInt(e.target.value, 10) || 60)}
                    style={{ padding: '0.5rem', border: '1px solid var(--border)', borderRadius: 'var(--radius)', width: '80px' }}
                  />
                  <span style={{ fontSize: '0.875rem' }}>minutes</span>
                </div>
              </div>
            ) : (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.5rem' }}>
                  <h1 style={{ fontSize: '2rem', fontWeight: 800, margin: 0 }}>{exam.title}</h1>
                  {(exam.pending_grading_count ?? 0) > 0 && (
                    <span style={{ 
                      fontSize: '0.75rem', 
                      background: 'rgba(245, 158, 11, 0.15)', 
                      color: '#92400e', 
                      padding: '0.3rem 0.75rem', 
                      borderRadius: '6px', 
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.4rem'
                    }}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
                      {exam.pending_grading_count} PENDING REVIEW
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '1rem', color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>
                  <span>Code: <strong>{exam.exam_code}</strong></span>
                  <span>•</span>
                  <span>Unit: <strong>{exam.unit_code}</strong></span>
                  <span>•</span>
                  <span>Starts: <strong>{formatInKenya(exam.start_at)}</strong></span>
                  <span>•</span>
                  <span>Duration: <strong>{exam.duration_minutes} min</strong></span>
                </div>
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            {editing ? (
              <>
                <button type="button" className="btn btn-primary" onClick={updateExam}>
                  Save Changes
                </button>
                <button type="button" className="btn btn-secondary" onClick={() => setEditing(false)}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <Link href={`/exam-admin/${exam.id}/administration`} className="btn" style={{ background: "var(--accent)", color: "var(--foreground)", border: "1px solid var(--border)", fontWeight: 700 }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                  Administration
                </Link>
                {DEMO_FEATURES.canEditExam && (
                  <button type="button" className="btn btn-secondary" onClick={enterEditMode}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    Edit Exam
                  </button>
                )}
              </>
            )}
            {DEMO_FEATURES.canPublishResults && (
              !exam.results_published ? (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={publishResults}
                  disabled={exam.status !== "ended"}
                  title={exam.status !== "ended" ? "Results can only be published after the exam ends." : ""}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                  Publish Results
                </button>
              ) : (
                <span className="badge badge-success" style={{ padding: '0.6rem 1rem', fontSize: '0.875rem' }}>Results Published</span>
              )
            )}
          </div>
        </header>

        {!editing && <ShareExamCode examCode={exam.exam_code} />}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '1.5rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="card">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: "1.5rem" }}>Questions Summary</h2>
              {questions.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem' }}>
                  <p style={{ color: 'var(--muted-foreground)', marginBottom: '1.5rem' }}>No questions have been added to this examination yet.</p>
                  <Link href={"/exam-admin/" + exam.id + "/questions"} className="btn btn-primary">Add Questions</Link>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  {questions.map((q, i) => (
                    <div key={q.id} style={{ padding: '1rem', background: 'var(--secondary)', borderRadius: 'var(--radius)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                        <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700 }}>{i + 1}</span>
                        <span style={{ fontWeight: 500, fontSize: '0.9375rem' }}>{q.text.substring(0, 80)}{q.text.length > 80 ? "..." : ""}</span>
                      </div>
                      <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                        <span className="badge badge-info" style={{ fontSize: '0.65rem' }}>{q.marks} Marks</span>
                      </div>
                    </div>
                  ))}
                  <div style={{ marginTop: '1rem' }}>
                    <Link href={"/exam-admin/" + exam.id + "/questions"} className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }}>
                      Manage Questions
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div className="card">
              <h3 style={{ fontSize: '0.875rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--muted-foreground)', marginBottom: '1.25rem' }}>Quick Actions</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                <Link href={"/exam-admin/" + exam.id + "/attempts"} className="btn btn-secondary" style={{ width: '100%', justifyContent: 'flex-start', background: (exam.pending_grading_count ?? 0) > 0 ? 'rgba(245, 158, 11, 0.05)' : 'var(--secondary)', borderColor: (exam.pending_grading_count ?? 0) > 0 ? 'var(--warning)' : 'var(--border)' }}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: '0.75rem', color: (exam.pending_grading_count ?? 0) > 0 ? 'var(--warning)' : 'inherit' }}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="19" cy="11" r="2"/></svg>
                  <span style={{ fontWeight: (exam.pending_grading_count ?? 0) > 0 ? 800 : 600 }}>
                    {(exam.pending_grading_count ?? 0) > 0 ? "Grade & Review Attempts" : "Review Attempts"}
                  </span>
                </Link>
                {DEMO_FEATURES.canExportResults && (
                  <>
                    <button type="button" className="btn btn-secondary" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => downloadExport("excel")}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: '0.75rem' }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                      Export to Excel
                    </button>
                    <button type="button" className="btn btn-secondary" style={{ width: '100%', justifyContent: 'flex-start' }} onClick={() => downloadExport("pdf")}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: '0.75rem' }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                      Export to PDF
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
    </DashboardLayout>
  );
}
