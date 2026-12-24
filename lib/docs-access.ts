import { capabilities } from "./data/operations";
import { currentPerson, personCapabilities } from "./session";

export async function personCanReadDocs(personId: string) {
  const caps = await capabilities(personId, null);
  return caps.has("documentation.read");
}

export async function canReadDocs() {
  const person = await currentPerson();
  if (!person) return false;
  const { caps } = await personCapabilities(person.id);
  return caps.has("documentation.read");
}
