import { describe, it, expect, vi, beforeEach } from "vitest";
import type { InvocationContext } from "@azure/functions";

vi.mock("durable-functions", () => ({ app: { activity: vi.fn() } }));

const mockGraphFetch = vi.fn();
vi.mock("../../../shared/graph", () => ({
  isGraphConfigured: vi.fn().mockReturnValue(false),
  graphFetch: mockGraphFetch,
}));

const { sendEmailHandler } = await import("../../activities/sendEmail");
const { isGraphConfigured } = await import("../../../shared/graph");

const mockCtx = { log: vi.fn(), error: vi.fn() } as unknown as InvocationContext;

beforeEach(() => {
  mockGraphFetch.mockReset();
  vi.mocked(isGraphConfigured).mockReturnValue(false);
  vi.mocked(mockCtx.log).mockClear();
});

describe("sendEmailHandler", () => {
  it("logs a mock email when Graph is not configured", async () => {
    await sendEmailHandler(
      { to: "user@test.com", subject: "Test", body: "Hello", context: {} },
      mockCtx
    );
    expect(mockCtx.log).toHaveBeenCalledWith(
      expect.stringContaining("[mock sendEmail]")
    );
    expect(mockGraphFetch).not.toHaveBeenCalled();
  });

  it("interpolates {{vars}} in to, subject, and body before sending", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(true);
    mockGraphFetch.mockResolvedValueOnce({ ok: true, status: 202 });

    await sendEmailHandler(
      {
        to: "{{email}}",
        subject: "Hello {{name}}",
        body: "Dear {{name}}, your id is {{id}}.",
        context: { email: "jane@test.com", name: "Jane", id: "sub-42" },
      },
      mockCtx
    );

    const call = mockGraphFetch.mock.calls[0];
    const bodyParsed = JSON.parse(call[1].body as string);
    expect(bodyParsed.message.toRecipients[0].emailAddress.address).toBe("jane@test.com");
    expect(bodyParsed.message.subject).toBe("Hello Jane");
    expect(bodyParsed.message.body.content).toBe("Dear Jane, your id is sub-42.");
  });

  it("calls /me/sendMail", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(true);
    mockGraphFetch.mockResolvedValueOnce({ ok: true, status: 202 });
    await sendEmailHandler(
      { to: "a@b.com", subject: "s", body: "b", context: {} },
      mockCtx
    );
    expect(mockGraphFetch).toHaveBeenCalledWith("/me/sendMail", expect.any(Object));
  });

  it("throws when Graph returns a non-ok response", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(true);
    mockGraphFetch.mockResolvedValueOnce({
      ok: false,
      status: 403,
      text: async () => "Forbidden",
    });
    await expect(
      sendEmailHandler({ to: "a@b.com", subject: "s", body: "b", context: {} }, mockCtx)
    ).rejects.toThrow("HTTP 403");
  });
});
