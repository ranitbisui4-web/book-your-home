import React from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

// Clean black, white & forest green design primitives with >=44px touch targets
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger" | "dark";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading = false, disabled, children, ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary: "bg-primary text-white hover:bg-primary-hover active:scale-[0.99]",
      secondary: "bg-canvas text-ink border border-border hover:bg-surface active:scale-[0.99]",
      ghost: "bg-transparent text-ink hover:bg-surface",
      danger: "bg-danger text-white hover:opacity-90 active:scale-[0.99]",
      dark: "bg-ink text-white hover:bg-ink/90 active:scale-[0.99]"
    };
    const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
      sm: "min-h-[40px] px-3.5 text-sm",
      md: "min-h-[44px] px-4 text-sm",
      lg: "min-h-[48px] px-6 text-base"
    };
    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center gap-2 rounded-control font-medium transition duration-fast disabled:pointer-events-none disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export function Card({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "min-w-0 rounded-card border border-border bg-canvas p-4 sm:p-5",
        className
      )}
      {...props}
    />
  );
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(({ className, ...props }, ref) => (
  <input
    ref={ref}
    className={cn(
      "min-h-[44px] w-full min-w-0 rounded-control border border-border bg-canvas px-3 text-base text-ink placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-surface disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Input.displayName = "Input";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(({ className, ...props }, ref) => (
  <select
    ref={ref}
    className={cn(
      "min-h-[44px] w-full min-w-0 rounded-control border border-border bg-canvas px-3 text-base text-ink focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-surface disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Select.displayName = "Select";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(
      "min-h-[92px] w-full min-w-0 rounded-control border border-border bg-canvas p-3 text-base text-ink placeholder:text-muted focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/15 disabled:bg-surface disabled:opacity-60",
      className
    )}
    {...props}
  />
));
Textarea.displayName = "Textarea";

export function FormField({
  id,
  label,
  error,
  hint,
  children,
  className
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0 space-y-1.5", className)}>
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function Badge({
  tone = "neutral",
  className,
  children
}: {
  tone?: "primary" | "success" | "warning" | "danger" | "dark" | "neutral";
  className?: string;
  children: React.ReactNode;
}) {
  const tones: Record<string, string> = {
    primary: "bg-primary-soft text-primary border-primary/20",
    success: "bg-success-soft text-success border-success/20",
    warning: "bg-warning-soft text-warning border-warning/25",
    danger: "bg-danger-soft text-danger border-danger/25",
    dark: "bg-ink text-white border-ink",
    neutral: "bg-surface text-muted border-border"
  };
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-control border px-2 py-0.5 text-xs font-medium",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
