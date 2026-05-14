"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { api, Exam, ExamAttempt } from "@/lib/api";
import { formatInKenya, parseUTC } from "@/lib/dateUtils";
import { getResumableAttempt, formatDeadlineCountdown } from "@/lib/resumeService";

type SavedExam = {
  id: number;
  exam_id: number;
  created_at?: string;
  exam: Exam;
};

export default function StudentExamsPage() {
  const { user, loading } = useAuth();
  const [items, setItems] = useState<SavedExam[]>([]);
  const [fetching, setFetching] = useState(true);
  // Map exam_id -> pending attempt (personal window or in-progress)
  const [pendingMap, setPendingMap] = useState<Record<number, ExamAttempt>>({});
  const isAuthorized = !!user && user.role === "student";

  useEffect(() => {
    if (loading || !isAuthorized) return;
    setFetching(true);

    // Fetch saved exams and pending attempts in parallel
    Promise.all([
      api<{ items: SavedExam[] }>("/student/saved-exams"),
      api<{ items: any[] }>("/attempts/my-pending").catch(() => ({ items: [] })),
    ])
      .then(([savedRes, pendingRes]) => {
        setItems(savedRes.items || []);
        // Build a map of exam_id -> attempt for quick lookup
        const map: Record<number, ExamAttempt> = {};
        for (const a of (pendingRes.items || [])) {
          if (a.exam_id) map[a.exam_id] = a;
        }
        setPendingMap(map);
      })
      .finally(() => setFetching(false));
  }, [loading, isAuthorized]);

  if (loading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!isAuthorized) return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <div style={{ maxWidth: 1100, margin: "0 auto" }}>
        <header style={{ marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>Scheduled Exams</h1>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>
            Exams you have saved by code. Upcoming exams will show a countdown and unlock at start time.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Upcoming & Active Exams</CardTitle>
            <CardDescription>These exams are scheduled for you to take. They disappear once completed.</CardDescription>
          </CardHeader>
          <CardContent>
            {fetching ? (
              <div style={{ color: "var(--muted-foreground)" }}>Loading...</div>
            ) : items.length === 0 ? (
              <div style={{ padding: "3rem", textAlign: "center", color: "var(--muted-foreground)", background: "var(--secondary)", borderRadius: "12px", border: "1px dashed var(--border)" }}>
                <div style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem", color: "var(--foreground)" }}>No scheduled exams</div>
                <p>Enter an exam code from your dashboard to save it here for later.</p>
                <Link href="/student" style={{ marginTop: "1.5rem", display: "inline-block" }}>
                  <Button variant="outline">Go to Dashboard</Button>
                </Link>
              </div>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {items.map((it) => (
                  <SavedExamRow
                    key={it.id}
                    exam={it.exam}
                    pendingAttempt={pendingMap[it.exam.id] ?? null}
                  />
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

function SavedExamRow({ exam, pendingAttempt }: { exam: Exam; pendingAttempt: ExamAttempt | null }) {
  const [now, setNow] = useState(Date.now());
  const [personalCountdown, setPersonalCountdown] = useState("");

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const start = exam.start_at ? parseUTC(exam.start_at) : null;
  const ms = start ? start.getTime() - now : null;
  const countdown = useMemo(() => {
    if (!ms || ms <= 0) return null;
    const totalSec = Math.floor(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${h}h ${m}m ${s}s`;
  }, [ms]);

  // Check if the student has a personal unlock window for this exam
  const resumable = pendingAttempt
    ? getResumableAttempt(pendingAttempt, exam.title, exam.unit_code ?? "")
    : null;

  useEffect(() => {
    if (!resumable) return;
    const tick = () => setPersonalCountdown(formatDeadlineCountdown(resumable.personal_deadline));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [resumable]);

  const isActive = exam.status === "active";
  const canStart = isActive || !!resumable;

  return (
    <div
      className="card"
      style={{
        padding: "1rem 1.25rem",
        display: "flex",
        justifyContent: "space-between",
        gap: "1rem",
        alignItems: "center",
        borderLeft: resumable ? "4px solid #059669" : undefined,
        background: resumable ? "rgba(5,150,105,0.04)" : undefined,
      }}
    >
      <div style={{ minWidth: 0 }}>
        <div style={{ fontWeight: 900, fontSize: "1rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {exam.title}
        </div>
        <div style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)", marginTop: "0.25rem" }}>
          {exam.unit_code} • {exam.exam_code} • Starts: {formatInKenya(exam.start_at)}
        </div>
        {exam.status === "not_started" && countdown && (
          <div style={{ marginTop: "0.5rem", fontSize: "0.8125rem", color: "var(--warning)", fontWeight: 700 }}>
            Starts in: {countdown}
          </div>
        )}
        {/* Personal window badge */}
        {resumable && (
          <div style={{ marginTop: "0.5rem", display: "flex", alignItems: "center", gap: "0.5rem" }}>
            <span style={{
              fontSize: "0.7rem", fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.05em",
              background: "#059669", color: "white", padding: "0.15rem 0.5rem", borderRadius: "4px"
            }}>
              Reopened
            </span>
            <span style={{ fontSize: "0.8125rem", color: "#059669", fontWeight: 700 }}>
              Personal window: {personalCountdown} remaining
            </span>
          </div>
        )}
      </div>

      <div style={{ display: "flex", gap: "0.5rem", flexShrink: 0 }}>
        <Link href={`/student/exam/${exam.id}/preview`} className="btn btn-secondary">
          Open
        </Link>
        <Link
          href={`/student/exam/${exam.id}/take`}
          className="btn btn-primary"
          style={{
            pointerEvents: canStart ? "auto" : "none",
            opacity: canStart ? 1 : 0.5,
            background: resumable ? "#059669" : undefined,
          }}
        >
          {resumable ? "Resume Exam" : "Start"}
        </Link>
      </div>
    </div>
  );
}
