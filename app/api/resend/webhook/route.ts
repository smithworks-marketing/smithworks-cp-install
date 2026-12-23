import { acceptResendWebhook } from "@/lib/data/resend-webhook";

export async function POST(request: Request) {
  const body = await request.text();
  const accepted = await acceptResendWebhook(body, {
    id: request.headers.get("svix-id") || "",
    timestamp: request.headers.get("svix-timestamp") || "",
    signature: request.headers.get("svix-signature") || "",
  }).catch(() => false);
  return new Response(accepted ? "ok" : "no", { status: accepted ? 200 : 401 });
}
