"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatInKenya } from "@/lib/dateUtils";
import toast from "react-hot-toast";

type AttemptResult = {
  id: number;
  exam_id: number;
  submitted_at?: string;
  total_marks_auto?: number;
  total_marks_manual?: number;
  max_marks?: number;
  results_visible?: boolean;
  results_visible_at?: string;
  score_percentage?: number;
  exam?: { title: string; unit_code: string; exam_code: string };
};

import { Skeleton, TableRowSkeleton } from "@/components/Skeleton";
import { ProfileIcon, LogoutIcon } from "@/components/NavIcons";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { DashboardLayout } from "@/components/layout/DashboardLayout";

export default function StudentResultsPage() {
  return (
    <DashboardLayout>
      <Suspense fallback={<div>Loading results...</div>}>
        <StudentResultsContent />
      </Suspense>
    </DashboardLayout>
  );
}

function StudentResultsContent() {
  const { user, loading: authLoading, logout } = useAuth();
  const searchParams = useSearchParams();
  const [results, setResults] = useState<AttemptResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const currentPage = Number(searchParams?.get("page") || "1");
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  const fetchResults = (page = currentPage) => {
    if (!user || user.role !== "student") return;
    setLoading(true);
    api<{ items: AttemptResult[]; total: number; pages: number }>("/attempts/my-results?page=" + page)
      .then((res) => {
        setResults(res.items);
        setTotal(res.total);
        setPages(res.pages);
      })
      .catch(() => toast.error("Failed to load results"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchResults();
  }, [user, currentPage]);

  const handlePageChange = (p: number) => {
    const sp = new URLSearchParams(window.location.search);
    sp.set("page", String(p));
    router.push("?" + sp.toString());
  };

  if (authLoading) {
    return (
      <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
        <div className="card">
          <Skeleton variant="text" width="30%" height={32} style={{ marginBottom: '2rem' }} />
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Exam</th>
                  <th>Unit / Code</th>
                  <th>Submitted</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                <TableRowSkeleton columns={4} />
                <TableRowSkeleton columns={4} />
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (!user || user.role !== "student") return <div className="main-content">Access denied.</div>;

  return (
    <div style={{ maxWidth: "1000px", margin: "0 auto" }}>
      <header style={{ marginBottom: "2.5rem" }}>
        <h1 style={{ fontSize: "2.25rem", fontWeight: 800, marginBottom: "0.5rem" }}>My Results</h1>
        <p style={{ color: "var(--muted-foreground)", fontSize: "1.1rem" }}>View your performance and detailed examination history.</p>
      </header>

      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid var(--border)', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}>
        {loading ? (
          <div className="table-container" style={{ border: 'none', padding: '2rem' }}>
            <table>
              <tbody>
                <TableRowSkeleton columns={4} />
                <TableRowSkeleton columns={4} />
                <TableRowSkeleton columns={4} />
              </tbody>
            </table>
          </div>
        ) : results.length === 0 ? (
          <div style={{ padding: "5rem 2rem", textAlign: "center" }}>
            <div style={{ width: "80px", height: "80px", borderRadius: "24px", background: "var(--accent)", color: "var(--muted-foreground)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 2rem" }}>
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
            </div>
            <h3 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: "0.75rem" }}>No results yet</h3>
            <p style={{ color: "var(--muted-foreground)", marginBottom: "2.5rem", maxWidth: "400px", margin: "0 auto 2.5rem" }}>Complete and submit an examination to see your scores here.</p>
            <Link href="/student" className="btn btn-primary">Go to Dashboard</Link>
          </div>
        ) : (
          <div className="table-container" style={{ border: 'none' }}>
            <table style={{ borderCollapse: 'separate', borderSpacing: '0' }}>
              <thead>
                <tr>
                  <th style={{ background: 'var(--accent)', color: 'var(--muted-foreground)', fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', padding: '1rem 1.5rem' }}>Examination</th>
                  <th style={{ background: 'var(--accent)', color: 'var(--muted-foreground)', fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', padding: '1rem 1.5rem' }}>Unit / Code</th>
                  <th style={{ background: 'var(--accent)', color: 'var(--muted-foreground)', fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', padding: '1rem 1.5rem' }}>Submitted On</th>
                  <th style={{ background: 'var(--accent)', color: 'var(--muted-foreground)', fontWeight: 700, fontSize: '0.75rem', textTransform: 'uppercase', padding: '1rem 1.5rem', textAlign: 'right' }}>Score / Performance</th>
                </tr>
              </thead>
              <tbody style={{ background: 'white' }}>
                {results.map((r) => (
                  <tr key={r.id} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.9375rem', color: 'var(--foreground)' }}>{r.exam?.title || "Untitled Exam"}</div>
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--foreground)' }}>{r.exam?.unit_code}</div>
                      <div style={{ fontSize: '0.8125rem', color: 'var(--muted-foreground)', marginTop: '0.25rem' }}>{r.exam?.exam_code}</div>
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem' }}>
                      <div style={{ fontSize: '0.875rem', fontWeight: 500, color: 'var(--foreground)' }}>{formatInKenya(r.submitted_at)}</div>
                    </td>
                    <td style={{ padding: '1.25rem 1.5rem', textAlign: 'right' }}>
                      {r.results_visible ? (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.75rem' }}>
                          <span className="badge badge-success" style={{ fontSize: '1.1rem', padding: '0.5rem 1.25rem', borderRadius: '10px', fontWeight: 800, boxShadow: '0 4px 6px -1px rgba(16, 185, 129, 0.2)' }}>
                            {r.score_percentage != null ? r.score_percentage + "%" : "Marked"}
                          </span>
                          <Link href={"/student/results/" + r.id + "/review"} className="btn btn-primary" style={{ padding: "0.5rem 1rem", fontSize: "0.875rem", fontWeight: 700, borderRadius: "8px" }}>
                            Review Script
                          </Link>
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.5rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: 'rgba(245, 158, 11, 0.1)', color: 'var(--warning)', padding: '0.4rem 0.75rem', borderRadius: '8px', fontWeight: 700, fontSize: '0.75rem' }}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
                            RELEASE PENDING
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', fontWeight: 600 }}>
                            Awaiting review or official release
                          </div>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pages > 1 && (
          <div style={{ padding: '1.5rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'center', gap: '0.5rem', background: 'var(--secondary)' }}>
            {Array.from({ length: pages }).map((_, i) => (
              <button
                key={i}
                onClick={() => handlePageChange(i + 1)}
                className={`btn btn-sm ${currentPage === i + 1 ? 'btn-primary' : 'btn-secondary'}`}
                style={{ minWidth: '36px', height: '36px', padding: 0 }}
              >
                {i + 1}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
