"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

interface NavItemProps {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string | number;
}

const NavItem = ({ label, href, icon, badge }: NavItemProps) => {
  const pathname = usePathname();

  // Strip query params from href for matching
  const [hrefPath, hrefQuery] = href.split("?");

  // Overview pages match exactly on the pathname only
  const isOverview = hrefPath === "/student" || hrefPath === "/exam-admin" || hrefPath === "/admin";

  let isActive: boolean;
  if (hrefQuery) {
    // If href has a query string (e.g. ?create=true), match the full href exactly
    isActive = typeof window !== "undefined"
      ? window.location.pathname + window.location.search === href
      : pathname === hrefPath;
  } else if (isOverview) {
    isActive = pathname === hrefPath;
  } else {
    isActive = pathname === hrefPath || pathname.startsWith(hrefPath + "/");
  }
  
  return (
    <Link 
      href={href}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "0.75rem 1rem",
        borderRadius: "12px",
        fontSize: "0.875rem",
        fontWeight: isActive ? 700 : 500,
        color: isActive ? "var(--primary)" : "var(--secondary-foreground)",
        background: isActive ? "rgba(37, 99, 235, 0.08)" : "transparent",
        transition: "all 0.2s cubic-bezier(0.4, 0, 0.2, 1)",
        border: isActive ? "1px solid rgba(37, 99, 235, 0.1)" : "1px solid transparent",
        textDecoration: "none"
      }}
      className="sidebar-link"
    >
      <div style={{ display: "flex", alignItems: "center", gap: "0.875rem" }}>
        <span style={{ 
          color: isActive ? "var(--primary)" : "var(--muted-foreground)",
          display: "flex",
          transform: isActive ? "scale(1.1)" : "scale(1)",
          transition: "transform 0.2s"
        }}>
          {icon}
        </span>
        {label}
      </div>
      {badge !== undefined && (
        <span style={{ 
          fontSize: "0.7rem", 
          fontWeight: 800, 
          background: isActive ? "var(--primary)" : "var(--accent)", 
          color: isActive ? "white" : "var(--muted-foreground)",
          padding: "0.15rem 0.45rem",
          borderRadius: "8px",
          minWidth: "1.25rem",
          textAlign: "center",
          boxShadow: isActive ? "0 2px 4px rgba(37, 99, 235, 0.2)" : "none"
        }}>
          {badge}
        </span>
      )}
    </Link>
  );
};

const SidebarHeader = () => (
  <div style={{ marginBottom: "3rem", padding: "0 0.5rem" }}>
    <Link href="/" style={{ textDecoration: "none" }}>
      <div style={{ 
        display: "flex", 
        alignItems: "center", 
        gap: "0.875rem",
        padding: "0.5rem"
      }}>
        <div style={{
          width: "40px",
          height: "40px",
          borderRadius: "12px",
          background: "linear-gradient(135deg, var(--primary) 0%, #1d4ed8 100%)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 4px 12px rgba(37, 99, 235, 0.25)"
        }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
        </div>
        <div>
          <span style={{ 
            fontSize: "1.25rem", 
            fontWeight: 900, 
            color: "var(--foreground)", 
            letterSpacing: "-0.03em",
            display: "block",
            lineHeight: 1
          }}>Secure</span>
          <span style={{ 
            fontSize: "0.6rem", 
            fontWeight: 700, 
            color: "var(--primary)", 
            textTransform: "uppercase",
            letterSpacing: "0.05em",
            marginTop: "0.2rem",
            display: "block"
          }}>Examination System</span>
        </div>
      </div>
    </Link>
  </div>
);

export const DashboardSidebar = () => {
  const { user } = useAuth();

  const studentItems: NavItemProps[] = [
    { label: "Overview", href: "/student", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg> },
    { label: "Scheduled Exams", href: "/student/exams", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z"/></svg> },
    { label: "My Results", href: "/student/results", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg> },
    { label: "Reopened Exams", href: "/student/reopened", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg> },
    { label: "My Feedback", href: "/student/comments", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a4 4 0 0 1-4 4H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg> },
    { label: "My Profile", href: "/profile", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> },
    { label: "Join Exam", href: "/student/join", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg> },
    { label: "Help & FAQ", href: "/faq", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> },
  ];

  const examAdminItems: NavItemProps[] = [
    { label: "Overview", href: "/exam-admin", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg> },
    { label: "Create New Exam", href: "/exam-admin/create", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg> },
    { label: "Manage Exams", href: "/exam-admin/exams", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg> },
    { label: "Grade & Results", href: "/exam-admin/results", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg> },
    { label: "Live Monitoring", href: "/exam-admin/monitoring", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg> },
    { label: "Student Feedback", href: "/exam-admin/comments", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a4 4 0 0 1-4 4H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4z"/></svg> },
    { label: "My Profile", href: "/profile", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> },
    { label: "Help & FAQ", href: "/faq", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> },
  ];

  const systemAdminItems: NavItemProps[] = [
    { label: "Overview", href: "/admin", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg> },
    { label: "Add New User", href: "/admin/users?create=true", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="17" y1="11" x2="23" y2="11"/></svg> },
    { label: "User Directory", href: "/admin/users", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><circle cx="19" cy="11" r="2"/></svg> },
    { label: "System Config", href: "/admin/configuration", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg> },
    { label: "Security Alerts", href: "/admin/alerts", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> },
    { label: "Audit Logs", href: "/admin/audit-logs", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg> },
    { label: "My Profile", href: "/profile", icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg> },
  ];

  const items =
    user?.role === "system_admin"
      ? systemAdminItems
      : user?.role === "exam_admin"
        ? examAdminItems
        : studentItems;

  return (
    <aside style={{
      width: "var(--sidebar-width)",
      height: "100vh",
      background: "var(--card)",
      borderRight: "1px solid var(--border)",
      position: "fixed",
      left: 0,
      top: 0,
      zIndex: 60,
      display: "flex",
      flexDirection: "column",
      padding: "2rem 1rem"
    }}>
      <SidebarHeader />

      <nav
        style={{
          flex: 1,
          overflowY: "auto",
          paddingRight: "0.25rem",
          margin: "0 -0.5rem",
          padding: "0 0.5rem",
          display: "flex",
          flexDirection: "column",
          gap: "0.375rem",
          marginBottom: "1.5rem"
        }}
      >
        {items.map((item, idx) => (
          <NavItem key={idx} {...item} />
        ))}
      </nav>
    </aside>
  );
};
