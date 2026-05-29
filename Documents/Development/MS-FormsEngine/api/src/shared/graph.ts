import { ClientSecretCredential } from "@azure/identity";

let credential: ClientSecretCredential | null = null;

function getCredential(): ClientSecretCredential {
  if (!credential) {
    credential = new ClientSecretCredential(
      process.env.AZURE_TENANT_ID!,
      process.env.AZURE_CLIENT_ID!,
      process.env.AZURE_CLIENT_SECRET!
    );
  }
  return credential;
}

export function isGraphConfigured(): boolean {
  return Boolean(
    process.env.AZURE_TENANT_ID &&
    process.env.AZURE_CLIENT_ID &&
    process.env.AZURE_CLIENT_SECRET
  );
}

export async function graphFetch(
  path: string,
  options: RequestInit = {}
): Promise<Response> {
  const result = await getCredential().getToken("https://graph.microsoft.com/.default");
  if (!result) throw new Error("Failed to acquire Graph token");
  return fetch(`https://graph.microsoft.com/v1.0${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${result.token}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
}
