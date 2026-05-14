"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { api } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";

type ResultItem = {
  id: number;
  exam?: { title: string; unit_code: string; exam_code: string };
  results_visible?: boolean;
  submitted_at?: string;
};

type AttemptDetail = {
  id: number;
  answers?: Array<{ question_id: number; feedback?: string }>;
};

export default function StudentCommentsPage() {
  const { user, loading } = useAuth();
  const [loadingData, setLoadingData] = useState(true);
  const [items, setItems] = useState<Array<{ id: number; examTitle: string; submittedAt?: string; comments: string[] }>>([]);
  const isAuthorized = !!user && user.role === "student";

  useEffect(() => {
    if (loading || !isAuthorized) return;
    setLoadingData(true);
    api<{ items: ResultItem[] }>("/attempts/my-results?per_page=30")
      .then(async (res) => {
        const visible = (res.items || []).filter((r) => r.results_visible);
        const details = await Promise.all(
          visible.map((r) =>
            api<AttemptDetail>("/attempts/" + r.id)
              .then((d) => ({ result: r, detail: d }))
              .catch(() => ({ result: r, detail: { id: r.id, answers: [] } }))
          )
        );
        const mapped = details
          .map(({ result, detail }) => {
            const comments = (detail.answers || []).map((a) => a.feedback?.trim()).filter(Boolean) as string[];
            return {
              id: result.id,
              examTitle: result.exam?.title || "Exam",
              submittedAt: result.submitted_at,
              comments,
            };
          })
          .filter((x) => x.comments.length > 0);
        setItems(mapped);
      })
      .finally(() => setLoadingData(false));
  }, [loading, isAuthorized]);

  if (loading) return <DashboardLayout>Loading…</DashboardLayout>;
  if (!isAuthorized) return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <header style={{ marginBottom: "2.5rem" }}>
          <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>Comments</h1>
          <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>
            Examiner feedback and notes will appear here per exam attempt.
          </p>
        </header>

        <Card>
          <CardHeader>
            <CardTitle>Feedback</CardTitle>
            <CardDescription>Examiner comments from your marked attempts.</CardDescription>
          </CardHeader>
          <CardContent>
            {loadingData ? (
              <div style={{ color: "var(--muted-foreground)" }}>Loading comments…</div>
            ) : items.length === 0 ? (
              <div style={{ color: "var(--muted-foreground)" }}>No comments available yet.</div>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {items.map((it) => (
                  <div key={it.id} className="card" style={{ padding: "1rem 1.25rem" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", gap: "1rem", alignItems: "start" }}>
                      <div>
                        <div style={{ fontWeight: 800 }}>{it.examTitle}</div>
                        <div style={{ fontSize: "0.8125rem", color: "var(--muted-foreground)" }}>
                          Submitted: {it.submittedAt ? formatInKenya(it.submittedAt) : "-"}
                        </div>
                      </div>
                      <Link href={`/student/results/${it.id}/review`} className="btn btn-secondary">Open Review</Link>
                    </div>
                    <ul style={{ marginTop: "0.75rem", paddingLeft: "1.25rem", color: "var(--muted-foreground)" }}>
                      {it.comments.slice(0, 3).map((c, idx) => (
                        <li key={idx}>{c}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}

