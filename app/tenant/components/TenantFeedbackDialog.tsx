"use client";

import { useEffect, useRef } from "react";
import { showModalWithContainerFocus } from "@/lib/dialog-focus";

export interface TenantFeedback {
  tone: "success" | "warning" | "error" | "progress";
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm?: () => void;
}

export function TenantFeedbackDialog({
  feedback,
  onClose,
}: {
  feedback: TenantFeedback | null;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (feedback && !dialog.open) showModalWithContainerFocus(dialog);
    if (!feedback && dialog.open) dialog.close();
  }, [feedback]);

  const isConfirmation = Boolean(feedback?.onConfirm);
  const isProgress = feedback?.tone === "progress";
  const iconTone = feedback?.tone === "success" || isProgress
    ? "bg-royal-navy/10 text-royal-navy"
    : "bg-terracotta/10 text-terracotta";

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="tenant-feedback-title"
      aria-describedby={feedback ? "tenant-feedback-message" : undefined}
      aria-busy={isProgress}
      onCancel={(event) => {
        if (isProgress) event.preventDefault();
      }}
      onClose={() => {
        if (!isProgress) onClose();
      }}
      onClick={(event) => {
        if (!isProgress && event.target === event.currentTarget) onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-warm-border bg-soft-ivory p-0 text-charcoal shadow-xl outline-none focus:outline-none focus-visible:outline-none backdrop:bg-charcoal/55"
      >
      {feedback && (
        <section
          role={isProgress ? "status" : undefined}
          aria-live={isProgress ? "polite" : undefined}
          className={`p-5 sm:p-6 ${feedback.tone === "success" || isProgress ? "text-center" : "text-left"}`}
        >
          <div className={`flex items-center justify-center rounded-full ${feedback.tone === "success" ? "success-check-badge mx-auto h-16 w-16" : isProgress ? "mx-auto h-12 w-12" : "h-11 w-11"} ${iconTone}`}>
            {feedback.tone === "success" ? (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-9 w-9"><circle cx="12" cy="12" r="10" /><path className="success-check-path" d="m7 12.5 3.2 3L17 8.5" /></svg>
            ) : isProgress ? (
              <span aria-hidden="true" className="h-7 w-7 animate-spin rounded-full border-[3px] border-royal-navy/20 border-t-royal-navy motion-reduce:animate-none" />
            ) : (
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6"><path d="M12 8v4m0 4h.01" /><path d="M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>
            )}
          </div>
          <h2 id="tenant-feedback-title" className={`${feedback.tone === "success" || isProgress ? "mt-5" : "mt-4"} text-lg font-semibold ${feedback.tone === "warning" ? "text-terracotta" : "text-royal-navy"}`}>{feedback.title}</h2>
          <p id="tenant-feedback-message" className="mt-2 text-sm leading-6 text-descriptive">{feedback.message}</p>
          {!isProgress && (
            <div className="mt-6 flex flex-col gap-3">
              {isConfirmation && (
                <button type="button" onClick={onClose} className="min-h-12 w-full rounded-xl border border-warm-border bg-white px-4 text-sm font-medium text-charcoal hover:bg-warm-cream">Batal</button>
              )}
              {isConfirmation ? (
                <button type="button" onClick={feedback.onConfirm} className="min-h-12 w-full rounded-xl bg-terracotta px-4 py-2 text-sm font-semibold text-white hover:bg-terracotta-hover">{feedback.confirmLabel ?? "Lanjutkan"}</button>
              ) : (
                <button type="button" onClick={onClose} className="min-h-12 w-full rounded-xl bg-royal-navy px-4 text-sm font-semibold text-white hover:bg-royal-navy-hover">Tutup</button>
              )}
            </div>
          )}
        </section>
      )}
    </dialog>
  );
}
