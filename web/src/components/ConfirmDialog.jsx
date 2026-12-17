import {
  Button,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Transition,
  TransitionChild,
} from "@headlessui/react";
import { AlertTriangle, X } from "lucide-react";
import React, { Fragment } from "react";

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "确认",
  cancelLabel = "取消",
  danger = true,
  loading = false,
}) {
  return (
    <Transition appear show={open} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={() => !loading && onClose()}>
        <TransitionChild
          as={Fragment}
          enter="ease-out duration-200"
          enterFrom="opacity-0"
          enterTo="opacity-100"
          leave="ease-in duration-150"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <DialogBackdrop className="fixed inset-0 bg-black/45 backdrop-blur-[2px]" />
        </TransitionChild>

        <div className="fixed inset-0 overflow-y-auto p-4">
          <div className="flex min-h-full items-center justify-center">
            <TransitionChild
              as={Fragment}
              enter="ease-out duration-200"
              enterFrom="opacity-0 scale-95 translate-y-1"
              enterTo="opacity-100 scale-100 translate-y-0"
              leave="ease-in duration-150"
              leaveFrom="opacity-100 scale-100 translate-y-0"
              leaveTo="opacity-0 scale-95 translate-y-1"
            >
              <DialogPanel className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[var(--shadow-float)]">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle
                      className={`h-5 w-5 shrink-0 ${danger ? "text-[var(--err)]" : "text-[var(--accent)]"}`}
                      strokeWidth={1.85}
                    />
                    <DialogTitle className="text-[15px] font-semibold text-[var(--text)]">
                      {title}
                    </DialogTitle>
                  </div>
                  <Button
                    type="button"
                    disabled={loading}
                    onClick={onClose}
                    className="inline-flex cursor-pointer items-center justify-center text-[var(--text-tertiary)] transition hover:text-[var(--text)]"
                    aria-label="关闭"
                  >
                    <X className="h-4 w-4" strokeWidth={1.85} />
                  </Button>
                </div>

                {description ? (
                  <p className="mt-2.5 text-[13.5px] leading-relaxed text-[var(--text-secondary)]">
                    {description}
                  </p>
                ) : null}

                <div className="mt-5 flex items-center justify-end gap-2.5">
                  <Button
                    type="button"
                    disabled={loading}
                    onClick={onClose}
                    className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[13px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)] disabled:opacity-50"
                  >
                    {cancelLabel}
                  </Button>
                  <Button
                    type="button"
                    disabled={loading}
                    onClick={onConfirm}
                    className={`inline-flex cursor-pointer items-center rounded-lg px-3.5 py-2 text-[13px] font-semibold transition disabled:opacity-50 ${
                      danger
                        ? "bg-[var(--err)] text-white hover:opacity-90"
                        : "bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                    }`}
                  >
                    {loading ? "处理中..." : confirmLabel}
                  </Button>
                </div>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
