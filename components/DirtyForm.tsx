"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

const DirtyContext = createContext(false);

export function formSnapshot(form: HTMLFormElement | null) {
  if (!form) return "";
  return [...new FormData(form).entries()].map(([key, value]) => {
    if (value instanceof File) return `${key}=${value.name}:${value.size}:${value.lastModified}`;
    return `${key}=${value}`;
  }).join("\n");
}

export function DirtyForm({
  action,
  className,
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const initial = useRef("");
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    initial.current = formSnapshot(ref.current);
    setDirty(false);
  }, []);
  function sync() {
    setDirty(formSnapshot(ref.current) !== initial.current);
  }
  return (
    <DirtyContext.Provider value={dirty}>
      <form ref={ref} action={action} className={className} onInput={sync} onChange={sync}>
        {children}
      </form>
    </DirtyContext.Provider>
  );
}

export function DirtySubmit({ label = "Save" }: { label?: string }) {
  const dirty = useContext(DirtyContext);
  return (
    <p className="actions">
      <button type="submit" disabled={!dirty}>{label}</button>
    </p>
  );
}
