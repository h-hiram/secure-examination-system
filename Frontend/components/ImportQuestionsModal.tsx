"use client";

import React, { useState, useEffect } from "react";
import { api, Exam, Question } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import toast from "react-hot-toast";

interface ImportQuestionsModalProps {
  examId: number;
  onClose: () => void;
  onSuccess: () => void;
}

export const ImportQuestionsModal = ({ examId, onClose, onSuccess }: ImportQuestionsModalProps) => {
  const [activeTab, setActiveTab] = useState<"bank" | "file">("bank");
  const [allExams, setAllExams] = useState<Exam[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [examToImport, setExamToImport] = useState<Exam | null>(null);
  const [loadingExams, setLoadingExams] = useState(false);
  const [importing, setImporting] = useState(false);
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    if (activeTab === "bank") {
      setLoadingExams(true);
      // Backend returns { items: [], total: ... }
      api<{ items: Exam[] }>("/exams?per_page=100")
        .then((res) => {
          const exams = res.items || [];
          setAllExams(exams.filter((e) => e.id !== examId));
        })
        .catch(() => toast.error("Failed to load exams."))
        .finally(() => setLoadingExams(false));
    }
  }, [activeTab, examId]);

  useEffect(() => {
    if (selectedExamId) {
      api<Exam>("/exams/" + selectedExamId).then(setExamToImport);
    } else {
      setExamToImport(null);
    }
  }, [selectedExamId]);

  const handleImportFromBank = async (q: Question) => {
    setImporting(true);
    try {
      await api(`/exams/${examId}/questions`, {
        method: "POST",
        body: {
          question_type: q.question_type,
          text: q.text,
          marks: q.marks,
          options: q.options,
        },
      });
      toast.success("Question imported.");
      onSuccess();
    } catch (err: any) {
      toast.error(err.message || "Import failed.");
    } finally {
      setImporting(false);
    }
  };

  const handleFileUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    setImporting(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/exams/${examId}/questions/import-excel`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Import failed");

      toast.success(data.message || "Questions imported successfully.");
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || "Import failed.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div style={{
      position: "fixed",
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: "rgba(0,0,0,0.5)",
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      zIndex: 1000,
      padding: "1rem"
    }}>
      <Card style={{ width: "100%", maxWidth: "800px", maxHeight: "90vh", display: "flex", flexDirection: "column" }}>
        <CardHeader style={{ borderBottom: "1px solid var(--border)", display: "flex", flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
          <CardTitle>Import Questions</CardTitle>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted-foreground)" }}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6L6 18M6 6l12 12"/></svg>
          </button>
        </CardHeader>

        <div style={{ display: "flex", borderBottom: "1px solid var(--border)" }}>
          <button
            onClick={() => setActiveTab("bank")}
            style={{
              flex: 1,
              padding: "1rem",
              background: activeTab === "bank" ? "rgba(37, 99, 235, 0.05)" : "none",
              border: "none",
              borderBottom: activeTab === "bank" ? "2px solid var(--primary)" : "none",
              fontWeight: activeTab === "bank" ? 700 : 500,
              color: activeTab === "bank" ? "var(--primary)" : "var(--muted-foreground)",
              cursor: "pointer"
            }}
          >
            Import from Exam Bank
          </button>
          <button
            onClick={() => setActiveTab("file")}
            style={{
              flex: 1,
              padding: "1rem",
              background: activeTab === "file" ? "rgba(37, 99, 235, 0.05)" : "none",
              border: "none",
              borderBottom: activeTab === "file" ? "2px solid var(--primary)" : "none",
              fontWeight: activeTab === "file" ? 700 : 500,
              color: activeTab === "file" ? "var(--primary)" : "var(--muted-foreground)",
              cursor: "pointer"
            }}
          >
            Import from Excel
          </button>
        </div>

        <CardContent style={{ overflowY: "auto", padding: "1.5rem" }}>
          {activeTab === "bank" ? (
            <div>
              <div className="form-group" style={{ marginBottom: "1.5rem" }}>
                <label style={{ fontWeight: 700, marginBottom: "0.5rem", display: "block" }}>Select Source Exam</label>
                <select
                  value={selectedExamId || ""}
                  onChange={(e) => setSelectedExamId(Number(e.target.value))}
                  style={{ width: "100%", padding: "0.75rem", borderRadius: "8px", border: "1px solid var(--border)" }}
                >
                  <option value="">-- Choose an exam --</option>
                  {allExams.map((e) => (
                    <option key={e.id} value={e.id}>{e.title} ({e.unit_code})</option>
                  ))}
                </select>
              </div>

              {examToImport && (
                <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
                  <h4 style={{ fontWeight: 700 }}>Questions in {examToImport.title}</h4>
                  {(examToImport.questions || []).length === 0 ? (
                    <p style={{ textAlign: "center", color: "var(--muted-foreground)", padding: "2rem" }}>No questions found in this exam.</p>
                  ) : (
                    examToImport.questions?.map((q) => (
                      <div key={q.id} style={{ padding: "1rem", border: "1px solid var(--border)", borderRadius: "12px", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", gap: "0.5rem", marginBottom: "0.25rem" }}>
                            <span style={{ fontSize: "0.7rem", background: "var(--accent)", padding: "0.1rem 0.4rem", borderRadius: "4px", fontWeight: 700 }}>{q.question_type}</span>
                            <span style={{ fontSize: "0.7rem", color: "var(--muted-foreground)" }}>{q.marks} Marks</span>
                          </div>
                          <p style={{ margin: 0, fontSize: "0.9rem", fontWeight: 600 }}>{q.text}</p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => handleImportFromBank(q)}
                          disabled={importing}
                          style={{ flexShrink: 0 }}
                        >
                          Import
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "1rem" }}>
              <div style={{ marginBottom: "2rem", padding: "1.5rem", background: "var(--accent)", borderRadius: "12px", textAlign: "left" }}>
                <h4 style={{ fontWeight: 700, marginBottom: "0.75rem" }}>Excel Format Instructions:</h4>
                <ul style={{ fontSize: "0.875rem", color: "var(--secondary-foreground)", paddingLeft: "1.25rem" }}>
                  <li>Column A: Question Type (single_mcq, multiple_mcq, short_answer, essay)</li>
                  <li>Column B: Question Text</li>
                  <li>Column C: Marks</li>
                  <li>Column D: Option 1 Text</li>
                  <li>Column E: Option 1 Correct? (Y/N)</li>
                  <li>Column F: Option 2 Text</li>
                  <li>Column G: Option 2 Correct? (Y/N)</li>
                  <li>...and so on for more options</li>
                </ul>
              </div>

              <form onSubmit={handleFileUpload}>
                <div style={{
                  border: "2px dashed var(--border)",
                  padding: "3rem 2rem",
                  borderRadius: "16px",
                  marginBottom: "2rem",
                  cursor: "pointer",
                  position: "relative"
                }}>
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    style={{
                      position: "absolute",
                      top: 0,
                      left: 0,
                      width: "100%",
                      height: "100%",
                      opacity: 0,
                      cursor: "pointer"
                    }}
                  />
                  <div style={{ color: "var(--muted-foreground)" }}>
                    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" style={{ marginBottom: "1rem" }}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
                    {file ? (
                      <p style={{ fontWeight: 700, color: "var(--primary)" }}>{file.name}</p>
                    ) : (
                      <>
                        <p style={{ fontWeight: 700, color: "var(--foreground)", marginBottom: "0.25rem" }}>Click to upload or drag and drop</p>
                        <p style={{ fontSize: "0.8125rem" }}>Excel files only (.xlsx, .xls)</p>
                      </>
                    )}
                  </div>
                </div>

                <Button type="submit" disabled={!file || importing} loading={importing} style={{ width: "100%", padding: "1rem" }}>
                  Start Import
                </Button>
              </form>
            </div>
          )}
        </CardContent>

        <div style={{ padding: "1rem 1.5rem", borderTop: "1px solid var(--border)", display: "flex", justifyContent: "flex-end" }}>
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </Card>
    </div>
  );
};
