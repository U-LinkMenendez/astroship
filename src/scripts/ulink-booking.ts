export function installBooking(root: HTMLElement, onView: (open: boolean) => void) {
  const view = root.querySelector<HTMLElement>("[data-booking-view]")!;
  const frame = view.querySelector<HTMLIFrameElement>("iframe")!;
  let returnFocus: HTMLElement | undefined;

  view.querySelector("[data-booking-back]")?.addEventListener("click", () => {
    view.hidden = true;
    onView(false);
    returnFocus?.focus({ preventScroll: true });
  });

  return (from: HTMLElement) => {
    returnFocus = from;
    if (!frame.hasAttribute("src")) {
      frame.src = frame.dataset.bookingUrl!;
      const local = view.querySelector<HTMLElement>("[data-local-booking]")!;
      local.hidden = !["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
    }
    view.hidden = false;
    onView(true);
    view.querySelector("h3")?.focus();
  };
}
