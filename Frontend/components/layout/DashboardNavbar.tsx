"use client";

import React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/Button";

export const DashboardNavbar = () => {
  const { logout, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const handleLogout = () => {
    logout();
    router.push("/");
  };

  // Simple breadcrumb logic
  const pathSegments = pathname.split("/").filter(Boolean);
  const breadcrumbs = pathSegments.map((segment, index) => {
    const href = "/" + pathSegments.slice(0, index + 1).join("/");
    const label = segment.charAt(0).toUpperCase() + segment.slice(1).replace("-", " ");
    return { label, href, isLast: index === pathSegments.length - 1 };
  });

  return (
    <header className="nav" style={{ 
      position: "fixed", 
      top: 0, 
      right: 0, 
      left: "var(--sidebar-width)", 
      width: "calc(100% - var(--sidebar-width))", 
      zIndex: 50,
      background: "rgba(255, 255, 255, 0.8)",
      backdropFilter: "blur(16px)",
      borderBottom: "1px solid var(--border)",
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
      padding: "0 2rem",
      height: "70px"
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
        <nav style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.875rem" }}>
          <Link href={`/${user?.role?.replace("_", "-")}`} style={{ color: "var(--muted-foreground)", textDecoration: "none", fontWeight: 500 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ display: "block" }}><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>
          </Link>
          {breadcrumbs.map((crumb, i) => (
            <React.Fragment key={i}>
              <span style={{ color: "var(--border)", fontWeight: 300 }}>/</span>
              <Link 
                href={crumb.href} 
                style={{ 
                  color: crumb.isLast ? "var(--foreground)" : "var(--muted-foreground)", 
                  textDecoration: "none", 
                  fontWeight: crumb.isLast ? 700 : 500,
                  pointerEvents: crumb.isLast ? "none" : "auto"
                }}
              >
                {crumb.label}
              </Link>
            </React.Fragment>
          ))}
        </nav>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: "1.25rem" }}>
        <div style={{ width: "1px", height: "32px", background: "var(--border)" }}></div>
        
        <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: "0.875rem", fontWeight: 700, lineHeight: 1 }}>{user?.full_name}</div>
            <div style={{ fontSize: "0.7rem", color: "var(--muted-foreground)", fontWeight: 600, textTransform: "uppercase", marginTop: "0.2rem" }}>{user?.role?.replace("_", " ")}</div>
          </div>
          <Button variant="ghost" size="sm" onClick={handleLogout} style={{ 
            color: "var(--destructive)", 
            fontWeight: 700, 
            padding: "0.5rem 0.75rem",
            borderRadius: "10px",
            background: "rgba(239, 68, 68, 0.05)"
          }}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: "0.5rem" }}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
            Sign Out
          </Button>
        </div>
      </div>
    </header>
  );
};
