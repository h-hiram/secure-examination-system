"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { api } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import { getResumableAttempt, formatDeadlineCountdown, ResumableAttempt } from "@/lib/resumeService";
import { Skeleton } from "@/components/Skeleton";

interface PendingAttempt {
  id: number;
  exam_id: number;
  started_at: string;
  is_locked: boolean;
  submitted_at: string | null;
  warning_count: number;
  personal_deadline?: string;
  unlocked_at?: string;
  lock_reason?: string;
  exam: {
    id: number;
    title: string;
    unit_code: string;
    exam_code: string;
    status: string;
    duration_minutes: number;
  };
}

interface ReopenedItem extends ResumableAttempt {
  started_at: string;
  unlocked_at?: string;
  lock_reason?: string;
}

export default function ReopenedExamsPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<ReopenedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [countdowns, setCountdowns] = useState<Record<number, string>>({});

  const fetchPending = useCallback(() => {
    api<{ items: PendingAttempt[] }>("/attempts/my-pending")
      .then((res) => {
        const reopened: ReopenedItem[] = [];
        for (const a of (res.items || [])) {
          // Only show personally unlocked ones (personal_deadline set), not just live exams
          if (!a.personal_deadline) continue;
          const r = getResumableAttempt(a, a.exam?.title ?? "Exam", a.exam?.unit_code ?? "");
          if (r) {
            reopened.push({
              ...r,
              started_at: a.started_at,
              unlocked_at: a.unlocked_at,
              lock_reason: a.lock_reason,
            });
          }
        }
        setItems(reopened);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!user || user.role !== "student") return;
    fetchPending();
  }, [user, fetchPending]);

  // Tick countdowns every second
  useEffect(() => {
    if (items.length === 0) return;
    const tick = () => {
      const updated: Record<number, string> = {};
      for (const item of items) {
        updated[item.attempt_id] = formatDeadlineCountdown(item.personal_deadline);
      }
      setCountdowns(updated);
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [items]);

  if (authLoading) return <DashboardLayout><div style={{ padding: "2rem" }}>Loading...</div></DashboardLayout>;
  if (!user || user.role !== "student") return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <header style={{ marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>Reopened Exams</h1>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1rem" }}>
            Exams that your lecturer has unlocked specifically for you. Complete and submit before the personal window expires.
          </p>
        </header>

        {loading ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
            <Skeleton variant="rect" height={120} />
            <Skeleton variant="rect" height={120} />
          </div>
        ) : items.length === 0 ? (
          <div style={{
            padding: "4rem 2rem",
            textAlign: "center",
            background: "var(--card)",
            border: "1px dashed var(--border)",
            borderRadius: "var(--radius)",
          }}>
            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"
              style={{ color: "var(--muted-foreground)", margin: "0 auto 1.5rem", display: "block", opacity: 0.4 }}>
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              <polyline points="9 12 11 14 15 10"/>
            </svg>
            <h2 style={{ fontSize: "1.25rem", fontWeight: 700, marginBottom: "0.5rem" }}>No Reopened Exams</h2>
            <p style={{ color: "var(--muted-foreground)", fontSize: "0.9375rem" }}>
              Your lecturer has not reopened any exams for you at this time.
            </p>
            <Link href="/student/exams" className="btn btn-primary" style={{ display: "inline-flex", marginTop: "1.5rem" }}>
              View Scheduled Exams
            </Link>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
            {items.map((item) => {
              const countdown = countdowns[item.attempt_id] ?? `${item.minutes_remaining}m`;
              const isUrgent = item.minutes_remaining <= 15;

              return (
                <div
                  key={item.attempt_id}
                  style={{
                    background: "var(--card)",
                    borderRadius: "var(--radius)",
                    border: `1px solid ${isUrgent ? "#f59e0b" : "#059669"}`,
                    borderLeft: `5px solid ${isUrgent ? "#f59e0b" : "#059669"}`,
                    padding: "1.5rem 2rem",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "1.5rem",
                    boxShadow: isUrgent
                      ? "0 4px 16px rgba(245,158,11,0.12)"
                      : "0 4px 16px rgba(5,150,105,0.08)",
                  }}
                >
                  {/* Left info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem", flexWrap: "wrap" }}>
                      <span style={{
                        fontSize: "0.65rem", fontWeight: 800, textTransform: "uppercase",
                        letterSpacing: "0.06em", padding: "0.2rem 0.6rem", borderRadius: "4px",
                        background: isUrgent ? "#fef3c7" : "#d1fae5",
                        color: isUrgent ? "#92400e" : "#065f46",
                      }}>
                        {isUrgent ? "Expiring Soon" : "Reopened"}
                      </span>
                      <h2 style={{ fontSize: "1.125rem", fontWeight: 800, margin: 0 }}>{item.exam_title}</h2>
                    </div>

                    <p style={{ fontSize: "0.875rem", color: "var(--muted-foreground)", marginBottom: "0.5rem" }}>
                      {item.exam_unit}
                    </p>

                    {item.unlocked_at && (
                      <p style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)" }}>
                        Unlocked by your lecturer on {formatInKenya(item.unlocked_at)}
                      </p>
                    )}

                    {item.warning_count > 0 && (
                      <div style={{
                        marginTop: "0.625rem",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        fontSize: "0.8125rem",
                        color: "#92400e",
                        background: "#fef3c7",
                        padding: "0.25rem 0.75rem",
                        borderRadius: "999px",
                        fontWeight: 600,
                      }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                          <line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>
                        </svg>
                        {item.warning_count} previous violation{item.warning_count !== 1 ? "s" : ""} on record
                      </div>
                    )}
                  </div>

                  {/* Right: countdown + action */}
                  <div style={{ textAlign: "center", flexShrink: 0 }}>
                    <div style={{
                      fontSize: "1.875rem",
                      fontWeight: 900,
                      fontVariantNumeric: "tabular-nums",
                      color: isUrgent ? "#f59e0b" : "#059669",
                      lineHeight: 1,
                      marginBottom: "0.375rem",
                    }}>
                      {countdown}
                    </div>
                    <div style={{ fontSize: "0.7rem", color: "var(--muted-foreground)", fontWeight: 600, textTransform: "uppercase", marginBottom: "1rem" }}>
                      Time Remaining
                    </div>
                    <Link
                      href={`/student/exam/${item.exam_id}/take`}
                      className="btn btn-primary"
                      style={{
                        background: isUrgent ? "#f59e0b" : "#059669",
                        border: "none",
                        fontWeight: 800,
                        fontSize: "0.9375rem",
                        padding: "0.625rem 1.5rem",
                      }}
                    >
                      Resume Exam
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
