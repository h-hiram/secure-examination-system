"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useAlert } from "@/context/AlertContext";
import { api, Exam } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Button } from "@/components/ui/Button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton, TableRowSkeleton } from "@/components/Skeleton";

export default function ExamAdminPage() {
  return (
    <Suspense fallback={<div>Loading dashboard...</div>}>
      <ExamAdminContent />
    </Suspense>
  );
}

function ExamAdminContent() {
  const { user, loading: authLoading } = useAuth();
  const { showAlert } = useAlert();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const currentPage = Number(searchParams?.get("page") || "1");

  const fetchExams = (page = currentPage) => {
    if (!user || user.role !== "exam_admin") return;
    setLoading(true);
    api<{ items: Exam[]; total: number; pages: number }>("/exams?page=" + page)
      .then((res) => {
        setExams(res.items);
        setTotal(res.total);
        setPages(res.pages);
      })
      .catch(() => showAlert("Failed to load exams.", "error"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchExams();
  }, [user, showAlert, currentPage]);

  const handlePageChange = (p: number) => {
    const sp = new URLSearchParams(window.location.search);
    sp.set("page", String(p));
    router.push("?" + sp.toString());
  };

  if (authLoading) return <DashboardLayout>Loading...</DashboardLayout>;
  if (!user || user.role !== "exam_admin") return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <header style={{ marginBottom: "2.5rem", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div>
          <h1 style={{ fontSize: "2rem", fontWeight: 800 }}>Manage Examinations</h1>
          <p style={{ color: "var(--muted-foreground)" }}>Create, edit, and configure your exams.</p>
        </div>
        <Link href="/exam-admin/create">
          <Button size="lg">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" style={{ marginRight: "0.5rem" }}><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Create New Exam
          </Button>
        </Link>
      </header>

      <Card style={{ padding: 0, overflow: 'hidden' }}>
        {loading ? (
          <div className="table-container" style={{ padding: '2rem' }}>
            <table>
              <tbody>
                <TableRowSkeleton columns={5} />
                <TableRowSkeleton columns={5} />
              </tbody>
            </table>
          </div>
        ) : exams.length === 0 ? (
          <div style={{ padding: "5rem 2rem", textAlign: "center" }}>
            <div style={{ width: "80px", height: "80px", borderRadius: "24px", background: "var(--accent)", color: "var(--muted-foreground)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 2rem" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
            </div>
            <h3 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.75rem" }}>No exams found</h3>
            <p style={{ color: "var(--muted-foreground)", marginBottom: "2.5rem", maxWidth: "400px", margin: "0 auto 2.5rem" }}>You haven't created any examinations yet. Get started by clicking the button below.</p>
            <Link href="/exam-admin/create">
              <Button size="lg">Create Your First Exam</Button>
            </Link>
          </div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Exam Code</th>
                  <th>Title & Unit</th>
                  <th>Schedule</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {exams.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <span style={{ background: 'rgba(37, 99, 235, 0.1)', padding: '0.4rem 0.75rem', borderRadius: '6px', fontWeight: 800, fontSize: '0.8125rem', color: 'var(--primary)', letterSpacing: '0.025em' }}>
                        {e.exam_code}
                      </span>
                    </td>
                    <td>
                      <div style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--foreground)' }}>{e.title}</div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>{e.unit_code}</div>
                    </td>
                    <td>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--foreground)' }}>{formatInKenya(e.start_at)}</div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>{e.duration_minutes} Minutes Duration</div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                        <Badge variant={e.status === "active" ? "success" : e.status === "ended" ? "warning" : "info"}>
                          {e.status === "not_started" ? "UPCOMING" : e.status === "active" ? "IN PROGRESS" : "COMPLETED"}
                        </Badge>
                        {(e.pending_grading_count ?? 0) > 0 && (
                          <span style={{ 
                            fontSize: '0.65rem', 
                            background: 'rgba(245, 158, 11, 0.15)', 
                            color: '#92400e', 
                            padding: '0.2rem 0.5rem', 
                            borderRadius: '4px', 
                            fontWeight: 800,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.25rem',
                            width: 'fit-content'
                          }}>
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
                            {e.pending_grading_count} PENDING REVIEW
                          </span>
                        )}
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <Link href={"/exam-admin/" + e.id}>
                          <Button variant="secondary" size="sm">Manage</Button>
                        </Link>
                        <Link href={"/exam-admin/" + e.id + "/administration"}>
                          <Button variant="ghost" size="sm" style={{ color: "#f59e0b" }}>Admin</Button>
                        </Link>
                        <Link href={"/exam-admin/" + e.id + "/attempts"}>
                          <Button variant={(e.pending_grading_count ?? 0) > 0 ? "primary" : "ghost"} size="sm">
                            {(e.pending_grading_count ?? 0) > 0 ? "Grade & Review" : "Results"}
                          </Button>
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div style={{ padding: '1rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'center', gap: '0.5rem' }}>
            {Array.from({ length: pages }).map((_, i) => (
              <Button
                key={i}
                variant={currentPage === i + 1 ? "primary" : "secondary"}
                size="sm"
                onClick={() => handlePageChange(i + 1)}
              >
                {i + 1}
              </Button>
            ))}
          </div>
        )}
      </Card>
    </DashboardLayout>
  );
}
