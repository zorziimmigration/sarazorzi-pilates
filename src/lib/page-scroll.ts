/** No celular quem rola é a área do meio (.sz-scroll); no computador, a própria página. */
export const appScroller = () => (matchMedia("screen and (max-width: 767px)").matches ? document.querySelector<HTMLElement>(".sz-scroll") : null);
export function scrollToTop(behavior: ScrollBehavior = "auto") { (appScroller() ?? window).scrollTo({ top: 0, behavior }); }
