"use client";

import { hideExpiredKeysAction } from "@/app/account/actions";

export function HideExpiredKeys({ hide }: { hide: boolean }) {
  return (
    <form action={hideExpiredKeysAction} className="hide-expired">
      <label htmlFor="hide-expired">
        <input
          id="hide-expired"
          type="checkbox"
          name="hide"
          value="1"
          defaultChecked={hide}
          onChange={(event) => event.currentTarget.form?.requestSubmit()}
        />
        Hide expired keys
      </label>
    </form>
  );
}