import {
  Button,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
  Field,
  Input,
  Label,
  Transition,
  TransitionChild,
} from "@headlessui/react";
import { Pencil, X } from "lucide-react";
import React, { Fragment, useEffect, useState } from "react";

export function SourceEditDialog({ source, open, onClose, onSave }) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (source && open) {
      setName(source.name || "");
    }
  }, [source, open]);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || !source) return;
    setSaving(true);
    try {
      await onSave(source.id, trimmed);
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <Transition appear show={open} as={Fragment}>
      <Dialog as="div" className="relative z-50" onClose={() => !saving && onClose()}>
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
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Pencil className="h-4 w-4 shrink-0 text-[var(--accent)]" strokeWidth={1.85} />
                    <DialogTitle className="text-[15px] font-semibold text-[var(--text)]">
                      重命名音源
                    </DialogTitle>
                  </div>
                  <Button
                    type="button"
                    disabled={saving}
                    onClick={onClose}
                    className="inline-flex cursor-pointer items-center justify-center text-[var(--text-tertiary)] transition hover:text-[var(--text)]"
                    aria-label="关闭"
                  >
                    <X className="h-4 w-4" strokeWidth={1.85} />
                  </Button>
                </div>

                <form onSubmit={handleSubmit} className="mt-4 space-y-4">
                  <Field>
                    <Label className="mb-1.5 block text-[12.5px] font-medium text-[var(--text-secondary)]">
                      音源显示名称
                    </Label>
                    <Input
                      type="text"
                      required
                      maxLength={80}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="输入音源名称"
                      className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg)] px-3 py-2 text-[13.5px] text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                    />
                  </Field>

                  <div className="flex items-center justify-end gap-2.5">
                    <Button
                      type="button"
                      disabled={saving}
                      onClick={onClose}
                      className="inline-flex cursor-pointer items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2 text-[13px] font-medium text-[var(--text)] transition hover:bg-[var(--surface-subtle)]"
                    >
                      取消
                    </Button>
                    <Button
                      type="submit"
                      disabled={saving || !name.trim()}
                      className="inline-flex cursor-pointer items-center rounded-lg bg-[var(--accent)] px-3.5 py-2 text-[13px] font-semibold text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] disabled:opacity-50"
                    >
                      {saving ? "保存中..." : "保存名称"}
                    </Button>
                  </div>
                </form>
              </DialogPanel>
            </TransitionChild>
          </div>
        </div>
      </Dialog>
    </Transition>
  );
}
