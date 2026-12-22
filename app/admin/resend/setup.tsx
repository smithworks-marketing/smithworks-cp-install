"use client";

import { useLayoutEffect, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { FieldTip } from "@/components/FieldTip";
import type { ResendRecord } from "@/lib/resend";
import { connectResendAction, disconnectResendAction, removeResendKeyAction, resendCheckAction, resendRecordsAction, resendTestAction, saveResendAction } from "./actions";
import { ConfirmResendButton } from "./remove-key";

type Tab = "connect" | "api" | "access" | "organizations";

export function ResendSetup({
  tab,
  focus,
  domain,
  fromName,
  fromEmail,
  domainId,
  records,
  checkNote,
  dnsStanding,
  testStanding,
  testError,
  connected,
  grant,
  keyHint,
  hasKey,
  testReadyConnect,
  testReadyApi,
  access,
  organizations,
  blocked = "",
}: {
  tab: Tab;
  focus: string;
  domain: string;
  fromName: string;
  fromEmail: string;
  domainId: string;
  records: ResendRecord[];
  checkNote: string;
  dnsStanding: string;
  testStanding: string;
  testError: string;
  connected: boolean;
  grant: string;
  keyHint: string;
  hasKey: boolean;
  testReadyConnect: boolean;
  testReadyApi: boolean;
  access: ReactNode;
  organizations: ReactNode;
  blocked?: string;
}) {
  const [current, setCurrent] = useState<Tab>(tab);
  const [domainValue, setDomainValue] = useState(domain);
  const [nameValue, setNameValue] = useState(fromName);
  const [emailValue, setEmailValue] = useState(fromEmail);
  const lock = current === "api" && connected
    ? "Resend Connect is connected. Disconnect it before using an API key."
    : current === "connect" && hasKey && !connected
      ? "An API key is connected. Remove the key before using Resend Connect."
      : "";
  const dirty = domainValue !== domain || nameValue !== fromName || emailValue !== fromEmail;
  const ready = current === "api" ? testReadyApi : testReadyConnect;
  const sendingOnly = connected && grant === "sending only";
  const dnsOff = current === "connect" && (!connected || sendingOnly);
  const wait = lock ? "" : !ready
    ? current === "api"
      ? "Send test stays off until an API key is saved, the address is saved, and Check DNS has verified the domain."
      : "Send test stays off until Resend is connected with full access, the address is saved, and Check DNS has verified the domain."
    : dirty
      ? "Save the address before sending a test."
      : "";

  useLayoutEffect(() => {
    setCurrent(tab);
  }, [tab]);

  useLayoutEffect(() => {
    if (!focus) return;
    document.getElementById(focus)?.scrollIntoView({ block: "start" });
  }, [focus]);

  return (
    <div className="resend-setup" id="resend-setup">
      <div className="page-subtabs" role="tablist" aria-label="Resend setup">
        <button type="button" role="tab" aria-selected={current === "connect"} onClick={() => setCurrent("connect")}>Resend Connect</button>
        <button type="button" role="tab" aria-selected={current === "api"} onClick={() => setCurrent("api")}>API Connect</button>
        <button type="button" role="tab" aria-selected={current === "access"} onClick={() => setCurrent("access")}>Access</button>
        <button type="button" role="tab" aria-selected={current === "organizations"} onClick={() => setCurrent("organizations")}>Organizations</button>
      </div>
      {current === "access" ? access : null}
      {current === "organizations" ? organizations : null}
      {current !== "access" && current !== "organizations" && blocked ? <p>{blocked}</p> : null}
      {current === "access" || current === "organizations" || blocked ? null : lock ? <p className="error">{lock}</p> : null}
      {current === "access" || current === "organizations" || blocked ? null : <fieldset disabled={Boolean(lock)}>
        {current === "connect" ? (
          <section className="panel" id="connect">
            <p><strong>1. Connect</strong></p>
            <p>Sign in with Resend and approve full access. Full access loads the DNS records and sends mail. A sending-only approval can send mail, and it cannot load or check DNS.</p>
            {connected ? <p>Connected. Resend granted {grant || "access"}.</p> : <p>Resend is not connected.</p>}
            {sendingOnly ? <p className="error">This sign-in can send mail. Get DNS records and Check DNS need full access. Connect again and approve full access.</p> : null}
            <div className="actions">
              <form action={connectResendAction}>
                <button type="submit">{connected ? "Reconnect with Resend" : "Connect with Resend"}</button>
              </form>
              {connected ? (
                <form action={disconnectResendAction}>
                  <ConfirmResendButton action={disconnectResendAction} label="Disconnect" question="Disconnect Resend? The sign-in is removed. A pasted key stays." tone="danger-outline" />
                </form>
              ) : null}
            </div>
          </section>
        ) : null}
        <form action={saveResendAction} className="panel">
          <input type="hidden" name="method" value={current} />
          {current === "api" ? (
            <div id="key">
              <p><strong>1. API key</strong></p>
              <p>A pasted key is the other way in. A sending key can send mail. Get DNS records and Check DNS need a full access key.</p>
              <div className="field-label">
                <label htmlFor="resend-key">API key</label>
                <FieldTip label="API key" text="Paste a full access key. Remove key clears the pasted key. The domain and the from address stay." />
              </div>
              {keyHint ? <p>A key is saved, ending in {keyHint}.</p> : null}
              <input id="resend-key" name="resendKey" type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} placeholder={keyHint ? "Paste a new key to replace it" : "re_"} />
              {keyHint ? <p className="actions"><ConfirmResendButton action={removeResendKeyAction} label="Remove key" question="Remove the saved API key? The domain and the from address stay." danger /></p> : null}
            </div>
          ) : null}
          <div id="address">
            <p><strong>2. Address</strong></p>
            <p>These fields are saved when you click Get DNS records, Check DNS, or Send test. Save address keeps them without calling Resend.</p>
            <div className="field-label">
              <label htmlFor="resend-domain">Sending domain</label>
              <FieldTip label="Sending domain" text="The domain on the message. Get DNS records loads the records from Resend. Add them where this domain's DNS is managed, then Check DNS." />
            </div>
            <input id="resend-domain" name="domain" value={domainValue} onChange={(event) => setDomainValue(event.target.value)} required />
            <div className="field-label">
              <label htmlFor="resend-from-name">From name</label>
              <FieldTip label="From name" text="The name beside the address. It starts as the site name." />
            </div>
            <input id="resend-from-name" name="fromName" value={nameValue} onChange={(event) => setNameValue(event.target.value)} required />
            <div className="field-label">
              <label htmlFor="resend-from-email">From address</label>
              <FieldTip label="From address" text="The address on the message. It has to be a mailbox on the sending domain." />
            </div>
            <input id="resend-from-email" name="fromEmail" type="email" value={emailValue} onChange={(event) => setEmailValue(event.target.value)} required />
            <p className="actions"><SaveAddressButton dirty={dirty} /></p>
          </div>
          <div id="dns">
            <p><strong>3. DNS</strong></p>
            <p>Get DNS records first. Check DNS then asks Resend whether those records are in place, and it says what changed.</p>
            <DnsLine note={checkNote} standing={dnsStanding} />
            {records.length ? (
              <div className="table-scroll">
                <table className="data-table resend-records">
                  <thead>
                    <tr><th>Type</th><th>Name</th><th>Value</th><th>Status</th></tr>
                  </thead>
                  <tbody>
                    {records.map((record) => (
                      <tr key={`${record.type}-${record.name}-${record.value}`}>
                        <td>{record.type}</td>
                        <td>{record.name}</td>
                        <td>{record.value}</td>
                        <td>{record.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            <p className="actions">
              <IntentButton intent="records" action={resendRecordsAction} idle="Get DNS records" disabled={dnsOff} />
              <IntentButton intent="check" action={resendCheckAction} idle="Check DNS" busy="Checking DNS…" disabled={dnsOff || !domainId} />
              <FieldTip label="Check DNS" text="Available after Get DNS records. It asks Resend to look up the records and reports whether anything changed." />
            </p>
          </div>
          <div id="test">
            <p><strong>4. Test</strong></p>
            <p className={testError ? "error" : undefined}>{testStanding}</p>
            {wait ? <p>{wait}</p> : null}
            <p className="actions">
              <IntentButton intent="test" action={resendTestAction} idle="Send test" disabled={Boolean(wait)} />
              <FieldTip label="Send test" text="Sends one message to the email on your account. It stays off until the sign-in or key, the address, and a verified domain are done." />
            </p>
          </div>
        </form>
      </fieldset>}
    </div>
  );
}

function SaveAddressButton({ dirty }: { dirty: boolean }) {
  const status = useFormStatus();
  return <button type="submit" name="intent" value="save" disabled={!dirty || status.pending}>Save address</button>;
}

function IntentButton({ intent, action, idle, busy, disabled }: { intent: string; action: (formData: FormData) => void | Promise<void>; idle: string; busy?: string; disabled?: boolean }) {
  const status = useFormStatus();
  const active = status.pending && status.data?.get("intent") === intent;
  return (
    <button type="submit" name="intent" value={intent} formAction={action} disabled={disabled || status.pending}>
      {active && busy ? busy : idle}
    </button>
  );
}

function DnsLine({ note, standing }: { note: string; standing: string }) {
  const status = useFormStatus();
  const checking = status.pending && status.data?.get("intent") === "check";
  if (checking) return <p className="resend-check is-waiting" role="status">Checking DNS…</p>;
  if (note) return <p className="resend-check" role="status">{note}</p>;
  return <p role="status">{standing}</p>;
}
