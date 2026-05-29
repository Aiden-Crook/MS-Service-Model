import { ServiceBusClient } from "@azure/service-bus";
import type { WorkflowTriggerMessage } from "./types";

const connectionString = process.env.SERVICE_BUS_CONNECTION;
const queueName = process.env.SERVICE_BUS_QUEUE ?? "workflow-triggers";

export function isServiceBusConfigured(): boolean {
  return Boolean(connectionString);
}

export async function enqueueWorkflowTrigger(message: WorkflowTriggerMessage): Promise<void> {
  if (!connectionString) {
    console.log("[mock service-bus] would enqueue:", message);
    return;
  }
  const client = new ServiceBusClient(connectionString);
  const sender = client.createSender(queueName);
  try {
    await sender.sendMessages({
      body: message,
      contentType: "application/json",
      subject: "form.submitted",
    });
  } finally {
    await sender.close();
    await client.close();
  }
}
