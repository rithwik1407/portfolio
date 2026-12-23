/**
 * Tells an animation when it is worth running: on screen, in the tab that is in front, and not behind an open dialog.
 * Returns a function that stops watching.
 */
export function onStage(element: Element, notify: (running: boolean) => void) {
  let [onScreen, running] = [false, null as boolean | null];
  const update = () => {
    const next = onScreen && !document.hidden && !document.querySelector("dialog:modal");
    if (next !== running) notify((running = next));
  };
  const observer = new IntersectionObserver(([entry]) => {
    onScreen = entry?.isIntersecting ?? false;
    update();
  });
  observer.observe(element);
  document.addEventListener("visibilitychange", update);
  document.addEventListener("toggle", update, true); // sent when a dialog opens or closes
  document.addEventListener("close", update, true);
  return () => {
    observer.disconnect();
    document.removeEventListener("visibilitychange", update);
    document.removeEventListener("toggle", update, true);
    document.removeEventListener("close", update, true);
  };
}
