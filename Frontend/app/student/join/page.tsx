"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api, Exam } from "@/lib/api";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";

export default function StudentJoinPage() {
  const { user, loading: authLoading } = useAuth();
  const { showAlert } = useAlert();
  const router = useRouter();
  const [examCode, setExamCode] = useState("");
  const [loading, setLoading] = useState(false);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = examCode.trim().toUpperCase();
    if (!code) {
      showAlert("Enter exam code.", "warning");
      return;
    }
    setLoading(true);
    try {
      const exam = await api<Exam>("/exams/by-code/" + code);
      // Save for the dashboard even if not started yet.
      try {
        await api("/student/saved-exams", { method: "POST", body: { exam_id: exam.id } });
      } catch {
        // ignore duplicates / best-effort save
      }
      
      if (exam.status === "not_started") {
        showAlert(`This exam is scheduled for ${new Date(exam.start_at).toLocaleString()}. It will become active at that time.`, "info");
        router.push("/student");
      } else {
        router.push("/student/exam/" + exam.id + "/preview");
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Request failed.";
      showAlert(message + " Check the code or ask your instructor.", "error");
    } finally {
      setLoading(false);
    }
  };

  if (authLoading) return null;
  if (!user || user.role !== "student") return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <div style={{ maxWidth: "600px", margin: "2rem auto" }}>
        <header style={{ marginBottom: "2.5rem", textAlign: "center" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>Join Examination</h1>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>Enter your unique access code to begin your session.</p>
        </header>

        <Card style={{ padding: "2.5rem", borderTop: "4px solid var(--primary)", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1)" }}>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", marginBottom: "2rem" }}>
            <div style={{ width: "64px", height: "64px", borderRadius: "16px", background: "rgba(37, 99, 235, 0.1)", color: "var(--primary)", display: "flex", alignItems: "center", justifyContent: "center", marginBottom: "1.5rem" }}>
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
            </div>
            <h2 style={{ fontSize: "1.5rem", fontWeight: 800, marginBottom: "0.5rem" }}>Secure Exam Access</h2>
            <CardDescription>All sessions are monitored for integrity and compliance with academic standards.</CardDescription>
          </div>

          <form onSubmit={handleJoin}>
            <div style={{ marginBottom: "2rem" }}>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em", color: "var(--muted-foreground)", marginBottom: "0.75rem", textAlign: "center" }}>Access Code</label>
              <Input
                value={examCode}
                onChange={(e) => setExamCode(e.target.value.toUpperCase())}
                placeholder="000-000"
                style={{ 
                  fontSize: "2rem", 
                  padding: "2rem", 
                  textAlign: "center", 
                  letterSpacing: "0.2em", 
                  fontWeight: 900, 
                  background: "var(--secondary)", 
                  border: "2px solid var(--border)",
                  borderRadius: "16px",
                  height: "auto"
                }}
                required
              />
            </div>
            <Button 
              type="submit" 
              loading={loading} 
              style={{ 
                width: "100%", 
                padding: "1.75rem", 
                fontSize: "1.125rem", 
                fontWeight: 700, 
                borderRadius: "14px", 
                boxShadow: "0 4px 12px rgba(37, 99, 235, 0.25)",
                background: "linear-gradient(135deg, var(--primary) 0%, #1d4ed8 100%)"
              }}
            >
              Verify & Join Session
            </Button>
          </form>

          <div style={{ marginTop: "2rem", padding: "1rem", background: "rgba(245, 158, 11, 0.05)", borderRadius: "12px", border: "1px solid rgba(245, 158, 11, 0.2)", display: "flex", gap: "0.75rem" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--warning)" strokeWidth="2" style={{ flexShrink: 0 }}><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <p style={{ fontSize: "0.8125rem", color: "#92400e", lineHeight: 1.5, margin: 0 }}>
              <strong>Important:</strong> Ensure you have a stable internet connection and your webcam is functional before joining.
            </p>
          </div>
        </Card>
      </div>
    </DashboardLayout>
  );
}
