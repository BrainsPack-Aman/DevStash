// The logo's shapes, shared by the header logo and the browser tab icon:
// a square tile, a stash box, and the box's flaps with the code brackets.
// src/app/icon.svg repeats them for the icon shown before the page's script runs.
export const LOGO_VIEW = { x: 34, y: 32, size: 944 } as const;

export const LOGO_BOX =
  "M190 493H392C410 493 420 502 423 518L427 534C431 550 442 558 458 558H554C570 558 581 550 585 534L589 518C592 502 602 493 620 493H822V722C822 758 794 784 758 784H254C218 784 190 758 190 722Z";

// Drawn as round-ended strokes.
export const LOGO_LINES =
  "M218 493 257 389M794 493 755 389M441 250 342 335 441 420M571 250 670 335 571 420";
