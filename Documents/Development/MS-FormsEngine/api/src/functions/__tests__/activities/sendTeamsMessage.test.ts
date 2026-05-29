import { describe, it, expect, vi, beforeEach } from "vitest";
import type { InvocationContext } from "@azure/functions";

vi.mock("durable-functions", () => ({ app: { activity: vi.fn() } }));

const mockGraphFetch = vi.fn();
vi.mock("../../../shared/graph", () => ({
  isGraphConfigured: vi.fn().mockReturnValue(false),
  graphFetch: mockGraphFetch,
}));

const { sendTeamsMessageHandler } = await import("../../activities/sendTeamsMessage");
const { isGraphConfigured } = await import("../../../shared/graph");

const mockCtx = { log: vi.fn(), error: vi.fn() } as unknown as InvocationContext;

beforeEach(() => {
  mockGraphFetch.mockReset();
  vi.mocked(isGraphConfigured).mockReturnValue(false);
  vi.mocked(mockCtx.log).mockClear();
});

describe("sendTeamsMessageHandler", () => {
  it("logs a mock message when Graph is not configured", async () => {
    await sendTeamsMessageHandler(
      { teamId: "t1", channelId: "c1", message: "Hello", context: {} },
      mockCtx
    );
    expect(mockCtx.log).toHaveBeenCalledWith(
      expect.stringContaining("[mock sendTeamsMessage]")
    );
    expect(mockGraphFetch).not.toHaveBeenCalled();
  });

  it("interpolates {{vars}} in the message body", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(true);
    mockGraphFetch.mockResolvedValueOnce({ ok: true, status: 201 });

    await sendTeamsMessageHandler(
      {
        teamId: "team-1",
        channelId: "ch-1",
        message: "Submission {{id}} received from {{name}}",
        context: { id: "sub-1", name: "Jane" },
      },
      mockCtx
    );

    const body = JSON.parse(mockGraphFetch.mock.calls[0][1].body as string);
    expect(body.body.content).toBe("Submission sub-1 received from Jane");
  });

  it("calls the correct Graph path using teamId and channelId", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(true);
    mockGraphFetch.mockResolvedValueOnce({ ok: true, status: 201 });

    await sendTeamsMessageHandler(
      { teamId: "team-42", channelId: "ch-99", message: "Hi", context: {} },
      mockCtx
    );
    expect(mockGraphFetch).toHaveBeenCalledWith(
      "/teams/team-42/channels/ch-99/messages",
      expect.any(Object)
    );
  });

  it("throws when Graph returns a non-ok response", async () => {
    vi.mocked(isGraphConfigured).mockReturnValue(true);
    mockGraphFetch.mockResolvedValueOnce({
      ok: false,
      status: 404,
      text: async () => "Channel not found",
    });
    await expect(
      sendTeamsMessageHandler(
        { teamId: "t1", channelId: "bad", message: "Hi", context: {} },
        mockCtx
      )
    ).rejects.toThrow("HTTP 404");
  });
});
