import { AiTrainingForm } from "@/components/AiTrainingForm";
import { listProviderModels, readAiKeys } from "@/lib/ai";
import { readEnablementSetup } from "@/lib/ai-enablement";
import { connectedProviders } from "@/lib/ai-meta";
import { getSecretSetting } from "@/lib/secret-settings";

export async function ExtensionAiSetup({ id, development = false }: { id: string; development?: boolean }) {
  const setup = await readEnablementSetup(id);
  const keys = readAiKeys(await getSecretSetting("ai_keys"));
  const providers = connectedProviders(keys);
  const modelsByProvider: Record<string, string[]> = {};
  for (const item of providers) modelsByProvider[item.id] = await listProviderModels(item.id, keys[item.id]);
  const tested = Boolean(setup.testedAt && setup.testedProvider === setup.provider && setup.testedModel === setup.model && setup.provider && keys[setup.provider]);
  return (
    <AiTrainingForm
      caller={id}
      development={development}
      introduction={setup.introduction}
      sections={setup.sections}
      provider={setup.provider}
      model={setup.model}
      providers={providers}
      modelsByProvider={modelsByProvider}
      tested={tested}
      canTest={Boolean(setup.provider && setup.model && keys[setup.provider])}
    />
  );
}
