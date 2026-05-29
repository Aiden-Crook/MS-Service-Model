import * as df from "durable-functions";
import { InvocationContext } from "@azure/functions";
import { graphFetch, isGraphConfigured } from "../../shared/graph";
import { interpolate } from "../../shared/interpolate";

export interface SendTeamsMessageInput {
  teamId: string;
  channelId: string;
  message: string;
  context: Record<string, unknown>;
}

export async function sendTeamsMessageHandler(
  input: SendTeamsMessageInput,
  ctx: InvocationContext
): Promise<void> {
  const message = interpolate(input.message, input.context);

  if (!isGraphConfigured()) {
    ctx.log(
      `[mock sendTeamsMessage] team=${input.teamId} channel=${input.channelId} | ${message}`
    );
    return;
  }

  const res = await graphFetch(
    `/teams/${input.teamId}/channels/${input.channelId}/messages`,
    {
      method: "POST",
      body: JSON.stringify({ body: { contentType: "html", content: message } }),
    }
  );

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Teams message failed (HTTP ${res.status}): ${text}`);
  }
}

df.app.activity("SendTeamsMessageActivity", { handler: sendTeamsMessageHandler });
