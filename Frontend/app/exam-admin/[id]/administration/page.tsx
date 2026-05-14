"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, Exam } from "@/lib/api";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import toast from "react-hot-toast";

export default function ExamAdministrationPage() {
  const params = useParams();
  const router = useRouter();
  const id = Number(params.id);
  const { user, loading: authLoading } = useAuth();
  
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);

  // Form states
  const [extendMinutes, setExtendMinutes] = useState<number>(15);
  const [bulkGraceMinutes, setBulkGraceMinutes] = useState<number>(60);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api<Exam>("/exams/" + id)
      .then(setExam)
      .catch(() => toast.error("Failed to load exam"))
      .finally(() => setLoading(false));
  }, [id]);

  const handleExtendTime = async () => {
    if (!exam || extendMinutes <= 0) return;
    if (!confirm(`Are you sure you want to add ${extendMinutes} minutes to the global exam duration for all students?`)) return;
    
    setActionLoading("extend");
    try {
      const res = await api<any>(`/exams/${exam.id}/extend`, {
        method: "POST",
        body: { minutes: extendMinutes }
      });
      toast.success(res.message);
      setExam(res.exam);
    } catch (e: any) {
      toast.error(e?.message || "Failed to extend time.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleBulkUnlock = async () => {
    if (!exam) return;
    if (!confirm(`Are you sure you want to bulk-unlock ALL locked students and give them ${bulkGraceMinutes} minutes?`)) return;
    
    setActionLoading("unlock");
    try {
      const res = await api<any>(`/exams/${exam.id}/bulk-unlock`, {
        method: "POST",
        body: { grace_minutes: bulkGraceMinutes }
      });
      toast.success(res.message);
    } catch (e: any) {
      toast.error(e?.message || "Failed to bulk unlock.");
    } finally {
      setActionLoading(null);
    }
  };

  const handleBulkSubmit = async () => {
    if (!exam) return;
    if (!confirm("Are you sure you want to forcefully submit all unsubmitted attempts that have passed their deadline?")) return;
    
    setActionLoading("submit");
    try {
      const res = await api<any>(`/exams/${exam.id}/bulk-submit`, {
        method: "POST"
      });
      toast.success(res.message);
    } catch (e: any) {
      toast.error(e?.message || "Failed to bulk submit.");
    } finally {
      setActionLoading(null);
    }
  };

  if (authLoading || loading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!user || user.role !== "exam_admin" || !exam) return <DashboardLayout>Access denied or Exam not found.</DashboardLayout>;

  const isActive = exam.status === "active";

  return (
    <DashboardLayout>
      <div style={{ marginBottom: "2rem" }}>
        <Link href={`/exam-admin/${exam.id}`} className="btn btn-ghost" style={{ padding: "0 0.5rem", marginBottom: "1rem", color: "var(--muted-foreground)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>
          Back to Exam Overview
        </Link>
        <h1 style={{ fontSize: "2rem", fontWeight: 800, margin: 0, letterSpacing: "-0.02em" }}>
          Exam Administration
        </h1>
        <p style={{ color: "var(--muted-foreground)", marginTop: "0.25rem", fontSize: "0.95rem" }}>
          {exam.title} ({exam.unit_code}) - Superior actions and bulk operations
        </p>
      </div>

      <div style={{ display: "grid", gap: "1.5rem", gridTemplateColumns: "repeat(auto-fit, minmax(350px, 1fr))" }}>
        
        {/* Time Extension Panel */}
        <div className="card" style={{ padding: "1.5rem", borderTop: "4px solid var(--primary)" }}>
          <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start", marginBottom: "1.25rem" }}>
            <div style={{ background: "rgba(37, 99, 235, 0.1)", color: "var(--primary)", padding: "0.75rem", borderRadius: "12px" }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
            </div>
            <div>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 800, margin: 0 }}>Global Time Extension</h2>
              <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)", margin: "0.25rem 0 0 0", lineHeight: 1.4 }}>
                Add extra minutes to the exam duration for all students globally.
              </p>
            </div>
          </div>
          
          <div style={{ display: "flex", gap: "1rem", alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", marginBottom: "0.5rem", color: "var(--muted-foreground)" }}>
                Minutes to Add
              </label>
              <input
                type="number"
                min="1"
                value={extendMinutes}
                onChange={(e) => setExtendMinutes(parseInt(e.target.value) || 0)}
                className="input"
                style={{ width: "100%", fontSize: "1rem" }}
              />
            </div>
            <button
              onClick={handleExtendTime}
              disabled={actionLoading !== null || extendMinutes <= 0}
              className="btn btn-primary"
              style={{ padding: "0.75rem 1.5rem" }}
            >
              {actionLoading === "extend" ? "Extending..." : "Extend Time"}
            </button>
          </div>
        </div>

        {/* Bulk Unlock Panel */}
        <div className="card" style={{ padding: "1.5rem", borderTop: "4px solid #f59e0b" }}>
          <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start", marginBottom: "1.25rem" }}>
            <div style={{ background: "rgba(245, 158, 11, 0.1)", color: "#f59e0b", padding: "0.75rem", borderRadius: "12px" }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
            </div>
            <div>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 800, margin: 0 }}>Bulk Unlock Students</h2>
              <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)", margin: "0.25rem 0 0 0", lineHeight: 1.4 }}>
                Unlock all currently locked attempts at once with a shared grace period.
              </p>
            </div>
          </div>
          
          <div style={{ display: "flex", gap: "1rem", alignItems: "flex-end" }}>
            <div style={{ flex: 1 }}>
              <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 800, textTransform: "uppercase", marginBottom: "0.5rem", color: "var(--muted-foreground)" }}>
                Grace Period (Minutes)
              </label>
              <input
                type="number"
                min="5"
                value={bulkGraceMinutes}
                onChange={(e) => setBulkGraceMinutes(parseInt(e.target.value) || 0)}
                className="input"
                style={{ width: "100%", fontSize: "1rem" }}
              />
            </div>
            <button
              onClick={handleBulkUnlock}
              disabled={actionLoading !== null || bulkGraceMinutes <= 0}
              className="btn"
              style={{ background: "#f59e0b", color: "white", padding: "0.75rem 1.5rem", border: "none" }}
            >
              {actionLoading === "unlock" ? "Unlocking..." : "Bulk Unlock"}
            </button>
          </div>
        </div>

        {/* Bulk Force Submit Panel */}
        <div className="card" style={{ padding: "1.5rem", borderTop: "4px solid var(--success)" }}>
          <div style={{ display: "flex", gap: "1rem", alignItems: "flex-start", marginBottom: "1.25rem" }}>
            <div style={{ background: "rgba(16, 185, 129, 0.1)", color: "var(--success)", padding: "0.75rem", borderRadius: "12px" }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </div>
            <div>
              <h2 style={{ fontSize: "1.125rem", fontWeight: 800, margin: 0 }}>Bulk Force Submit</h2>
              <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)", margin: "0.25rem 0 0 0", lineHeight: 1.4 }}>
                Instantly submit all unsubmitted or locked attempts that have passed their deadline to allow grading.
              </p>
            </div>
          </div>
          
          <div style={{ marginTop: "1rem" }}>
            <button
              onClick={handleBulkSubmit}
              disabled={actionLoading !== null}
              className="btn"
              style={{ background: "var(--success)", color: "white", width: "100%", padding: "0.75rem", border: "none" }}
            >
              {actionLoading === "submit" ? "Submitting..." : "Force Submit All Expired"}
            </button>
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
