// The look and motion shared by the dashboard's cards: the chunky outline, the
// staggered entrance (delay it with `animationDelay`) and the hover lift.
export const DASHBOARD_CARD_CLASS =
  "rounded-xl border border-edge bg-card p-4 shadow-chunky animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:[--chunk:8px] motion-reduce:animate-none motion-reduce:transition-none motion-reduce:hover:translate-y-0";
