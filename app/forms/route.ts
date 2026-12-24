import { pageFormAction, submitPageForm } from "./actions";

export async function POST(request: Request) {
  const form = await request.formData();
  if ((request.headers.get("accept") || "").includes("application/json")) {
    return Response.json(await submitPageForm(form));
  }
  await pageFormAction(form);
}
