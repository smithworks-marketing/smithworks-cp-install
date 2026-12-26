"use client";

import { useState } from "react";
import { restoreEnablementTrainingAction, saveEnablementTrainingAction, testEnablementConnectionAction } from "@/app/admin/ai/enablement/actions";
import { AiTestConnection } from "@/components/AiTestConnection";
import { InstructionText } from "@/components/InstructionText";
import { Repeater } from "@/components/Repeater";
import { INTRODUCTION_LIMIT, PURPOSE_LIMIT, SECTION_LIMIT, SECTION_TEXT_LIMIT, TITLE_LIMIT, type InstructionSection } from "@/lib/ai-meta-instructions";

export function AiTrainingForm({
  caller,
  development = false,
  introduction,
  sections,
  provider,
  model,
  providers,
  modelsByProvider,
  tested,
  canTest,
}: {
  caller: string;
  development?: boolean;
  introduction: string;
  sections: InstructionSection[];
  provider: string;
  model: string;
  providers: Array<{ id: string; name: string }>;
  modelsByProvider: Record<string, string[]>;
  tested: boolean;
  canTest: boolean;
}) {
  const startingProvider = provider || providers[0]?.id || "";
  const startingModels = modelsByProvider[startingProvider] || [];
  const startingModel = startingModels.includes(model) ? model : startingModels[0] || "";
  const [intro, setIntro] = useState(introduction);
  const [items, setItems] = useState(sections);
  const [chosenProvider, setChosenProvider] = useState(startingProvider);
  const [chosenModel, setChosenModel] = useState(startingModel);
  const models = modelsByProvider[chosenProvider] || [];
  const modelDirty = chosenProvider !== startingProvider || chosenModel !== startingModel;
  const trainingDirty = intro !== introduction || JSON.stringify(items) !== JSON.stringify(sections);
  return (
    <>
      <form action={saveEnablementTrainingAction} className="panel">
        <input type="hidden" name="caller" value={caller} />
        {development ? <input type="hidden" name="development" value="1" /> : null}
        <h2>Model</h2>
        {providers.length ? (
          <>
            <label htmlFor={`${caller}-provider`}>Provider</label>
            <select id={`${caller}-provider`} name="provider" value={chosenProvider} onChange={(event) => {
              const nextProvider = event.target.value;
              const nextModels = modelsByProvider[nextProvider] || [];
              setChosenProvider(nextProvider);
              setChosenModel(nextProvider === provider && nextModels.includes(model) ? model : nextModels[0] || "");
            }}>
              {providers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
            <label htmlFor={`${caller}-model`}>Model</label>
            {models.length ? (
              <select id={`${caller}-model`} name="model" value={chosenModel} onChange={(event) => setChosenModel(event.target.value)} required>
                {models.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            ) : <p>The models could not be loaded.</p>}
            <AiTestConnection canTest={canTest && Boolean(chosenProvider && chosenModel)} passed={tested} action={() => testEnablementConnectionAction(caller)}>
              <button type="submit" disabled={!modelDirty}>Save</button>
            </AiTestConnection>
          </>
        ) : (
          <>
            <input type="hidden" name="provider" value={provider} />
            <input type="hidden" name="model" value={model} />
            <p>Turn AI on, then save a key under Extensions, then AI.</p>
          </>
        )}
        <h2>Introduction</h2>
        <p>This is the purpose of the extension. It is sent with every recommendation.</p>
        <InstructionText id={`${caller}-introduction`} label="Introduction" value={intro} max={INTRODUCTION_LIMIT} onChange={setIntro} />
        <input type="hidden" name="introduction" value={intro} />
        <input type="hidden" name="sections" value={JSON.stringify(items)} />
        <Repeater
          title="Instruction sections"
          help="Each section is one instruction page. The index is built from the title and the purpose."
          addLabel="Add"
          max={SECTION_LIMIT}
          items={items}
          blank={{ id: `section-${Math.random().toString(36).slice(2, 8)}`, title: "", purpose: "", body: "" }}
          label={(item) => item.title || "Instruction"}
          onChange={setItems}
          editor={(item, update) => (
            <>
              <label htmlFor="section-title">Title</label>
              <input id="section-title" value={item.title} maxLength={TITLE_LIMIT} onChange={(event) => update({ ...item, title: event.target.value })} />
              <label htmlFor="section-purpose">Section purpose</label>
              <input id="section-purpose" value={item.purpose} maxLength={PURPOSE_LIMIT} onChange={(event) => update({ ...item, purpose: event.target.value })} />
              <InstructionText key={item.id} id="section-text" label="Section text" value={item.body} max={SECTION_TEXT_LIMIT} onChange={(body) => update({ ...item, body })} />
            </>
          )}
        />
        <p className="actions"><button type="submit" disabled={!trainingDirty}>Save training</button></p>
      </form>
      <form action={restoreEnablementTrainingAction}>
        <input type="hidden" name="caller" value={caller} />
        {development ? <input type="hidden" name="development" value="1" /> : null}
        <p className="actions"><button type="submit">Restore the starting training</button></p>
      </form>
    </>
  );
}
