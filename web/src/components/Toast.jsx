import { Transition } from "@headlessui/react";
import { CheckCircle2, AlertCircle, X } from "lucide-react";
import React, { Fragment } from "react";

export function ToastStack({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed right-4 bottom-4 z-50 flex w-full max-w-sm flex-col items-end gap-2 sm:right-6 sm:bottom-6"
    >
      {toasts.map((toast) => {
        const isError = toast.variant === "error";
        return (
          <Transition
            key={toast.id}
            appear
            show
            as={Fragment}
            enter="transition ease-out duration-200"
            enterFrom="opacity-0 translate-y-2 scale-95"
            enterTo="opacity-100 translate-y-0 scale-100"
            leave="transition ease-in duration-150"
            leaveFrom="opacity-100 translate-y-0 scale-100"
            leaveTo="opacity-0 translate-y-1 scale-95"
          >
            <div
              role="status"
              className={`pointer-events-auto flex w-auto max-w-sm items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] font-medium shadow-[var(--shadow-float)] ${
                isError
                  ? "border-[var(--err)]/30 bg-[var(--surface)] text-[var(--err)]"
                  : "border-[var(--border-strong)] bg-[var(--surface)] text-[var(--text)]"
              }`}
            >
              {isError ? (
                <AlertCircle className="h-4 w-4 shrink-0 text-[var(--err)]" strokeWidth={1.85} />
              ) : (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--ok)]" strokeWidth={1.85} />
              )}
              <span className="leading-snug">{toast.message}</span>
              <button
                type="button"
                onClick={() => onDismiss(toast.id)}
                className="ml-1 inline-flex shrink-0 cursor-pointer items-center justify-center text-[var(--text-tertiary)] transition hover:text-[var(--text)]"
                aria-label="关闭通知"
              >
                <X className="h-3.5 w-3.5" strokeWidth={1.85} />
              </button>
            </div>
          </Transition>
        );
      })}
    </div>
  );
}
