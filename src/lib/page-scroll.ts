/** No iPhone, com o app instalado, quem rola é a área do meio (.sz-scroll); nos demais, a própria página. */
export const appScroller = () => (document.documentElement.dataset.app && matchMedia("(max-width: 767px)").matches ? document.querySelector<HTMLElement>(".sz-scroll") : null);
export function scrollToTop(behavior: ScrollBehavior = "auto") { (appScroller() ?? window).scrollTo({ top: 0, behavior }); }
