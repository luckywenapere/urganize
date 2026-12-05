// The sign-in card's controls, shared with the forgot password page (#1550)
// so the two pages cannot drift apart.
// The card's controls: 44px on a phone, 38px from md, 8px corners, so every
// row of the card is the same height (#1053). From lg the form sits on the
// page with pill buttons and a 46px outlined field (#1229).
export const googleButtonClass =
  'flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-bg-hover text-[15px] font-medium text-content-primary transition-colors duration-fast ease-standard hover:bg-bg-active disabled:cursor-not-allowed disabled:opacity-50 md:h-[38px] md:text-[13px] lg:h-12 lg:rounded-full lg:border lg:border-stroke-control lg:bg-bg-surface lg:text-[15px] lg:font-semibold lg:hover:bg-bg-hover';
export const primaryButtonClass =
  'flex h-11 w-full items-center justify-center rounded-lg bg-brand text-[15px] font-semibold text-content-inverse transition-colors duration-fast ease-standard hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50 md:h-[38px] md:text-[13px] lg:mt-2 lg:h-12 lg:rounded-full lg:bg-content-primary lg:text-[15px] lg:text-bg-base lg:hover:bg-content-primary/90';
export const fieldClass =
  'h-11 w-full rounded-lg border border-stroke-control/40 bg-bg-base px-3 text-body text-content-primary outline-none placeholder:text-content-tertiary focus:border-brand disabled:opacity-60 md:h-[38px] md:text-[13px] lg:h-[46px] lg:rounded-xl lg:border-content-tertiary lg:bg-bg-surface lg:px-3.5 lg:text-[15px] lg:focus:border-brand';
