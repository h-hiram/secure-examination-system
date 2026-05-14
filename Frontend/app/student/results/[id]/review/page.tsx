"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, Exam, ExamAttempt, Question, Answer } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import { Skeleton } from "@/components/Skeleton";
import toast from "react-hot-toast";

import { DashboardLayout } from "@/components/layout/DashboardLayout";

export default function ResultReviewPage() {
  const params = useParams();
  const attemptId = Number(params.id);
  const { user, loading: authLoading } = useAuth();
  const [attempt, setAttempt] = useState<(ExamAttempt & { answers?: Answer[] }) | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (!attemptId || !user) return;
    
    api<ExamAttempt & { answers?: Answer[] }>("/attempts/" + attemptId)
      .then(async (data) => {
        if (!data.results_visible) {
          toast.error("Results for this examination are not yet available.");
          router.push("/student/results");
          return;
        }
        setAttempt(data);
        const examData = await api<Exam>("/exams/" + data.exam_id);
        setExam(examData);
      })
      .catch(() => {
        toast.error("Failed to load result details.");
        router.push("/student/results");
      })
      .finally(() => setLoading(false));
  }, [attemptId, user, router]);

  if (authLoading) return <DashboardLayout>Loading review...</DashboardLayout>;
  if (!user || user.role !== "student") return <div className="main-content">Access denied.</div>;

  if (loading) return (
    <DashboardLayout>
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        <div className="card" style={{ marginBottom: '2rem' }}><Skeleton variant="rect" height={150} /></div>
        <div className="card"><Skeleton variant="rect" height={400} /></div>
      </div>
    </DashboardLayout>
  );

  if (!attempt || !exam) return <DashboardLayout>Result not found.</DashboardLayout>;

  const questions = exam.questions || [];
  const answers = attempt.answers || [];

  return (
    <DashboardLayout>
      <div style={{ maxWidth: '900px', margin: '0 auto' }}>
        <header style={{ marginBottom: "2rem", display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: "2rem", fontWeight: 800, letterSpacing: "-0.025em" }}>Examination Review</h1>
            <p style={{ color: "var(--muted-foreground)" }}>Detailed breakdown of your performance.</p>
          </div>
          <Link href="/student/results" className="btn btn-secondary">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ marginRight: '0.5rem' }}><path d="M19 12H5"/><path d="m12 19-7-7 7-7"/></svg>
            Back to Results
          </Link>
        </header>

        <div className="card" style={{ marginBottom: '2rem', padding: '2.5rem', borderTop: '4px solid var(--primary)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2.5rem' }}>
            <div>
              <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '0.5rem' }}>{exam.title}</h2>
              <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                <code style={{ background: 'var(--accent)', padding: '0.2rem 0.5rem', borderRadius: '4px', fontWeight: 700, fontSize: '0.8125rem' }}>{exam.exam_code}</code>
                <span style={{ color: 'var(--muted-foreground)', fontSize: '0.9375rem', fontWeight: 500 }}>{exam.unit_code}</span>
              </div>
            </div>
            <div style={{ textAlign: 'right', background: 'var(--accent)', padding: '1.5rem', borderRadius: '16px', minWidth: '180px' }}>
              <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.5rem' }}>Final Score</div>
              <div style={{ fontSize: '3rem', fontWeight: 900, color: 'var(--primary)', lineHeight: 1 }}>
                {attempt.total_marks_manual ?? attempt.total_marks_auto ?? 0}
                <span style={{ fontSize: '1.25rem', color: 'var(--muted-foreground)', fontWeight: 600 }}>/{exam.questions?.reduce((acc, q) => acc + (q.marks || 0), 0)}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1.5rem' }}>
            <div style={{ padding: '1.25rem', background: 'var(--secondary)', borderRadius: '12px', border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Submitted</p>
              <p style={{ fontWeight: 700, fontSize: '0.9375rem' }}>{formatInKenya(attempt.submitted_at)}</p>
            </div>
            <div style={{ padding: '1.25rem', background: 'var(--secondary)', borderRadius: '12px', border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Integrity</p>
              <p style={{ fontWeight: 700, fontSize: '0.9375rem', color: attempt.warning_count > 0 ? 'var(--destructive)' : 'var(--success)' }}>
                {attempt.warning_count} Security Flags
              </p>
            </div>
            <div style={{ padding: '1.25rem', background: 'var(--secondary)', borderRadius: '12px', border: '1px solid var(--border)' }}>
              <p style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--muted-foreground)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Status</p>
              <span className="badge badge-success" style={{ fontWeight: 800 }}>OFFICIALLY GRADED</span>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <h3 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
            Question Breakdown
          </h3>
          {questions.map((q, i) => {
            const ans = answers.find(a => a.question_id === q.id);
            const isManual = q.question_type === "short_answer" || q.question_type === "essay";
            const score = ans?.marks_awarded ?? 0;
            const isCorrect = !isManual ? ans?.is_correct : score > 0;

            return (
              <div key={q.id} className="card" style={{ padding: '2rem', borderLeft: `4px solid ${isCorrect ? 'var(--success)' : 'var(--destructive)'}` }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '1.5rem' }}>
                  <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                    <span style={{ width: '28px', height: '28px', borderRadius: '8px', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.875rem', fontWeight: 800 }}>{i + 1}</span>
                    <span className="badge badge-info" style={{ textTransform: 'uppercase', fontSize: '0.65rem', fontWeight: 800, letterSpacing: '0.05em' }}>{q.question_type.replace('_', ' ')}</span>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontWeight: 800, fontSize: '1.125rem', color: isCorrect ? 'var(--success)' : 'var(--destructive)' }}>{score}</span>
                    <span style={{ color: 'var(--muted-foreground)', fontSize: '0.875rem', fontWeight: 600 }}> / {q.marks} Marks</span>
                  </div>
                </div>

                <p style={{ fontSize: '1.125rem', fontWeight: 600, color: 'var(--foreground)', marginBottom: '1.5rem', lineHeight: 1.5 }}>{q.text}</p>

                <div style={{ background: 'var(--secondary)', padding: '1.5rem', borderRadius: '12px', border: '1px solid var(--border)' }}>
                  <p style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem' }}>Your Response</p>
                  
                  {isManual ? (
                    <div style={{ whiteSpace: 'pre-wrap', fontSize: '0.9375rem', lineHeight: 1.6, color: 'var(--foreground)' }}>
                      {ans?.value_text || <span style={{ color: 'var(--destructive)', fontStyle: 'italic' }}>No response provided.</span>}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                      {(() => {
                        let selectedIds: number[] = [];
                        try {
                          const val = ans?.value_option_ids;
                          if (val) {
                            if (val.startsWith('[')) {
                              selectedIds = JSON.parse(val);
                            } else {
                              selectedIds = [parseInt(val)];
                            }
                          }
                        } catch (e) {
                          console.error("Failed to parse selected IDs", e);
                        }

                        return q.options?.map(o => {
                          const isSelected = selectedIds.includes(o.id);
                          const showCorrect = o.is_correct;
                          const showWrong = isSelected && !o.is_correct;

                          return (
                            <div key={o.id} style={{ 
                              display: 'flex', 
                              alignItems: 'center', 
                              gap: '0.75rem',
                              padding: '0.75rem 1rem',
                              borderRadius: '8px',
                              background: showCorrect ? 'rgba(16, 185, 129, 0.08)' : (showWrong ? 'rgba(239, 68, 68, 0.08)' : 'transparent'),
                              border: `1px solid ${showCorrect ? 'rgba(16, 185, 129, 0.2)' : (showWrong ? 'rgba(239, 68, 68, 0.2)' : 'transparent')}`,
                              color: showCorrect ? 'var(--success)' : (showWrong ? 'var(--destructive)' : 'inherit'),
                              fontWeight: (showCorrect || isSelected) ? 600 : 400
                            }}>
                              <div style={{ 
                                width: '18px', 
                                height: '18px', 
                                borderRadius: '50%', 
                                border: '2px solid',
                                borderColor: showCorrect ? 'var(--success)' : (showWrong ? 'var(--destructive)' : 'var(--border)'),
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}>
                                {isSelected && <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: 'currentColor' }}></div>}
                              </div>
                              <span style={{ fontSize: '0.9375rem' }}>{o.option_text}</span>
                              {showCorrect && <span style={{ fontSize: '0.7rem', marginLeft: 'auto', fontWeight: 800, textTransform: 'uppercase' }}>Correct Choice</span>}
                              {showWrong && <span style={{ fontSize: '0.7rem', marginLeft: 'auto', fontWeight: 800, textTransform: 'uppercase' }}>Your Choice</span>}
                            </div>
                          );
                        });
                      })()}
                    </div>
                  )}
                </div>

                {ans?.feedback && (
                  <div style={{ marginTop: '1.5rem', padding: '1.25rem', background: 'rgba(37, 99, 235, 0.05)', border: '1px solid rgba(37, 99, 235, 0.1)', borderRadius: '12px', color: 'var(--primary)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
                      <p style={{ fontSize: '0.75rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Instructor Feedback</p>
                    </div>
                    <p style={{ fontSize: '0.9375rem', lineHeight: 1.5 }}>{ans.feedback}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}
