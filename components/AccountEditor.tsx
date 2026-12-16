"use client";

import { useRef, useState } from "react";
import { saveAccountAction } from "@/app/account/actions";
import { BioEditor } from "@/components/BioEditor";
import { profileInitials } from "@/lib/profile-text";

export function AccountEditor({
  email,
  firstName,
  lastName,
  publicName,
  showPublicName,
  imageId,
  bio,
  notice,
  error,
}: {
  email: string;
  firstName: string;
  lastName: string;
  publicName: string;
  showPublicName: boolean;
  imageId: string;
  bio: string;
  notice: string;
  error: string;
}) {
  const file = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState(imageId ? `/files/${imageId}` : "");
  const [photoFailed, setPhotoFailed] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [chosen, setChosen] = useState(false);
  const [first, setFirst] = useState(firstName);
  const [last, setLast] = useState(lastName);
  const [publicLabel, setPublicLabel] = useState(publicName);
  const [showPublic, setShowPublic] = useState(showPublicName);
  const [text, setText] = useState(bio);
  const [nextEmail, setNextEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const dirty = first !== firstName || last !== lastName || publicLabel !== publicName || showPublic !== showPublicName || text !== bio || chosen || removed || nextEmail.trim() !== "" || confirmEmail.trim() !== "";
  const shown = (showPublic && publicLabel.trim()) || [first, last].filter(Boolean).join(" ") || email;
  return (
    <div className="panel account-editor">
      {error ? <p className="error">{error}</p> : null}
      {notice ? <p className="muted">{notice}</p> : null}
      <div className="account-columns">
      <form className="account-form" action={saveAccountAction}>
        <div className="account-identity">
        <div className="account-photo-editor">
          <div className="account-photo-frame">
            <span className="account-initials" aria-hidden="true">{profileInitials(shown)}</span>
            {photo && !photoFailed ? <img className="account-photo" src={photo} alt="" onError={() => setPhotoFailed(true)} /> : null}
            <button className="account-pencil" type="button" aria-label={photo ? "Replace image" : "Choose image"} onClick={() => file.current?.click()}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zm2.92 2.83H5v-.92l9.06-9.06.92.92L5.92 20.08zM20.71 7.04a1 1 0 0 0 0-1.41l-2.34-2.34a1 1 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z" /></svg>
            </button>
            <input ref={file} name="image" type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label="User image" onChange={(event) => {
              const next = event.target.files?.[0];
              if (!next) return;
              setPhoto(URL.createObjectURL(next));
              setPhotoFailed(false);
              setChosen(true);
              setRemoved(false);
            }} />
          </div>
          {photo ? <button className="account-remove" type="button" onClick={() => { setPhoto(""); setPhotoFailed(false); setRemoved(true); setChosen(false); if (file.current) file.current.value = ""; }}>Remove image</button> : null}
          {photoFailed ? <p className="error">That image could not be shown. Use a JPEG, PNG, WebP, or GIF.</p> : null}
          <input type="hidden" name="removeImage" value={removed ? "1" : ""} />
        </div>
        <label htmlFor="first-name">First name</label>
        <input id="first-name" name="firstName" value={first} required autoComplete="given-name" onChange={(event) => setFirst(event.target.value)} />
        <label htmlFor="last-name">Last name</label>
        <input id="last-name" name="lastName" value={last} required autoComplete="family-name" onChange={(event) => setLast(event.target.value)} />
        <label htmlFor="public-name">Public name</label>
        <input id="public-name" name="publicName" value={publicLabel} maxLength={100} autoComplete="nickname" onChange={(event) => setPublicLabel(event.target.value)} />
        <label className="account-check"><input type="checkbox" name="showPublicName" value="1" checked={showPublic} onChange={(event) => setShowPublic(event.target.checked)} /> Show my public name instead of my name</label>
        <label htmlFor="bio">Bio</label>
        <BioEditor value={bio} onChange={setText} />
        <input type="hidden" name="bio" value={text} />
        <p className="actions account-save"><button type="submit" disabled={!dirty}>Save</button></p>
        </div>
        <div className="account-email">
          <h2>Email</h2>
          <label htmlFor="current-email">Current email</label>
          <input id="current-email" type="email" value={email} readOnly autoComplete="username" />
          <label htmlFor="new-email">New email</label>
          <input id="new-email" name="email" type="email" value={nextEmail} autoComplete="off" onChange={(event) => setNextEmail(event.target.value)} />
          <label htmlFor="confirm-email">Confirm email</label>
          <input id="confirm-email" name="emailConfirm" type="email" value={confirmEmail} autoComplete="off" onChange={(event) => setConfirmEmail(event.target.value)} />
        </div>
      </form>
      <form className="account-password" action="/account/reset" method="post">
        <h2>Password</h2>
        <p className="muted">A reset link will be emailed to {email}.</p>
        <p className="actions"><button type="submit">Email me a reset link</button></p>
      </form>
      </div>
    </div>
  );
}
