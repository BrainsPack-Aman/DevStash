// The look and motion shared by the dashboard's cards: the chunky outline, the
// staggered entrance (delay it with `animationDelay`) and the hover lift.
const CARD_BASE_CLASS =
  "rounded-xl border border-edge bg-card p-4 shadow-chunky transition-[transform,box-shadow,border-color] hover:-translate-y-0.5 hover:[--chunk:8px] motion-reduce:transition-none motion-reduce:hover:translate-y-0";

const CARD_ENTRANCE_CLASS =
  "animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 motion-reduce:animate-none";

export const DASHBOARD_CARD_CLASS = `${CARD_BASE_CLASS} ${CARD_ENTRANCE_CLASS}`;

/** The same card without the entrance, for a card that replaces one already on screen. */
export const DASHBOARD_CARD_STATIC_CLASS = CARD_BASE_CLASS;
