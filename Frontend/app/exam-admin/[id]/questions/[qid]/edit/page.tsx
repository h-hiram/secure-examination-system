"use client";

import React, { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, Exam, Question } from "@/lib/api";
import { Skeleton } from "@/components/Skeleton";
import toast from "react-hot-toast";

import { DashboardLayout } from "@/components/layout/DashboardLayout";

const TYPES = [
  { value: "single_mcq", label: "Multiple Choice (Single Answer)", icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg> },
  { value: "multiple_mcq", label: "Multiple Choice (Multiple Answers)", icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><path d="m9 12 2 2 4-4"/></svg> },
  { value: "short_answer", label: "Short Answer", icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> },
  { value: "essay", label: "Long Answer / Essay", icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg> },
];

export default function EditQuestionPage() {
  const params = useParams();
  const examId = Number(params.id);
  const questionId = Number(params.qid);
  
  const { user, loading: authLoading } = useAuth();
  const [exam, setExam] = useState<Exam | null>(null);
  const [questionType, setQuestionType] = useState("single_mcq");
  const [text, setText] = useState("");
  const [marks, setMarks] = useState(2);
  const [options, setOptions] = useState<{ option_text: string; is_correct: boolean }[]>([
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
  ]);
  const [loading, setLoading] = useState(false);
  const [fetchingData, setFetchingData] = useState(true);
  const router = useRouter();

  React.useEffect(() => {
    if (!examId || !questionId) return;
    
    const fetchData = async () => {
      try {
        const examData = await api<Exam>("/exams/" + examId);
        setExam(examData);
        
        const q = (examData.questions || []).find(q => q.id === questionId);
        if (q) {
          setQuestionType(q.question_type);
          setText(q.text);
          setMarks(q.marks);
          if (q.options && q.options.length > 0) {
            setOptions(q.options.map(o => ({ option_text: o.option_text, is_correct: o.is_correct })));
          }
        }
      } catch (err) {
        toast.error("Failed to load data.");
      } finally {
        setFetchingData(false);
      }
    };
    
    fetchData();
  }, [examId, questionId]);

  const addOption = () => setOptions((o) => [...o, { option_text: "", is_correct: false }]);
  const updateOption = (i: number, field: "option_text" | "is_correct", value: string | boolean) => {
    setOptions((o) => o.map((opt, j) => (j === i ? { ...opt, [field]: value } : opt)));
  };
  const removeOption = (i: number) => {
    if (options.length <= 1) return;
    setOptions((o) => o.filter((_, j) => j !== i));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) {
      toast.error("Question text required.");
      return;
    }
    if ((questionType === "single_mcq" || questionType === "multiple_mcq") && options.some((o) => !o.option_text.trim())) {
      toast.error("All options must have text.");
      return;
    }
    if ((questionType === "single_mcq" || questionType === "multiple_mcq") && !options.some((o) => o.is_correct)) {
      toast.error("Mark at least one option as correct.");
      return;
    }
    
    setLoading(true);
    try {
      await api(`/exams/${examId}/questions/${questionId}`, {
        method: "PUT",
        body: {
          question_type: questionType,
          text: text.trim(),
          marks,
          options: (questionType === "single_mcq" || questionType === "multiple_mcq") ? options : undefined,
        },
      });
      
      toast.success("Question updated successfully.");
      router.push("/exam-admin/" + examId + "/questions");
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to update question.");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!user || user.role !== "exam_admin") return <div className="main-content">Access denied.</div>;
  
  if (fetchingData) return (
    <DashboardLayout>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <div className="card"><Skeleton variant="rect" height={400} /></div>
      </div>
    </DashboardLayout>
  );

  const isReadOnly = exam?.status === "active" || exam?.status === "ended";

  return (
    <DashboardLayout>
      <div style={{ maxWidth: '800px', margin: '0 auto' }}>
        <header style={{ marginBottom: "2rem" }}>
          <Link href={"/exam-admin/" + examId + "/questions"} style={{ color: "var(--muted-foreground)", display: "flex", alignItems: "center", gap: "0.25rem", textDecoration: "none", fontSize: "0.875rem", fontWeight: 600, marginBottom: '0.5rem' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
            Back to Questions
          </Link>
          <h1 style={{ fontSize: "2rem", fontWeight: 800, letterSpacing: "-0.025em" }}>Edit Question</h1>
          <p style={{ color: "var(--muted-foreground)" }}>{exam?.title}</p>
        </header>

        {isReadOnly ? (
          <div className="card" style={{ textAlign: 'center', padding: '4rem 2rem', borderTop: '4px solid var(--destructive)' }}>
            <div style={{ color: 'var(--destructive)', marginBottom: '1.5rem' }}>
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Questions Cannot Be Edited</h2>
            <p style={{ color: 'var(--muted-foreground)', marginTop: '1rem', fontSize: '1.1rem' }}>
              This exam is already {exam?.status}. You cannot modify questions in an active or completed examination.
            </p>
            <Link href={"/exam-admin/" + examId + "/questions"} className="btn btn-primary" style={{ marginTop: '2rem', padding: '0.75rem 2rem' }}>Back to Questions</Link>
          </div>
        ) : (
          <div className="card" style={{ padding: '2.5rem', borderTop: '4px solid var(--primary)', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}>
            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '2.5rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase', display: 'block', marginBottom: '1.25rem', letterSpacing: '0.05em' }}>1. Select Question Type</label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  {TYPES.map((t) => (
                    <div 
                      key={t.value} 
                      onClick={() => setQuestionType(t.value)}
                      style={{ 
                        padding: '1.25rem', 
                        borderRadius: '16px', 
                        border: '2px solid',
                        borderColor: questionType === t.value ? 'var(--primary)' : 'var(--border)',
                        background: questionType === t.value ? 'rgba(37, 99, 235, 0.05)' : 'white',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '1.25rem',
                        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                        boxShadow: questionType === t.value ? '0 4px 6px -1px rgba(37, 99, 235, 0.1)' : 'none'
                      }}
                      className="type-selector"
                    >
                        <span style={{ fontSize: '1.75rem', color: questionType === t.value ? 'var(--primary)' : 'var(--muted-foreground)' }}>{t.icon}</span>
                      <span style={{ fontWeight: 700, fontSize: '0.9375rem', color: questionType === t.value ? 'var(--primary)' : 'inherit' }}>{t.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: '2.5rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>2. Question Content</label>
                <textarea 
                  value={text} 
                  onChange={(e) => setText(e.target.value)} 
                  placeholder="Enter the question text here..."
                  rows={4} 
                  required
                  style={{ fontSize: '1.125rem', padding: '1.5rem', borderRadius: '12px', background: 'var(--secondary)', border: '1px solid var(--border)', fontWeight: 500 }}
                />
              </div>

              <div className="form-group" style={{ maxWidth: '240px', marginBottom: '2.5rem' }}>
                <label style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>3. Assign Marks</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', background: 'var(--secondary)', padding: '0.5rem 1rem', borderRadius: '12px', border: '1px solid var(--border)' }}>
                  <input 
                    type="number" 
                    min={0.5} 
                    step={0.5} 
                    value={marks} 
                    onChange={(e) => setMarks(parseFloat(e.target.value) || 1)} 
                    style={{ fontWeight: 800, fontSize: '1.5rem', textAlign: 'center', background: 'transparent', border: 'none', width: '80px' }}
                  />
                  <span style={{ fontWeight: 700, color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>POINTS</span>
                </div>
              </div>

              {(questionType === "single_mcq" || questionType === "multiple_mcq") && (
                <div style={{ marginBottom: '3rem', padding: '2rem', background: 'rgba(248, 250, 252, 0.8)', borderRadius: '20px', border: '1px solid var(--border)' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase', display: 'block', marginBottom: '1.5rem', letterSpacing: '0.05em' }}>4. Configure Options</label>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    {options.map((opt, i) => (
                      <div key={i} style={{ display: "flex", gap: "1.25rem", alignItems: "center" }}>
                        <div style={{ 
                          width: '36px', 
                          height: '36px', 
                          borderRadius: '10px', 
                          background: opt.is_correct ? 'var(--success)' : 'white', 
                          color: opt.is_correct ? 'white' : 'var(--muted-foreground)',
                          border: '2px solid',
                          borderColor: opt.is_correct ? 'var(--success)' : 'var(--border)',
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'center',
                          fontSize: '0.9375rem',
                          fontWeight: 800,
                          boxShadow: opt.is_correct ? '0 4px 6px -1px rgba(16, 185, 129, 0.2)' : 'none'
                        }}>
                          {String.fromCharCode(65 + i)}
                        </div>
                        <input
                          value={opt.option_text}
                          onChange={(e) => updateOption(i, "option_text", e.target.value)}
                          placeholder={`Enter option ${String.fromCharCode(65 + i)}...`}
                          style={{ flex: 1, padding: '1rem 1.25rem', borderRadius: '12px', border: '1px solid var(--border)', fontWeight: 500 }}
                        />
                        <label style={{ display: "flex", alignItems: "center", gap: "0.75rem", cursor: 'pointer', whiteSpace: "nowrap", background: opt.is_correct ? 'rgba(16, 185, 129, 0.08)' : 'transparent', padding: '0.5rem 1rem', borderRadius: '10px', border: '1px solid', borderColor: opt.is_correct ? 'rgba(16, 185, 129, 0.2)' : 'transparent', transition: 'all 0.2s' }}>
                          <input 
                            type={questionType === "single_mcq" ? "radio" : "checkbox"} 
                            name="correct_option"
                            checked={opt.is_correct} 
                            onChange={(e) => {
                              if (questionType === "single_mcq") {
                                setOptions(options.map((o, idx) => ({ ...o, is_correct: idx === i })));
                              } else {
                                updateOption(i, "is_correct", e.target.checked);
                              }
                            }} 
                            style={{ width: '18px', height: '18px' }}
                          />
                          <span style={{ fontSize: '0.875rem', fontWeight: 700, color: opt.is_correct ? 'var(--success)' : 'var(--muted-foreground)' }}>CORRECT</span>
                        </label>
                        <button 
                          type="button" 
                          className="btn btn-ghost" 
                          style={{ color: 'var(--destructive)', padding: '0.5rem', borderRadius: '10px', background: 'rgba(239, 68, 68, 0.05)' }} 
                          onClick={() => removeOption(i)}
                          disabled={options.length <= 2}
                        >
                          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                        </button>
                      </div>
                    ))}
                  </div>
                  
                  <button 
                    type="button" 
                    className="btn btn-secondary" 
                    style={{ marginTop: "2rem", width: '100%', borderStyle: 'dashed', background: 'white', borderRadius: '12px', padding: '1rem', fontWeight: 700, color: 'var(--primary)' }} 
                    onClick={addOption}
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: '0.5rem' }}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="12" y2="12"/></svg>
                    Add Another Option
                  </button>
                </div>
              )}

              <div style={{ marginTop: '4rem', paddingTop: '2.5rem', borderTop: '1px solid var(--border)', display: 'flex', gap: '1.25rem' }}>
                <Link href={"/exam-admin/" + examId + "/questions"} className="btn btn-secondary" style={{ flex: 1, padding: '1.25rem', borderRadius: '14px', fontWeight: 700 }}>Discard Changes</Link>
                <button type="submit" className="btn btn-primary" disabled={loading} style={{ flex: 2, padding: '1.25rem', borderRadius: '14px', fontWeight: 800, fontSize: '1rem', boxShadow: '0 10px 15px -3px rgba(37, 99, 235, 0.2)' }}>
                  {loading ? "Saving..." : "Update Question"}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
