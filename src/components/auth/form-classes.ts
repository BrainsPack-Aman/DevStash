// Class names shared by the sign-in and register forms. Their sizes come from
// the `auth-page` variables in globals.css. On very short, wide screens (a phone
// held sideways) the fields pair up.
export const FORM_CLASS =
  "space-y-(--auth-gap) shortest:sm:grid shortest:sm:grid-cols-2 shortest:sm:gap-x-3 shortest:sm:gap-y-(--auth-gap) shortest:sm:space-y-0 shortest:sm:[&>:not(div)]:col-span-2";

export const AUTH_BUTTON_CLASS = "h-(--auth-field) w-full";
