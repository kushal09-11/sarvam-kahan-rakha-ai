import React from "react";
import { AlertCircle, CheckCircle2, Info, RefreshCw } from "lucide-react";
import { Button } from "./Button";

export function ErrorBanner({
  title = "Unable to load data",
  message,
  onRetry,
  className = "",
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div
      className={`rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3.5 text-sm text-rose-900 ${className}`}
      role="alert"
    >
      <div className="flex items-start gap-3">
        <AlertCircle className="h-4 w-4 mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-rose-900">{title}</p>
          <p className="mt-0.5 text-rose-800 leading-relaxed">{message}</p>
          {onRetry && (
            <div className="mt-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                className="border-rose-200 text-rose-800 hover:bg-rose-100"
              >
                Try again
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function InfoBanner({
  title,
  message,
  tone = "info",
  className = "",
}: {
  title?: string;
  message: string;
  tone?: "info" | "warning" | "success";
  className?: string;
}) {
  const styles = {
    info: "border-blue-200 bg-blue-50/70 text-blue-900",
    warning: "border-amber-200 bg-amber-50/80 text-amber-950",
    success: "border-emerald-200 bg-emerald-50/80 text-emerald-900",
  };
  const iconStyles = {
    info: "text-blue-600",
    warning: "text-amber-600",
    success: "text-emerald-600",
  };
  const Icon = tone === "success" ? CheckCircle2 : tone === "warning" ? AlertCircle : Info;

  return (
    <div className={`rounded-xl border px-4 py-3 text-sm ${styles[tone]} ${className}`}>
      <div className="flex items-start gap-2.5">
        <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${iconStyles[tone]}`} aria-hidden="true" />
        <div className="min-w-0">
          {title && <p className="font-semibold">{title}</p>}
          <p className={`${title ? "mt-0.5" : ""} leading-relaxed`}>{message}</p>
        </div>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className = "",
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center ${className}`}
    >
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
        {icon}
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 leading-relaxed">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
