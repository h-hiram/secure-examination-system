"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, Exam } from "@/lib/api";
import { Skeleton, TableRowSkeleton } from "@/components/Skeleton";
import toast from "react-hot-toast";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";

export default function ExamQuestionsPage() {
  const params = useParams();
  const id = Number(params.id);
  const { user, loading: authLoading } = useAuth();
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [showImportModal, setShowImportModal] = useState(false);

  const fetchExam = () => {
    if (!id) return;
    setLoading(true);
    api<Exam>("/exams/" + id)
      .then((e) => {
        setExam(e);
      })
      .catch(() => toast.error("Failed to load"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchExam();
  }, [id]);

  const handleDelete = async (qid: number) => {
    if (!confirm("Are you sure you want to delete this question?")) return;
    try {
      await api(`/exams/${id}/questions/${qid}`, { method: "DELETE" });
      setExam((prev) => (prev ? { ...prev, questions: (prev.questions || []).filter((q) => q.id !== qid) } : null));
      toast.success("Question deleted");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete");
    }
  };

  if (authLoading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!user || user.role !== "exam_admin") return <div className="main-content">Access denied.</div>;

  if (loading && !exam) {
    return (
      <DashboardLayout>
        <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
          <div className="card">
            <Skeleton variant="text" width="30%" height={32} style={{ marginBottom: "2rem" }} />
            <div className="table-container">
              <table>
                <tbody>
                  <TableRowSkeleton columns={3} />
                  <TableRowSkeleton columns={3} />
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  if (!exam) return <DashboardLayout>Exam not found.</DashboardLayout>;

  const questions = exam.questions || [];
  const isReadOnly = exam.status === "active" || exam.status === "ended";

  return (
    <DashboardLayout>
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
        <header style={{ marginBottom: "2.5rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
              <Link href={"/exam-admin/" + id} style={{ color: "var(--muted-foreground)", display: "flex", alignItems: "center", gap: "0.25rem", textDecoration: "none", fontSize: "0.875rem", fontWeight: 600 }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
                Back to Exam
              </Link>
            </div>
            <h1 style={{ fontSize: "2rem", fontWeight: 800, letterSpacing: "-0.025em" }}>Question Management</h1>
            <p style={{ color: "var(--muted-foreground)", fontSize: "1.0625rem" }}>{exam.title} ({exam.exam_code})</p>
          </div>
          {!isReadOnly && (
            <div style={{ display: "flex", gap: "1rem" }}>
              <button onClick={() => setShowImportModal(true)} className="btn btn-secondary" style={{ fontWeight: 700 }}>
                Import Questions
              </button>
              <Link href={"/exam-admin/" + id + "/questions/new"} className="btn btn-primary" style={{ fontWeight: 700 }}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: "0.5rem" }}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Add Question
              </Link>
            </div>
          )}
        </header>

        {isReadOnly && (
          <div style={{ background: "rgba(245, 158, 11, 0.08)", border: "1px solid rgba(245, 158, 11, 0.2)", borderRadius: "12px", padding: "1.25rem", marginBottom: "2rem", display: "flex", gap: "1rem", alignItems: "center", color: "var(--warning)" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <p style={{ fontSize: "0.9375rem", fontWeight: 600, margin: 0 }}>
              This exam is {exam.status}. Questions cannot be modified while an exam is active or completed.
            </p>
          </div>
        )}

        <div className="card" style={{ padding: 0, overflow: "hidden", border: "1px solid var(--border)", boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.05)" }}>
          {questions.length === 0 ? (
            <div style={{ padding: "6rem 2rem", textAlign: "center" }}>
              <div style={{ width: "64px", height: "64px", borderRadius: "20px", background: "var(--accent)", color: "var(--muted-foreground)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 1.5rem" }}>
                <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
              </div>
              <h3 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem" }}>No questions added</h3>
              <p style={{ color: "var(--muted-foreground)", marginBottom: "2rem", maxWidth: "400px", margin: "0 auto 2rem" }}>Get started by adding questions to this examination.</p>
              {!isReadOnly && <Link href={"/exam-admin/" + id + "/questions/new"} className="btn btn-primary" style={{ fontWeight: 700 }}>Add Your First Question</Link>}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column" }}>
              {questions.map((q, i) => (
                <div key={q.id} style={{ padding: "2rem", borderBottom: i === questions.length - 1 ? "none" : "1px solid var(--border)", background: i % 2 === 0 ? "white" : "rgba(248, 250, 252, 0.5)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "1.5rem" }}>
                    <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
                      <span style={{ width: "28px", height: "28px", borderRadius: "8px", background: "var(--primary)", color: "white", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "0.875rem", fontWeight: 800 }}>{i + 1}</span>
                      <span className="badge badge-info" style={{ textTransform: "uppercase", fontSize: "0.65rem", fontWeight: 800, letterSpacing: "0.05em" }}>{q.question_type.replace("_", " ")}</span>
                      <span style={{ fontSize: "0.875rem", fontWeight: 700, color: "var(--muted-foreground)" }}>{q.marks} Marks</span>
                    </div>
                    {!isReadOnly && (
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <Link href={`/exam-admin/${id}/questions/${q.id}/edit`} className="btn btn-ghost" style={{ color: "var(--primary)", padding: "0.5rem", borderRadius: "8px", background: "rgba(37, 99, 235, 0.05)" }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        </Link>
                        <button onClick={() => handleDelete(q.id)} className="btn btn-ghost" style={{ color: "var(--destructive)", padding: "0.5rem", borderRadius: "8px", background: "rgba(239, 68, 68, 0.05)" }}>
                          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                        </button>
                      </div>
                    )}
                  </div>
                  <p style={{ fontSize: "1.125rem", fontWeight: 600, marginBottom: "2rem", lineHeight: 1.6, color: "var(--foreground)" }}>{q.text}</p>
                  {q.options && q.options.length > 0 && (
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "1rem" }}>
                      {q.options.map((o) => (
                        <div key={o.id} style={{ padding: "1rem 1.25rem", borderRadius: "12px", border: "1px solid var(--border)", background: o.is_correct ? "rgba(16, 185, 129, 0.08)" : "white", borderColor: o.is_correct ? "rgba(16, 185, 129, 0.3)" : "var(--border)", display: "flex", alignItems: "center", gap: "1rem", boxShadow: o.is_correct ? "0 2px 4px rgba(16, 185, 129, 0.05)" : "none" }}>
                          <div style={{ width: "20px", height: "20px", borderRadius: "50%", border: "2px solid", borderColor: o.is_correct ? "var(--success)" : "var(--muted-foreground)", display: "flex", alignItems: "center", justifyContent: "center", color: o.is_correct ? "var(--success)" : "var(--muted-foreground)" }}>
                            {o.is_correct && <div style={{ width: "10px", height: "10px", borderRadius: "50%", background: "currentColor" }}></div>}
                          </div>
                          <span style={{ fontSize: "0.9375rem", color: o.is_correct ? "var(--success)" : "inherit", fontWeight: o.is_correct ? 700 : 500 }}>{o.option_text}</span>
                          {o.is_correct && <span style={{ marginLeft: "auto", fontSize: "0.65rem", fontWeight: 800, textTransform: "uppercase", color: "var(--success)", letterSpacing: "0.05em" }}>Correct</span>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      {showImportModal && (
        <ImportQuestionsModal
          examId={id}
          onClose={() => setShowImportModal(false)}
          onSuccess={fetchExam}
        />
      )}
    </DashboardLayout>
  );
}
