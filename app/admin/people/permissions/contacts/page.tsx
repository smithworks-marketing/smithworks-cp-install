import { ContactAccessForm } from "@/components/ContactAccessForm";
import { HeadingHelp } from "@/components/HeadingHelp";
import { PermissionsTabs } from "@/components/PermissionsTabs";
import { saveContactAccessAction } from "@/app/admin/crm/actions";
import { contactAccessSetting } from "@/lib/data/crm";
import { requirePeopleManager } from "@/lib/session";

export default async function ContactAccessPage({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const query = await searchParams;
  await requirePeopleManager();
  const access = await contactAccessSetting();
  return (
    <main>
      <HeadingHelp title="Permissions and Roles" text="This is the default for every user. Staff and Admin can see every contact. Everyone else stays inside the organizations they belong to." />
      <PermissionsTabs current="contacts" />
      {query.error ? <p className="error">{query.error}</p> : null}
      {query.saved ? <p>Saved.</p> : null}
      <ContactAccessForm access={access} action={saveContactAccessAction} />
    </main>
  );
}
