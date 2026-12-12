import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  SendTenantWhatsAppSheet,
  mapWhatsAppSendError,
  undeliveredWhatsAppReason,
} from "./SendTenantWhatsAppSheet";

const toast = vi.fn();
const sendTenantWhatsAppMessage = vi.fn();

vi.mock("@/hooks/use-toast", () => ({
  useToast: () => ({ toast }),
}));

vi.mock("@/api/propertyOwner", () => ({
  sendTenantWhatsAppMessage: (...args: unknown[]) => sendTenantWhatsAppMessage(...args),
}));

function renderSheet() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const onClose = vi.fn();
  render(
    <QueryClientProvider client={qc}>
      <SendTenantWhatsAppSheet
        open
        onClose={onClose}
        propertyId="pg-1"
        roomTenantId="rt-1"
        tenantId="t-1"
        tenantName="SShivam"
        propertyName="Shivam 6 pg"
        phone="9876543210"
        capabilities={{
          whatsapp: { available: true },
          push: { available: false },
          notice: { available: true },
          limits: { whatsappLeftToday: 5, pushLeftToday: 10 },
        }}
        onEditTenant={() => {}}
      />
    </QueryClientProvider>,
  );
  return { onClose };
}

async function fillAndSend() {
  fireEvent.click(screen.getByRole("button", { name: "Please contact me" }));
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Send on WhatsApp" }));
  });
}

describe("WhatsApp send error (R5-12)", () => {
  beforeEach(() => {
    toast.mockReset();
    sendTenantWhatsAppMessage.mockReset();
  });

  it("shows the API reason in full instead of the generic truncated toast", () => {
    const reason = "Failed to send WhatsApp message. Please try again later.";
    const err = Object.assign(new Error(reason), {
      status: 502,
      data: { code: "WHATSAPP_FAILED", message: reason },
    });
    expect(mapWhatsAppSendError(err)).toBe(reason);
    expect(mapWhatsAppSendError(err)).not.toMatch(/right now/);
  });

  it("keeps the daily-limit and template reasons", () => {
    expect(
      mapWhatsAppSendError({
        status: 429,
        data: {
          code: "MESSAGE_RATE_LIMIT",
          message: "Daily limit of 5 WhatsApp messages for this tenant has been reached.",
        },
      }),
    ).toBe("Daily limit of 5 WhatsApp messages for this tenant has been reached.");
    expect(mapWhatsAppSendError({ status: 422, data: { code: "TEMPLATE_NOT_ACTIVE" } })).toMatch(/template is not active/i);
  });

  it("explains WA_MODE skips that the API reports as success", () => {
    expect(undeliveredWhatsAppReason("SKIPPED_OFF")).toMatch(/turned off/i);
    expect(undeliveredWhatsAppReason("SKIPPED_SANDBOX")).toMatch(/sandbox/i);
    expect(undeliveredWhatsAppReason("SENT_TO_PROVIDER")).toBeNull();
  });

  it("renders an inline error and retries the same message", async () => {
    const reason = "WhatsApp dispatcher is unavailable right now.";
    sendTenantWhatsAppMessage
      .mockRejectedValueOnce(
        Object.assign(new Error(reason), {
          status: 502,
          data: { code: "WHATSAPP_FAILED", message: reason },
        }),
      )
      .mockResolvedValueOnce({ success: true, status: "SENT_TO_PROVIDER" });

    const { onClose } = renderSheet();
    await fillAndSend();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(reason);
    expect(alert.textContent).not.toContain("Could not send WhatsApp message right now");
    expect(alert.className).not.toMatch(/\btruncate\b/);
    expect(toast).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(sendTenantWhatsAppMessage).toHaveBeenCalledTimes(2));
    expect(sendTenantWhatsAppMessage).toHaveBeenLastCalledWith("pg-1", "rt-1", "Please contact me");
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(toast).toHaveBeenCalledWith({ title: "WhatsApp message sent" });
  });

  it("does not claim a sandbox skip was sent", async () => {
    sendTenantWhatsAppMessage.mockResolvedValueOnce({ success: true, status: "SKIPPED_SANDBOX" });
    const { onClose } = renderSheet();
    await fillAndSend();

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/sandbox mode/i);
    expect(toast).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});
