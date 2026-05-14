import React from "react";

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "outline" | "ghost";
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className = "", variant = "default", children, ...props }, ref) => {
    const baseStyles = "card";
    const variantStyles = {
      default: "",
      outline: "card-outline",
      ghost: "card-ghost",
    };

    return (
      <div
        ref={ref}
        className={`${baseStyles} ${variantStyles[variant]} ${className}`}
        {...props}
      >
        {children}
      </div>
    );
  }
);

Card.displayName = "Card";

export const CardHeader = ({ children, className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`card-header ${className}`} style={{ marginBottom: "1rem", ...props.style }} {...props}>
    {children}
  </div>
);

export const CardTitle = ({ children, className = "", ...props }: React.HTMLAttributes<HTMLHeadingElement>) => (
  <h3 className={`card-title ${className}`} style={{ fontSize: "1.25rem", fontWeight: 700, ...props.style }} {...(props as any)}>
    {children}
  </h3>
);

export const CardDescription = ({ children, className = "", ...props }: React.HTMLAttributes<HTMLParagraphElement>) => (
  <p className={`card-description ${className}`} style={{ fontSize: "0.875rem", color: "var(--muted-foreground)", ...props.style }} {...(props as any)}>
    {children}
  </p>
);

export const CardContent = ({ children, className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`card-content ${className}`} {...props}>
    {children}
  </div>
);

export const CardFooter = ({ children, className = "", ...props }: React.HTMLAttributes<HTMLDivElement>) => (
  <div className={`card-footer ${className}`} style={{ marginTop: "1.5rem", paddingTop: "1rem", borderTop: "1px solid var(--border)", ...props.style }} {...props}>
    {children}
  </div>
);
