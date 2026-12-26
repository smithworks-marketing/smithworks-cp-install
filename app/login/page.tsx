import { redirect } from "next/navigation";
import { LoginChoices } from "@/components/LoginChoices";
import { LoginModule } from "@/components/LoginModule";
import { SystemPage } from "@/components/SystemPage";
import { getSetting } from "@/lib/data/operations";
import { loginContent, loginOptions } from "@/lib/login-module";
import { signedInLandingPath } from "@/lib/role-home";
import { currentPerson, safeReturn } from "@/lib/session";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string; returnTo?: string }> }) {
  const person = await currentPerson();
  if (person) redirect(await signedInLandingPath(person.id));
  const query = await searchParams;
  const returnTo = safeReturn(query.returnTo || "/dashboard");
  let stored: unknown = {};
  try {
    const raw = await getSetting("login_module");
    stored = raw ? JSON.parse(raw) : {};
  } catch {
    stored = {};
  }
  const content = loginContent(stored);
  return (
    <SystemPage templateKey="login">
      <LoginModule content={content}>
        <LoginChoices options={loginOptions(content)} returnTo={returnTo} error={query.error} notice={query.notice} />
      </LoginModule>
    </SystemPage>
  );
}
