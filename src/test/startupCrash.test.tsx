import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, act } from "@testing-library/react";
import React from "react";

describe("Owner App local-bundle startup", () => {
  beforeEach(() => {
    window.localStorage.clear();
    if (!Element.prototype.scrollTo) {
      Element.prototype.scrollTo = () => {};
    }
    if (!window.scrollTo) {
      window.scrollTo = () => {};
    }
    (window as any).Capacitor = {
      isNativePlatform: () => true,
      getPlatform: () => "android",
      Plugins: {
        Keyboard: { addListener: () => ({ remove: () => {} }) },
        App: { addListener: () => ({ remove: () => {} }) },
        Network: {
          getStatus: () => Promise.resolve({ connected: true }),
          addListener: () => ({ remove: () => {} }),
        },
        StatusBar: {
          setStyle: () => Promise.resolve(),
          setBackgroundColor: () => Promise.resolve(),
        },
      },
    };
    window.history.pushState({}, "", "/");
  });

  it("renders logged-out boot without hitting GlobalErrorBoundary", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const { default: App } = await import("@/App");
    const { container } = render(<App />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(container.textContent).not.toContain("Something went wrong on this page");
    errSpy.mockRestore();
  });

  it("renders logged-in /dashboard boot without hitting GlobalErrorBoundary", async () => {
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    // Minimal valid JWT payload
    const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
    const payload = btoa(JSON.stringify({ sub: "u1", role: "owner", isOwner: true, exp: Math.floor(Date.now() / 1000) + 3600 }));
    const token = `${header}.${payload}.sig`;
    window.localStorage.setItem("pgEase_accessToken", token);
    window.localStorage.setItem("pgease_token", token);
    window.localStorage.setItem("pgEase_propertyOwner", JSON.stringify({ id: "u1", name: "Owner" }));
    window.history.pushState({}, "", "/dashboard");

    const { default: App } = await import("@/App");
    const { container } = render(<App />);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    if (container.textContent?.includes("Something went wrong on this page")) {
      throw new Error("Hit ErrorBoundary: " + JSON.stringify(errSpy.mock.calls));
    }
    errSpy.mockRestore();
  });

  it.each(["/money/dues", "/people/tenants", "/property/rooms", "/more"])(
    "renders %s under native local bundle without hitting GlobalErrorBoundary",
    async (route) => {
      const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
      const header = btoa(JSON.stringify({ alg: "HS256", typ: "JWT" }));
      const payload = btoa(JSON.stringify({ sub: "u1", role: "owner", isOwner: true, exp: Math.floor(Date.now() / 1000) + 3600 }));
      const token = `${header}.${payload}.sig`;
      window.localStorage.setItem("pgEase_accessToken", token);
      window.localStorage.setItem("pgease_token", token);
      window.localStorage.setItem("pgEase_propertyOwner", JSON.stringify({ id: "u1", name: "Owner" }));
      window.history.pushState({}, "", route);

      const { default: App } = await import("@/App");
      const { container } = render(<App />);
      await act(async () => {
        await new Promise((r) => setTimeout(r, 50));
      });
      if (container.textContent?.includes("Something went wrong on this page")) {
        throw new Error(`Hit ErrorBoundary on ${route}: ` + JSON.stringify(errSpy.mock.calls));
      }
      errSpy.mockRestore();
    },
  );
});
