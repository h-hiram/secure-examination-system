"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/Card";
import { Skeleton } from "@/components/Skeleton";
import { DEMO_FEATURES } from "@/lib/demoMode";
import Link from "next/link";

type SystemStats = {
  total_users: number;
  total_students: number;
  total_exam_admins: number;
  total_exams: number;
  total_attempts: number;
  active_exams: number;
};

export default function AdminDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [stats, setStats] = useState<SystemStats | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    if (!user || user.role !== "system_admin") return;
    
    setLoading(true);
    api<SystemStats>("/system/stats")
      .then(setStats)
      .catch(err => {
        console.error("Failed to load dashboard stats", err);
        setStats({
          total_users: 0, total_students: 0, total_exam_admins: 0,
          total_exams: 0, total_attempts: 0, active_exams: 0
        });
      })
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading || (loading && !stats)) {
    return (
      <DashboardLayout>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '3.5rem' }}>
          {[1, 2, 3].map(i => <Skeleton key={i} variant="rect" height={160} />)}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: '2rem' }}>
          <Skeleton variant="rect" height={400} />
          <Skeleton variant="rect" height={400} />
        </div>
      </DashboardLayout>
    );
  }

  if (!user || user.role !== "system_admin") return <div className="main-content">Access denied.</div>;

  return (
    <DashboardLayout>
      <header style={{ marginBottom: "3rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <h1 style={{ fontSize: "2.25rem", fontWeight: 800, letterSpacing: "-0.025em", color: "var(--foreground)" }}>System Overview</h1>
            <p style={{ color: "var(--muted-foreground)", fontSize: "1.0625rem", marginTop: "0.25rem" }}>Monitor system-wide activity and administrative control.</p>
          </div>
        </div>
      </header>

      {/* Stats Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.5rem', marginBottom: '3.5rem' }}>
        <Card style={{ borderLeft: "4px solid var(--primary)", position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', right: '-10px', top: '-10px', opacity: 0.05 }}>
            <svg width="120" height="120" viewBox="0 0 24 24" fill="currentColor"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
          </div>
          <CardHeader>
            <CardDescription className="tracking-wide uppercase" >User Base</CardDescription>
            <CardTitle className="text-4xl">{stats?.total_users}</CardTitle>
          </CardHeader>
          <CardContent>
            <div style={{ display: 'flex', gap: '1rem', fontSize: '0.875rem' }}>
              <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{stats?.total_students} Students</span>
              <span style={{ color: 'var(--muted-foreground)' }}>•</span>
              <span style={{ color: 'var(--warning)', fontWeight: 600 }}>{stats?.total_exam_admins} Admins</span>
            </div>
          </CardContent>
        </Card>

        <Card style={{ borderLeft: "4px solid var(--success)", position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', right: '-10px', top: '-10px', opacity: 0.05 }}>
            <svg width="120" height="120" viewBox="0 0 24 24" fill="currentColor"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>
          </div>
          <CardHeader>
            <CardDescription className="tracking-wide uppercase">Examinations</CardDescription>
            <CardTitle className="text-4xl">{stats?.total_exams}</CardTitle>
          </CardHeader>
          <CardContent>
            <div style={{ display: 'flex', gap: '1rem', fontSize: '0.875rem' }}>
              <span style={{ color: 'var(--success)', fontWeight: 600 }}>{stats?.active_exams} Active Sessions</span>
            </div>
          </CardContent>
        </Card>

        <Card style={{ borderLeft: "4px solid var(--info)", position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', right: '-10px', top: '-10px', opacity: 0.05 }}>
            <svg width="120" height="120" viewBox="0 0 24 24" fill="currentColor"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
          </div>
          <CardHeader>
            <CardDescription className="tracking-wide uppercase">Submissions</CardDescription>
            <CardTitle className="text-4xl">{stats?.total_attempts}</CardTitle>
          </CardHeader>
          <CardContent>
            <p style={{ fontSize: '0.875rem', color: 'var(--muted-foreground)' }}>Total examination attempts recorded</p>
          </CardContent>
        </Card>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem' }}>
        <section>
          <h3 style={{ marginBottom: '1.5rem', fontSize: '1.25rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>
            Quick Management
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem' }}>
            {DEMO_FEATURES.canManageUsers && (
              <Link href="/admin/users">
                <Card className="dashboard-action-card" style={{ cursor: 'pointer', transition: 'all 0.2s' }}>
                  <CardContent>
                    <div style={{ padding: "1.5rem" }}>
                    <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(37, 99, 235, 0.1)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
                    </div>
                    <h4 style={{ fontWeight: 700, marginBottom: '0.25rem' }}>User Directory</h4>
                    <p style={{ fontSize: '0.8125rem', color: 'var(--muted-foreground)', lineHeight: 1.4 }}>Manage student and administrator accounts.</p>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            )}
            
            <Link href="/admin/audit-logs">
              <Card className="dashboard-action-card" style={{ cursor: 'pointer', transition: 'all 0.2s' }}>
                <CardContent>
                  <div style={{ padding: "1.5rem" }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(37, 99, 235, 0.08)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                  </div>
                  <h4 style={{ fontWeight: 700, marginBottom: '0.25rem' }}>Audit Logs</h4>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--muted-foreground)', lineHeight: 1.4 }}>Review administrative activity and integrity records.</p>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Link href="/admin/configuration">
              <Card className="dashboard-action-card" style={{ cursor: 'pointer', transition: 'all 0.2s' }}>
                <CardContent>
                  <div style={{ padding: "1.5rem" }}>
                  <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(37, 99, 235, 0.08)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
                  </div>
                  <h4 style={{ fontWeight: 700, marginBottom: '0.25rem' }}>Configuration</h4>
                  <p style={{ fontSize: '0.8125rem', color: 'var(--muted-foreground)', lineHeight: 1.4 }}>Set warning thresholds and results release rules.</p>
                  </div>
                </CardContent>
              </Card>
            </Link>

            <Card className="dashboard-action-card" style={{ opacity: 0.7 }}>
              <CardContent>
                <div style={{ padding: "1.5rem" }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: 'rgba(100, 116, 139, 0.1)', color: 'var(--muted-foreground)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1rem' }}>
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
                </div>
                <h4 style={{ fontWeight: 700, marginBottom: '0.25rem' }}>System Tools</h4>
                <p style={{ fontSize: '0.8125rem', color: 'var(--muted-foreground)', lineHeight: 1.4 }}>Database maintenance and API integrations.</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
