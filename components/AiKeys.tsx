import { removeAiKeyAction, saveAiKeyAction } from "@/app/admin/ai/actions";
import { ConfirmControl } from "@/components/ConfirmModal";
import { DirtyForm, DirtySubmit } from "@/components/DirtyForm";
import { AI_PROVIDERS, keyHint } from "@/lib/ai";

export function AiKeys({ keys }: { keys: Record<string, string> }) {
  return (
    <>
      <p>Grok, OpenAI, and Anthropic can each have a key at the same time. A saved key is not shown again. This screen does not call a provider. Another extension chooses which connected provider to use, and can ask each of them.</p>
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
    </>
  );
}
