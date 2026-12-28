/** Shared by the results page and its placeholder, so the cards land exactly where the grey boxes were. */
export const PAGE = 'mx-auto max-w-page px-4 sm:px-8';
export const COLUMNS = 'lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start lg:gap-10';
export const HEADER = 'pb-5 pt-5 lg:pb-8 lg:pt-10';
/** A swipeable row on phones, then as many 17rem columns as fit. */
export const DECK =
  'relative -mx-4 flex snap-x snap-mandatory scroll-px-4 gap-4 overflow-x-auto px-4 sm:mx-0 sm:grid sm:grid-cols-[repeat(auto-fill,minmax(min(17rem,100%),1fr))] sm:gap-x-6 sm:gap-y-8 sm:overflow-visible sm:px-0';
export const SLOT = 'w-[min(390px,calc(100vw-2rem))] shrink-0 snap-start sm:w-auto sm:shrink';
