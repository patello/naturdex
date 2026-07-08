"use client";

export function Toast({
  show,
  emoji,
  portrait,
  message,
}: {
  show: boolean;
  emoji: string;
  portrait?: string;
  message: string;
}) {
  return (
    <div
      className={`fixed left-4 right-4 top-6 z-50 flex items-center gap-3 rounded-2xl border border-white/10 bg-slate-900/95 py-3 px-4 shadow-xl backdrop-blur transition-all duration-500 ${
        show ? "translate-y-0 opacity-100" : "-translate-y-28 opacity-0"
      }`}
    >
      <div className="flex size-9 items-center justify-center overflow-hidden rounded-xl bg-emerald-700 text-xl">
        {portrait ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={portrait} alt="" className="size-full object-contain" />
        ) : (
          emoji
        )}
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-400">
          Ny Upptäckt!
        </p>
        <p className="text-xs font-bold text-white">{message}</p>
      </div>
    </div>
  );
}
