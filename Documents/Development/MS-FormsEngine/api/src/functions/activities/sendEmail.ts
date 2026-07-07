import * as df from "durable-functions";
import { InvocationContext } from "@azure/functions";
import { graphFetch, isGraphConfigured } from "../../shared/graph";
import { interpolate } from "../../shared/interpolate";

export interface SendEmailInput {
  to: string;
  subject: string;
  body: string;
  context: Record<string, unknown>;
}

export async function sendEmailHandler(
  input: SendEmailInput,
  ctx: InvocationContext
): Promise<void> {
  const to = interpolate(input.to, input.context);
  const subject = interpolate(input.subject, input.context);
  const body = interpolate(input.body, input.context);

  if (!isGraphConfigured()) {
    ctx.log(`[mock sendEmail] To: ${to} | Subject: ${subject}`);
    return;
  }

  const res = await graphFetch("/me/sendMail", {
    method: "POST",
    body: JSON.stringify({
      message: {
        subject,
        body: { contentType: "HTML", content: body },
        toRecipients: [{ emailAddress: { address: to } }],
      },
      saveToSentItems: true,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`sendMail failed (HTTP ${res.status}): ${text}`);
  }
}

df.app.activity("SendEmailActivity", { handler: sendEmailHandler });
