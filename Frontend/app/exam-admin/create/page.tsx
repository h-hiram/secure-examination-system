"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api, Exam, Question } from "@/lib/api";
import { formatInKenyaForDateTimeLocal, parseKenyaDateTimeToISO } from "@/lib/dateUtils";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { ImportQuestionsModal } from "@/components/ImportQuestionsModal";
import { ShareExamCode } from "@/components/ShareExamCode";

const TYPES = [
  { value: "single_mcq", label: "Multiple Choice (Single Answer)", icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/></svg> },
  { value: "multiple_mcq", label: "Multiple Choice (Multiple Answers)", icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><path d="m9 12 2 2 4-4"/></svg> },
  { value: "short_answer", label: "Short Answer", icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg> },
  { value: "essay", label: "Long Answer / Essay", icon: <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg> },
];

type OptionRow = { option_text: string; is_correct: boolean };

export default function CreateExamPage() {
  const { user, loading: authLoading } = useAuth();
  const { showAlert } = useAlert();
  const router = useRouter();
  const [step, setStep] = useState<"details" | "questions">("details");

  const now = new Date();
  const defaultStart = formatInKenyaForDateTimeLocal(new Date(now.getTime() + 60000));

  const [title, setTitle] = useState("");
  const [unitCode, setUnitCode] = useState("");
  const [startAt, setStartAt] = useState(defaultStart);
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [creating, setCreating] = useState(false);
  const [exam, setExam] = useState<Exam | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [questionType, setQuestionType] = useState("single_mcq");
  const [questionText, setQuestionText] = useState("");
  const [questionMarks, setQuestionMarks] = useState(2);
  const [options, setOptions] = useState<OptionRow[]>([
    { option_text: "", is_correct: false },
    { option_text: "", is_correct: false },
  ]);
  const [addingQuestion, setAddingQuestion] = useState(false);

  const addOption = () => setOptions((o) => [...o, { option_text: "", is_correct: false }]);
  const updateOption = (i: number, field: "option_text" | "is_correct", value: string | boolean) => {
    setOptions((o) => o.map((opt, j) => (j === i ? { ...opt, [field]: value } : opt)));
  };
  const removeOption = (i: number) => {
    if (options.length <= 1) return;
    setOptions((o) => o.filter((_, j) => j !== i));
  };

  const resetQuestionForm = () => {
    setQuestionText("");
    setQuestionMarks(2);
    setQuestionType("single_mcq");
    setOptions([
      { option_text: "", is_correct: false },
      { option_text: "", is_correct: false },
    ]);
  };

  const refreshQuestions = async () => {
    if (!exam) return;
    try {
      const updated = await api<Exam>("/exams/" + exam.id);
      setQuestions(updated.questions || []);
    } catch (err) {
      console.error("Failed to refresh questions", err);
    }
  };

  const handleCreateExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !unitCode.trim()) {
      showAlert("Title and unit code are required.", "warning");
      return;
    }
    if (!startAt) {
      showAlert("Start date/time is required.", "warning");
      return;
    }
    setCreating(true);
    try {
      const created = await api<Exam>("/exams", {
        method: "POST",
        body: {
          title: title.trim(),
          unit_code: unitCode.trim(),
          start_at: parseKenyaDateTimeToISO(startAt) || new Date(startAt).toISOString(),
          duration_minutes: durationMinutes,
        },
      });
      setExam(created);
      setStep("questions");
      showAlert("Exam created. Copy the exam code below for the lecturer to share with students. Then add questions.", "success");
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : "Failed to create exam.", "error");
    } finally {
      setCreating(false);
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam) return;
    if (!questionText.trim()) {
      showAlert("Question text is required.", "warning");
      return;
    }
    if ((questionType === "single_mcq" || questionType === "multiple_mcq") && options.some((o) => !o.option_text.trim())) {
      showAlert("All options must have text.", "warning");
      return;
    }
    if ((questionType === "single_mcq" || questionType === "multiple_mcq") && !options.some((o) => o.is_correct)) {
      showAlert("Mark at least one option as correct.", "warning");
      return;
    }
    setAddingQuestion(true);
    try {
      const q = await api<Question>("/exams/" + exam.id + "/questions", {
        method: "POST",
        body: {
          question_type: questionType,
          text: questionText.trim(),
          marks: questionMarks,
          sort_order: questions.length,
          options: (questionType === "single_mcq" || questionType === "multiple_mcq") ? options : undefined,
        },
      });
      setQuestions((prev) => [...prev, q]);
      resetQuestionForm();
      showAlert("Question saved. Add another or finish.", "success");
    } catch (err: unknown) {
      showAlert(err instanceof Error ? err.message : "Failed to save question.", "error");
    } finally {
      setAddingQuestion(false);
    }
  };

  if (authLoading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!user || user.role !== "exam_admin") return <div className="main-content">Access denied.</div>;

  if (step === "details") {
    return (
      <DashboardLayout>
        <div style={{ maxWidth: "600px", margin: "0 auto" }}>
          <header style={{ marginBottom: "2rem" }}>
            <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>Create New Exam</h1>
            <p style={{ color: "var(--muted-foreground)" }}>Enter basic exam details to get started.</p>
          </header>

          <div className="card" style={{ padding: '2rem', borderTop: '4px solid var(--primary)' }}>
            <form onSubmit={handleCreateExam}>
              <div className="form-group">
                <label style={{ fontWeight: 700, fontSize: '0.875rem' }}>Exam title</label>
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Mid-term Exam" required />
              </div>
              <div className="form-group">
                <label style={{ fontWeight: 700, fontSize: '0.875rem' }}>Unit code</label>
                <input value={unitCode} onChange={(e) => setUnitCode(e.target.value)} placeholder="e.g. CS101" required />
              </div>
              <div className="form-group">
                <label style={{ fontWeight: 700, fontSize: '0.875rem' }}>Start date/time (East Africa Time, EAT)</label>
                <input type="datetime-local" value={startAt} onChange={(e) => setStartAt(e.target.value)} required />
                <p style={{ marginTop: "0.5rem", fontSize: "0.8rem", color: "var(--muted-foreground)" }}>Times are in Kenyan local time (UTC+3).</p>
              </div>
              <div className="form-group">
                <label style={{ fontWeight: 700, fontSize: '0.875rem' }}>Duration (minutes)</label>
                <input type="number" min={1} value={durationMinutes} onChange={(e) => setDurationMinutes(parseInt(e.target.value, 10) || 60)} required />
              </div>
              <button type="submit" className="btn btn-primary" disabled={creating} style={{ width: '100%', padding: '1rem', marginTop: '1rem', fontWeight: 700 }}>
                {creating ? "Creating…" : "Create exam & continue"}
              </button>
            </form>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div style={{ maxWidth: "800px", margin: "0 auto" }}>
        <header style={{ marginBottom: "2rem", display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>Add Questions</h1>
            <p style={{ color: "var(--muted-foreground)" }}>{exam!.title} ({exam!.exam_code})</p>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
            <button 
              onClick={() => setShowImportModal(true)} 
              className="btn btn-secondary" 
              style={{ fontWeight: 700 }}
            >
              Import Questions
            </button>
            <Link href={"/exam-admin/" + exam!.id} className="btn btn-primary" style={{ fontWeight: 700 }}>
              Done - View Exam
            </Link>
          </div>
        </header>

        <ShareExamCode examCode={exam!.exam_code} />

        {questions.length > 0 && (
          <div className="card" style={{ marginBottom: "1.5rem", padding: '1.5rem' }}>
            <h3 style={{ marginBottom: "1rem", fontSize: '1.125rem', fontWeight: 800 }}>Questions added ({questions.length})</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {questions.map((q, i) => (
                <div key={q.id} style={{ display: 'flex', alignItems: 'center', gap: '1rem', padding: '0.75rem', background: 'var(--secondary)', borderRadius: '8px', border: '1px solid var(--border)' }}>
                  <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: 'var(--primary)', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 800 }}>{i + 1}</span>
                  <span style={{ fontWeight: 600, flex: 1 }}>{q.text.slice(0, 100)}{q.text.length > 100 ? "…" : ""}</span>
                  <span className="badge badge-info" style={{ fontSize: '0.7rem' }}>{q.question_type}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="card" style={{ padding: '2.5rem', borderTop: '4px solid var(--primary)', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}>
          <form onSubmit={handleAddQuestion}>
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
                value={questionText} 
                onChange={(e) => setQuestionText(e.target.value)} 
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
                  value={questionMarks} 
                  onChange={(e) => setQuestionMarks(parseFloat(e.target.value) || 1)} 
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
              <button type="submit" className="btn btn-primary" disabled={addingQuestion} style={{ flex: 1, padding: '1.25rem', borderRadius: '14px', fontWeight: 800, fontSize: '1rem', boxShadow: '0 10px 15px -3px rgba(37, 99, 235, 0.2)' }}>
                {addingQuestion ? "Saving..." : "Save Question"}
              </button>
              <button type="button" onClick={resetQuestionForm} className="btn btn-secondary" style={{ padding: '1.25rem', borderRadius: '14px', fontWeight: 700 }}>
                Clear Form
              </button>
            </div>
          </form>
        </div>
      </div>
      {showImportModal && exam && (
        <ImportQuestionsModal
          examId={exam.id}
          onClose={() => setShowImportModal(false)}
          onSuccess={refreshQuestions}
        />
      )}
    </DashboardLayout>
  );
}
