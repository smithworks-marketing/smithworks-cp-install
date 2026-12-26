"use client";

import { hideArchivedOrganizationsAction } from "@/app/admin/actions";

export function HideArchivedOrganizations({ hide }: { hide: boolean }) {
  return (
    <form action={hideArchivedOrganizationsAction} className="hide-archived">
      <label htmlFor="hide-archived">
        <input
          id="hide-archived"
          type="checkbox"
          name="hide"
          value="1"
          defaultChecked={hide}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
        />
        Hide archived organizations
      </label>
    </form>
  );
}
