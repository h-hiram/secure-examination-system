"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api, Exam } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import toast from "react-hot-toast";

import { Skeleton } from "@/components/Skeleton";

export default function ExamPreviewPage() {
  const params = useParams();
  const id = Number(params.id);
  const { user, loading: authLoading } = useAuth();
  const [exam, setExam] = useState<Exam | null>(null);
  const [instructions, setInstructions] = useState<{ instructions: string[]; consent_notice: string } | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [step, setStep] = useState<"idle" | "permissions" | "rules">("idle");
  const [permissionError, setPermissionError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    if (!id) return;
    Promise.all([
      api<Exam>("/exams/" + id).catch(() => null),
      api<{ instructions: string[]; consent_notice: string }>("/system/instructions").catch(() => null),
    ]).then(([e, inst]) => {
      setExam(e || null);
      setInstructions(inst || null);
    }).finally(() => setLoading(false));
  }, [id]);

  const handleStart = () => {
    if (status !== "active") return;
    setPermissionError(null);
    setStep("permissions");
  };

  if (authLoading || loading) {
    return (
      <div className="app-shell">
        <nav className="nav">
          <Skeleton variant="text" width={200} height={24} />
        </nav>
        <main className="main-content">
          <div className="card" style={{ marginBottom: '1.5rem' }}>
            <Skeleton variant="text" width="40%" height={32} />
            <Skeleton variant="text" width="60%" height={20} style={{ marginTop: '1rem' }} />
          </div>
          <div className="card">
            <Skeleton variant="rect" height={300} />
          </div>
        </main>
      </div>
    );
  }

  if (!user || user.role !== "student") return <div className="main-content">Access denied.</div>;
  
  if (!exam) return <div className="main-content">Exam not found.</div>;

  const status = exam.status;
  const statusLabel = status === "not_started" ? "Upcoming" : status === "active" ? "In Progress" : "Completed";
  const canStart = status === "active";

  return (
    <div className="app-shell">
      <nav className="nav">
        <Link href="/student" className="brand">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-shield-check"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>
          SecureExam
        </Link>
        <div className="nav-links">
          <Link href="/student" className="btn btn-ghost">Back to Dashboard</Link>
        </div>
      </nav>

      <main className="main-content" style={{ maxWidth: '800px' }}>
        <div className="card" style={{ marginBottom: "1.5rem", padding: '2.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.5rem' }}>
            <div>
              <h1 style={{ fontSize: '2rem', fontWeight: 800, marginBottom: '0.5rem' }}>{exam.title}</h1>
              <div style={{ display: 'flex', gap: '1rem', color: 'var(--muted-foreground)', fontSize: '0.875rem' }}>
                <span>Unit: <strong>{exam.unit_code}</strong></span>
                <span>•</span>
                <span>Exam Code: <strong>{exam.exam_code}</strong></span>
              </div>
            </div>
            <span className={"badge " + (status === "active" ? "badge-success" : status === "ended" ? "badge-warning" : "badge-info")} style={{ fontSize: '0.875rem', padding: '0.5rem 1rem' }}>
              {statusLabel}
            </span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem', padding: '1.5rem', background: 'var(--secondary)', borderRadius: 'var(--radius)' }}>
            <div>
              <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--muted-foreground)', marginBottom: '0.25rem' }}>Examiner</p>
              <p style={{ fontWeight: 600 }}>{exam.created_by_name || "-"}</p>
            </div>
            <div>
              <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--muted-foreground)', marginBottom: '0.25rem' }}>Duration</p>
              <p style={{ fontWeight: 600 }}>{exam.duration_minutes} Minutes</p>
            </div>
            <div style={{ gridColumn: 'span 2' }}>
              <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', fontWeight: 700, color: 'var(--muted-foreground)', marginBottom: '0.25rem' }}>Scheduled Start (EAT)</p>
              <p style={{ fontWeight: 600 }}>{formatInKenya(exam.start_at)}</p>
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: '2.5rem' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: "1.5rem" }}>Start checklist</h2>

          <div style={{ display: "grid", gap: "0.75rem", marginBottom: "2rem" }}>
            <div className="card" style={{ padding: "1rem 1.25rem", background: "var(--secondary)" }}>
              <div style={{ fontWeight: 800 }}>1) Permissions</div>
              <div style={{ color: "var(--muted-foreground)", marginTop: "0.25rem" }}>
                When you start, you’ll be asked for webcam and microphone permission. Please allow access.
              </div>
            </div>
            <div className="card" style={{ padding: "1rem 1.25rem", background: "var(--secondary)" }}>
              <div style={{ fontWeight: 800 }}>2) Rules</div>
              <div style={{ color: "var(--muted-foreground)", marginTop: "0.25rem" }}>
                You’ll review the examination rules and consent notice before proceeding.
              </div>
            </div>
          </div>

          <button 
            type="button" 
            className="btn btn-primary" 
            onClick={handleStart} 
            disabled={!canStart}
            style={{ width: '100%', padding: '1rem', fontSize: '1.125rem' }}
          >
            {status !== "active" ? "Examination not yet active" : "Start Examination Now"}
          </button>
          
          {status !== "active" && (
            <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.875rem', color: 'var(--destructive)' }}>
              The start button will be enabled once the examiner activates the session.
            </p>
          )}
        </div>

        {step !== "idle" && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", padding: "1.5rem", zIndex: 80 }}>
            <div className="card" style={{ width: "100%", maxWidth: 620, padding: "1.5rem" }}>
              {step === "permissions" && (
                <>
                  <h3 style={{ marginTop: 0 }}>Permissions required</h3>
                  <p style={{ color: "var(--muted-foreground)" }}>
                    Please allow webcam and microphone access to continue.
                  </p>
                  {permissionError && (
                    <div style={{ marginTop: "0.75rem", background: "rgba(239,68,68,0.08)", color: "var(--destructive)", padding: "0.75rem 1rem", borderRadius: 12, fontWeight: 700 }}>
                      {permissionError}
                    </div>
                  )}
                  <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", marginTop: "1.25rem" }}>
                    <button className="btn btn-secondary" type="button" onClick={() => setStep("idle")}>Cancel</button>
                      <button
                      className="btn btn-primary"
                      type="button"
                      onClick={async () => {
                        setPermissionError(null);

                        if (typeof window !== "undefined" && !window.isSecureContext && window.location.hostname !== "localhost") {
                          setPermissionError("Camera and microphone require a secure (HTTPS) connection. Please contact support.");
                          return;
                        }

                        let stream: MediaStream | null = null;
                        try {
                          stream = await navigator.mediaDevices.getUserMedia({
                            video: { facingMode: "user" },
                            audio: true,
                          });
                          stream.getTracks().forEach((track) => track.stop());
                          setStep("rules");
                        } catch (err: any) {
                          console.error("Media permission error:", err);
                          if (stream) {
                            stream.getTracks().forEach((track) => track.stop());
                            stream = null;
                          }
                          if (err?.name === "NotAllowedError") {
                            setPermissionError("Camera or microphone access was denied. Please check browser and operating system permissions.");
                          } else if (err?.name === "NotFoundError" || err?.name === "NotReadableError") {
                            setPermissionError("No camera or microphone device was found or it is already in use.");
                          } else {
                            setPermissionError("Unable to access camera and microphone. Please ensure they are available and permissions are granted.");
                          }
                        }
                      }}
                    >
                      Continue
                    </button>
                  </div>
                </>
              )}

              {step === "rules" && (
                <>
                  <h3 style={{ marginTop: 0 }}>Examination rules & consent</h3>
                  <p style={{ color: "var(--muted-foreground)" }}>
                    Read the rules carefully. You must consent to proceed.
                  </p>

                  <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 'var(--radius)', padding: '1.25rem', marginTop: "1rem", maxHeight: '300px', overflowY: 'auto' }}>
                    <ul style={{ marginBottom: "1rem", paddingLeft: "1.25rem", color: '#92400e' }}>
                      {(instructions?.instructions || []).map((line: string, i: number) => (
                        <li key={i} style={{ marginBottom: "0.5rem", fontSize: '0.9375rem', lineHeight: 1.5 }}>{line}</li>
                      ))}
                    </ul>
                    <p style={{ fontWeight: 800, color: '#92400e', fontSize: '0.9375rem', margin: 0 }}>{instructions?.consent_notice || ""}</p>
                  </div>

                  <div style={{ marginTop: "1rem" }}>
                    <label className="btn btn-secondary" style={{ width: '100%', justifyContent: 'flex-start', padding: '1rem', cursor: 'pointer', background: accepted ? 'var(--accent)' : 'white', borderColor: accepted ? 'var(--primary)' : 'var(--border)' }}>
                      <input
                        type="checkbox"
                        checked={accepted}
                        onChange={(e) => setAccepted(e.target.checked)}
                        style={{ width: 'auto', marginRight: '1rem' }}
                      />
                      <span style={{ fontWeight: 600 }}>I have read and agree to follow all examination rules.</span>
                    </label>
                  </div>

                  <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", marginTop: "1.25rem" }}>
                    <button className="btn btn-secondary" type="button" onClick={() => setStep("idle")}>Close</button>
                    <button
                      className="btn btn-primary"
                      type="button"
                      disabled={!accepted}
                      onClick={() => router.push("/student/exam/" + id + "/take")}
                    >
                      Continue to exam
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
