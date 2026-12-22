"use client";

import { useState } from "react";
import { loginAction, recoverAction, requestAccountAction } from "@/app/login/actions";
import type { LoginOptions } from "@/lib/login-module";

export function LoginChoices({
  options,
  returnTo,
  error,
  notice,
}: {
  options: LoginOptions;
  returnTo: string;
  error?: string;
  notice?: string;
}) {
  const [panel, setPanel] = useState<"sign" | "recover" | "request">("sign");
  return (
    <>
      {notice === "signed-out" ? <p>You are signed out.</p> : null}
      {notice === "recovery" ? <p>If that email is on an account, the request is waiting for a staff member. This site does not send email.</p> : null}
      {notice === "request" ? <p>The account request is waiting for a staff member. This site does not send email.</p> : null}
      {error === "1" ? <p className="error">That email or password is wrong.</p> : null}
      {error === "off" ? <p className="error">That option is turned off.</p> : null}
      {error && error !== "1" && error !== "off" ? <p className="error">{error}</p> : null}
      {panel === "sign" ? (
        <>
          <form className="sw-login-form" action={loginAction}>
            <input type="hidden" name="returnTo" value={returnTo} />
            <label className="form-label" htmlFor="email">Email</label>
            <input className="form-control" id="email" name="email" type="email" autoComplete="username" required />
            <label className="form-label" htmlFor="password">Password</label>
            <input className="form-control" id="password" name="password" type="password" autoComplete="current-password" required />
            <p className="actions"><button className="btn btn-primary" type="submit">Sign in</button></p>
          </form>
          {options.recovery || options.accountRequest ? (
            <p className="sw-login-links">
              {options.recovery ? <button className="sw-login-link" type="button" onClick={() => setPanel("recover")}>Forgot your username or password?</button> : null}
              {options.accountRequest ? <button className="sw-login-link" type="button" onClick={() => setPanel("request")}>Request an account</button> : null}
            </p>
          ) : null}
        </>
      ) : null}
      {panel === "recover" ? (
        <form className="sw-login-form" action={recoverAction}>
          <h2>Forgot your username or password?</h2>
          <p>Enter the email on the account. A staff member can confirm the sign-in email and make a reset link.</p>
          <label className="form-label" htmlFor="recover-email">Email</label>
          <input className="form-control" id="recover-email" name="email" type="email" autoComplete="username" required />
          <p className="actions"><button className="btn btn-primary" type="submit">Submit</button></p>
          <p className="sw-login-links"><button className="sw-login-link" type="button" onClick={() => setPanel("sign")}>Back to sign in</button></p>
        </form>
      ) : null}
      {panel === "request" ? (
        <form className="sw-login-form" action={requestAccountAction}>
          <h2>Request an account</h2>
          <p>Ask for an account. A staff member reviews the request and sends an invitation.</p>
          <label className="form-label" htmlFor="request-name">Name</label>
          <input className="form-control" id="request-name" name="name" autoComplete="name" required />
          <label className="form-label" htmlFor="request-email">Email</label>
          <input className="form-control" id="request-email" name="email" type="email" autoComplete="email" required />
          <label className="form-label" htmlFor="request-note">Note</label>
          <textarea className="form-control" id="request-note" name="note" rows={3} />
          <p className="actions"><button className="btn btn-primary" type="submit">Request account</button></p>
          <p className="sw-login-links"><button className="sw-login-link" type="button" onClick={() => setPanel("sign")}>Back to sign in</button></p>
        </form>
      ) : null}
    </>
  );
}
