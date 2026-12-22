/** Is this an iPhone or iPad in Safari, not yet added to the Home Screen? */
export const needsInstall = (): boolean => {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const installed = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  return ios && !installed && self === top;
};
