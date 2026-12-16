import { removeAiKeyAction, saveAiKeyAction } from "./actions";
import { ConfirmControl } from "@/components/ConfirmModal";
import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import { HeadingHelp } from "@/components/HeadingHelp";
import { AI_PROVIDERS, keyHint, readAiKeys } from "@/lib/ai";
import { getSetting } from "@/lib/data/operations";
import { assertExtensionEnabled, assertExtensionSet } from "@/lib/extension-state";
import { requireStaff } from "@/lib/session";
import { notFound } from "next/navigation";

export default async function AiPage({ searchParams }: { searchParams: Promise<{ saved?: string; removed?: string; error?: string }> }) {
  const { person } = await requireStaff();
  await assertExtensionEnabled("ai");
  try {
    await assertExtensionSet(person.id, "ai", "configure");
  } catch {
    notFound();
  }
  const query = await searchParams;
  const keys = readAiKeys(await getSetting("ai_keys"));
  return (
    <main>
      <HeadingHelp title="AI" text="Grok, OpenAI, and Anthropic can each have a key at the same time. A saved key is not shown again. This screen does not call a provider. Another extension chooses which connected provider to use, and can ask each of them." />
      {query.saved ? <p>Saved.</p> : null}
      {query.removed ? <p>Removed.</p> : null}
      {query.error === "key" ? <p className="error">Enter a key.</p> : null}
      {query.error === "provider" ? <p className="error">That provider is not on this screen.</p> : null}
      {AI_PROVIDERS.map((provider) => {
        const hint = keyHint(keys[provider.id] || "");
        return (
          <section key={provider.id} className="panel">
            <h2>{provider.name}</h2>
            <p>{hint ? `Connected. The key ends in ${hint}.` : "Not connected."}</p>
            <DirtyForm action={saveAiKeyAction}>
              <input type="hidden" name="provider" value={provider.id} />
              <label htmlFor={`ai-key-${provider.id}`}>API key</label>
              <input id={`ai-key-${provider.id}`} name="key" type="password" autoComplete="off" />
              <DirtySubmit />
            </DirtyForm>
            {hint ? (
              <form action={removeAiKeyAction}>
                <input type="hidden" name="provider" value={provider.id} />
                <ConfirmControl label="Remove key" question={`Remove the ${provider.name} key?`} confirmLabel="Remove key" danger action={removeAiKeyAction} />
              </form>
            ) : null}
          </section>
        );
      })}
    </main>
  );
}
