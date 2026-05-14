import React from "react";

interface SkeletonProps {
  className?: string;
  variant?: "text" | "rect" | "circle";
  width?: string | number;
  height?: string | number;
  style?: React.CSSProperties;
}

export function Skeleton({ 
  className = "", 
  variant = "rect", 
  width, 
  height 
}: SkeletonProps) {
  const style: React.CSSProperties = {
    width: typeof width === "number" ? `${width}px` : width,
    height: typeof height === "number" ? `${height}px` : height,
  };

  return (
    <div 
      className={`skeleton skeleton-${variant} ${className}`}
      style={style}
      aria-hidden="true"
    />
  );
}

export function CardSkeleton() {
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <Skeleton variant="rect" height={160} />
      <Skeleton variant="text" width="60%" />
      <Skeleton variant="text" width="40%" />
      <div style={{ display: 'flex', gap: '0.5rem', marginTop: 'auto' }}>
        <Skeleton variant="rect" width={80} height={32} />
        <Skeleton variant="rect" width={80} height={32} />
      </div>
    </div>
  );
}

export function TableRowSkeleton({ columns = 5 }: { columns?: number }) {
  return (
    <tr>
      {Array.from({ length: columns }).map((_, i) => (
        <td key={i}>
          <Skeleton variant="text" width={i === 0 ? "80%" : "60%"} />
        </td>
      ))}
    </tr>
  );
}
