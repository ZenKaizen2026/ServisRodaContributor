"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
  eyebrow?: string;
  title: string;
  titleId: string;
  children: React.ReactNode;
}

export function AdminModal({
  open,
  onClose,
  eyebrow,
  title,
  titleId,
  children,
}: AdminModalProps) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#24161F]/35 p-4 backdrop-blur-[3px] transition-opacity duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onClick={onClose}
    >
      <div
        className="admin-modal-enter w-full max-w-lg rounded-2xl border border-[#EFE6E1] bg-white p-6 shadow-[0_24px_60px_rgba(36,22,31,0.22)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            {eyebrow ? (
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7B5267]">
                {eyebrow}
              </p>
            ) : null}
            <h2 id={titleId} className="mt-0.5 text-lg font-bold text-[#3B2633]">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#7C6873] transition hover:bg-[#FAF6F8] hover:text-[#3B2633] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7B5267]"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}
