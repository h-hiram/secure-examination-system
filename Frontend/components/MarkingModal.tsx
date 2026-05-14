"use client";

import { useState, useEffect } from "react";
import { api, ExamAttempt, Exam, Answer } from "@/lib/api";
import toast from "react-hot-toast";

interface MarkingModalProps {
  attemptId: number;
  examId: number;
  onClose: () => void;
  onSaved: (updatedAttempt: ExamAttempt) => void;
}

export default function MarkingModal({ attemptId, examId, onClose, onSaved }: MarkingModalProps) {
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [marks, setMarks] = useState<Record<number, { marks_awarded: string; feedback: string }>>({});

  useEffect(() => {
    const loadData = async () => {
      try {
        const [attemptData, examData] = await Promise.all([
          api<ExamAttempt & { answers?: Answer[] }>("/attempts/" + attemptId),
          api<Exam>("/exams/" + examId),
        ]);
        setAttempt(attemptData);
        setExam(examData);
        const initial: Record<number, { marks_awarded: string; feedback: string }> = {};
        (attemptData.answers || []).forEach((ans) => {
          initial[ans.question_id] = {
            marks_awarded: ans.marks_awarded != null ? String(ans.marks_awarded) : "",
            feedback: ans.feedback ?? "",
          };
        });
        setMarks(initial);
      } catch {
        toast.error("Failed to load attempt or exam.");
        onClose();
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [attemptId, examId, onClose]);

  const saveMarking = async () => {
    if (!attempt) return;
    const marksPayload = Object.entries(marks).map(([qid, v]) => ({
      question_id: Number(qid),
      marks_awarded: v.marks_awarded === "" ? undefined : parseFloat(v.marks_awarded),
      feedback: v.feedback || undefined,
    }));
    setSaving(true);
    try {
      const updated = await api<ExamAttempt>("/attempts/" + attemptId + "/mark-subjective", {
        method: "PUT",
        body: { marks: marksPayload },
      });
      toast.success("Marks saved.");
      onSaved(updated);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save marks.");
    } finally {
      setSaving(false);
    }
  };

  const totalAwarded = Object.values(marks).reduce((acc, v) => acc + (parseFloat(v.marks_awarded) || 0), 0);
  const maxPossible = exam?.questions?.reduce((acc, q) => acc + q.marks, 0) || 0;

  if (loading) return <div className="modal-overlay"><div className="modal-content">Loading marking data...</div></div>;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '800px', width: '100%', maxHeight: '90vh', overflowY: 'auto' }}>
        <header style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'sticky', top: 0, background: 'white', zIndex: 10, padding: '1rem 0', borderBottom: '1px solid var(--border)' }}>
          <div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Marking: {attempt?.user_full_name}</h2>
            <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>{exam?.title} ({exam?.unit_code})</p>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase' }}>Current Total</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 900, color: 'var(--primary)' }}>{totalAwarded.toFixed(1)} <span style={{ fontSize: '0.9rem', color: 'var(--muted-foreground)', fontWeight: 600 }}>/ {maxPossible}</span></div>
          </div>
        </header>

        <div style={{ display: 'grid', gap: '1.5rem' }}>
          {exam?.questions?.map((q) => {
            const ans = attempt?.answers?.find((a) => a.question_id === q.id);
            const m = marks[q.id] || { marks_awarded: "", feedback: "" };
            const isMCQ = q.question_type === "single_mcq" || q.question_type === "multiple_mcq";

            let studentAnswerDisplay = "No answer provided";
            if (ans) {
              if (isMCQ && ans.value_option_ids) {
                try {
                  const selectedIds = JSON.parse(ans.value_option_ids as unknown as string) as number[];
                  const selectedTexts = q.options?.filter(o => selectedIds.includes(o.id)).map(o => o.option_text);
                  studentAnswerDisplay = selectedTexts?.join(", ") || "No options selected";
                } catch {
                  studentAnswerDisplay = "Error parsing MCQ answer";
                }
              } else if (ans.value_text) {
                studentAnswerDisplay = ans.value_text;
              }
            }

            return (
              <div key={q.id} className="card" style={{ padding: '1.25rem', borderLeft: isMCQ ? '4px solid var(--success)' : '4px solid var(--primary)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', marginBottom: '1rem' }}>
                  <div style={{ fontWeight: 700 }}>{q.text}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.25rem' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--muted-foreground)' }}>MAX: {q.marks}</div>
                    {isMCQ && <span style={{ fontSize: '0.65rem', background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: 800 }}>AUTO-GRADED</span>}
                  </div>
                </div>

                <div style={{ marginBottom: '1.25rem', padding: '1rem', background: 'var(--secondary)', borderRadius: '12px', border: '1px solid var(--border)' }}>
                  <div style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--muted-foreground)', marginBottom: '0.5rem', letterSpacing: '0.05em' }}>Candidate's Response:</div>
                  <div style={{ fontSize: '0.9375rem', lineHeight: 1.5, color: 'var(--foreground)', fontWeight: 500 }}>{studentAnswerDisplay}</div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '140px 1fr', gap: '1.5rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Award Marks</label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="number"
                        step="0.5"
                        max={q.marks}
                        min="0"
                        value={m.marks_awarded}
                        onChange={(e) => setMarks({ ...marks, [q.id]: { ...m, marks_awarded: e.target.value } })}
                        disabled={isMCQ}
                        className="input"
                        style={{ 
                          width: '100%', 
                          fontWeight: 800, 
                          fontSize: '1.125rem', 
                          textAlign: 'center', 
                          paddingRight: '2rem',
                          background: isMCQ ? 'rgba(0,0,0,0.02)' : 'white',
                          cursor: isMCQ ? 'not-allowed' : 'text'
                        }}
                      />
                      {isMCQ && (
                        <div style={{ position: 'absolute', right: '0.5rem', top: '50%', transform: 'translateY(-50%)' }} title="System generated marks">
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--success)" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                        </div>
                      )}
                    </div>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 800, color: 'var(--muted-foreground)', textTransform: 'uppercase', marginBottom: '0.5rem' }}>Lecturer Feedback</label>
                    <input
                      type="text"
                      value={m.feedback}
                      onChange={(e) => setMarks({ ...marks, [q.id]: { ...m, feedback: e.target.value } })}
                      className="input"
                      placeholder={isMCQ ? "System graded. Add optional feedback..." : "Enter grading feedback here..."}
                      style={{ width: '100%' }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <footer style={{ marginTop: '2rem', display: 'flex', justifyContent: 'flex-end', gap: '1rem', position: 'sticky', bottom: 0, background: 'white', padding: '1rem 0' }}>
          <button onClick={onClose} className="btn btn-secondary">Cancel</button>
          <button onClick={saveMarking} disabled={saving} className="btn btn-primary">
            {saving ? "Saving..." : "Save Marks"}
          </button>
        </footer>
      </div>
    </div>
  );
}
