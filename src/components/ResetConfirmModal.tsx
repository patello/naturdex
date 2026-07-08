"use client";

import { FaTriangleExclamation } from "react-icons/fa6";

export function ResetConfirmModal({
  open,
  onCancel,
  onConfirm,
  resetting,
}: {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  resetting: boolean;
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-6">
      <div className="space-y-4 rounded-[32px] bg-white p-6 text-center shadow-2xl max-w-xs">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-red-50 text-2xl text-red-500">
          <FaTriangleExclamation />
        </div>
        <div>
          <h3 className="text-md font-extrabold text-slate-800">Nollställ Samling?</h3>
          <p className="mt-1 text-xs text-slate-500">
            Är du helt säker på att du vill rensa din samling? Detta går inte att ångra.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            disabled={resetting}
            className="w-1/2 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200"
          >
            Avbryt
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={resetting}
            className="w-1/2 rounded-xl bg-red-600 py-2.5 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {resetting ? "Rensar…" : "Nollställ"}
          </button>
        </div>
      </div>
    </div>
  );
}
