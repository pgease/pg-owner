import { afterEach, describe, expect, it } from "vitest";
import { findVisibleTarget, isTourTargetVisible, scrollTourTargetIntoView } from "@/components/common/GuidedTour";

function box(el: HTMLElement, left: number, top: number, width: number, height: number) {
  el.getBoundingClientRect = () =>
    ({
      x: left,
      y: top,
      left,
      top,
      right: left + width,
      bottom: top + height,
      width,
      height,
      toJSON() {
        return {};
      },
    }) as DOMRect;
}

describe("owner tour target resolution", () => {
  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("skips a closed drawer duplicate and anchors the monthly overview in the page", () => {
    const drawer = document.createElement("aside");
    drawer.setAttribute("aria-hidden", "true");
    drawer.style.visibility = "hidden";
    const drawerLink = document.createElement("a");
    drawerLink.setAttribute("data-tour", "owner-money-card");
    drawerLink.textContent = "Dashboard";
    box(drawerLink, -240, 96, 220, 44);
    drawer.appendChild(drawerLink);

    const main = document.createElement("main");
    main.id = "main-content";
    const overview = document.createElement("div");
    overview.setAttribute("data-tour", "owner-money-card");
    overview.textContent = "Monthly Overview";
    box(overview, 16, 280, 328, 36);
    main.appendChild(overview);

    document.body.append(drawer, main);

    expect(isTourTargetVisible(drawerLink)).toBe(false);
    expect(findVisibleTarget('[data-tour="owner-money-card"]')).toBe(overview);
  });

  it("skips an off-canvas link that still has a layout box", () => {
    const link = document.createElement("a");
    link.setAttribute("data-tour", "owner-money-card");
    box(link, -260, 80, 240, 44);
    const overview = document.createElement("div");
    overview.setAttribute("data-tour", "owner-money-card");
    box(overview, 16, 900, 320, 40);
    document.body.append(link, overview);

    expect(isTourTargetVisible(link)).toBe(false);
    expect(findVisibleTarget('[data-tour="owner-money-card"]')).toBe(overview);
  });

  it("prefers the on-page section over a visible sidebar link with the same anchor", () => {
    const sidebar = document.createElement("a");
    sidebar.setAttribute("data-tour", "owner-rent-tab");
    box(sidebar, 12, 180, 220, 40);

    const main = document.createElement("main");
    main.id = "main-content";
    const nav = document.createElement("nav");
    nav.setAttribute("aria-label", "Primary Bottom Navigation");
    const tab = document.createElement("button");
    tab.setAttribute("data-tour", "owner-rent-tab");
    box(tab, 200, 700, 64, 56);
    nav.appendChild(tab);
    document.body.append(sidebar, main, nav);

    expect(findVisibleTarget('[data-tour="owner-rent-tab"]')).toBe(tab);
  });

  it("scrolls a below-the-fold monthly overview into the page scroller", () => {
    const scroller = document.createElement("main");
    scroller.id = "main-content";
    Object.defineProperty(scroller, "clientHeight", { value: 640 });
    Object.defineProperty(scroller, "scrollTop", { value: 0, writable: true });
    box(scroller, 0, 0, 390, 640);
    const scrolled: number[] = [];
    scroller.scrollTo = ((opts?: ScrollToOptions) => {
      scrolled.push(opts?.top ?? 0);
      scroller.scrollTop = opts?.top ?? 0;
    }) as typeof scroller.scrollTo;

    const overview = document.createElement("div");
    overview.setAttribute("data-tour", "owner-money-card");
    box(overview, 16, 980, 350, 48);
    scroller.appendChild(overview);
    document.body.appendChild(scroller);

    scrollTourTargetIntoView(overview);
    expect(scrolled.length).toBe(1);
    expect(scrolled[0]).toBeGreaterThan(400);
  });

  it("does not scroll a target that is already on screen", () => {
    const scroller = document.createElement("main");
    scroller.id = "main-content";
    Object.defineProperty(scroller, "clientHeight", { value: 640 });
    Object.defineProperty(scroller, "scrollTop", { value: 0, writable: true });
    box(scroller, 0, 0, 390, 640);
    let calls = 0;
    scroller.scrollTo = (() => {
      calls += 1;
    }) as typeof scroller.scrollTo;

    const overview = document.createElement("div");
    box(overview, 16, 120, 350, 40);
    scroller.appendChild(overview);
    document.body.appendChild(scroller);

    scrollTourTargetIntoView(overview);
    expect(calls).toBe(0);
  });
});
