/** Runs before the first paint. Only the two home pages, only wide screens, only with motion on: hides [data-intro] until the
 *  timeline shows it. If the scripts never arrive, the timer shows everything anyway. */
export const INTRO_WAIT_MS = 2600;
export const HEAD_SCRIPT = `try{var d=document.documentElement,p=location.pathname.replace(/\\/$/,'');if((p===''||p==='/es')&&matchMedia('(min-width:768px)').matches&&!matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('mw');setTimeout(function(){d.classList.remove('mw')},${INTRO_WAIT_MS})}}catch(e){}`;
