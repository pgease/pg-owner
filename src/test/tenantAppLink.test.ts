import { describe, expect, it } from "vitest";
import { resolveTenantAppLink } from "@/config/links";

describe("resolveTenantAppLink (R4-01)", () => {
  it("(a) falls back to web URL when Play Store URL is empty, undefined, or whitespace", () => {
    expect(resolveTenantAppLink("")).toEqual({
      url: "https://tenant.pgease.com",
      kind: "web",
    });
    expect(resolveTenantAppLink(undefined)).toEqual({
      url: "https://tenant.pgease.com",
      kind: "web",
    });
    expect(resolveTenantAppLink("   \t  ")).toEqual({
      url: "https://tenant.pgease.com",
      kind: "web",
    });
  });

  it("(b) ignores non-https Play URL values and falls back to web URL", () => {
    expect(resolveTenantAppLink("play.google.com/x")).toEqual({
      url: "https://tenant.pgease.com",
      kind: "web",
    });
    expect(resolveTenantAppLink("javascript:alert(1)")).toEqual({
      url: "https://tenant.pgease.com",
      kind: "web",
    });
    expect(resolveTenantAppLink("http://play.google.com/store/apps/details?id=in.pgease.tenant")).toEqual({
      url: "https://tenant.pgease.com",
      kind: "web",
    });
  });

  it("(c) returns kind: play and strips trailing slashes for valid https Play Store URLs", () => {
    expect(
      resolveTenantAppLink("https://play.google.com/store/apps/details?id=in.pgease.tenant///"),
    ).toEqual({
      url: "https://play.google.com/store/apps/details?id=in.pgease.tenant",
      kind: "play",
    });
  });

  it("(d) respects custom webUrl and strips trailing slashes", () => {
    expect(resolveTenantAppLink("", "https://tenant-staging.pgease.com///")).toEqual({
      url: "https://tenant-staging.pgease.com",
      kind: "web",
    });
  });
});
