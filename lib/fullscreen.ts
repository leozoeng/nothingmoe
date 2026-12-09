// Full screen for phones, where the browser's bars eat a big share of the desktop.
// Android browsers support it. iPhone Safari only offers it for video, so there
// the way to get it is "Add to Home Screen" (see app/manifest.ts).

type LockableOrientation = ScreenOrientation & { lock?: (o: "landscape") => Promise<void> };

const isPhone = () =>
  window.matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) <= 600;

export const canGoFullscreen = () => isPhone() && Boolean(document.fullscreenEnabled);

/** Must be called from a tap. Does nothing on desktops or where unsupported. */
export async function enterFullscreen() {
  if (!canGoFullscreen() || document.fullscreenElement) return;
  try {
    await document.documentElement.requestFullscreen({ navigationUI: "hide" });
    await (screen.orientation as LockableOrientation).lock?.("landscape");
  } catch {
    // refused: the page still works with the browser bars showing
  }
}

/** iPhone browser tab (not yet opened from the home screen). */
export const needsHomeScreenForFullscreen = () =>
  /iPhone|iPod/.test(navigator.userAgent) &&
  !window.matchMedia("(display-mode: standalone)").matches &&
  !window.matchMedia("(display-mode: fullscreen)").matches;
