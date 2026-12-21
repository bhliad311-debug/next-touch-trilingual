export type InstallPromptEvent = Event & {prompt: () => Promise<unknown>};
export function isStandalone(displayMode: boolean, iosStandalone: boolean | undefined) {
  return displayMode || iosStandalone === true;
}
export function canRegisterPwa(secure: boolean, topLevel: boolean, serviceWorker: boolean, prod: boolean) {
  return secure && topLevel && serviceWorker && prod;
}
