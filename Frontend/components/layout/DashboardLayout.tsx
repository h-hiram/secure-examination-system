"use client";

import React from "react";
import { DashboardSidebar } from "./DashboardSidebar";
import { DashboardNavbar } from "./DashboardNavbar";

interface DashboardLayoutProps {
  children: React.ReactNode;
}

export const DashboardLayout = ({ children }: DashboardLayoutProps) => {
  return (
    <div className="app-shell" style={{ display: "flex", flexDirection: "row" }}>
      <DashboardSidebar />
      <div style={{ 
        flex: 1, 
        marginLeft: "var(--sidebar-width)", 
        width: "calc(100% - var(--sidebar-width))", 
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column"
      }}>
        <DashboardNavbar />
        <main style={{ 
          marginTop: "var(--nav-height)", 
          padding: "2rem", 
          flex: 1, 
          maxWidth: "1400px", 
          width: "100%", 
          margin: "var(--nav-height) auto 0" 
        }}>
          {children}
        </main>
      </div>
    </div>
  );
};
