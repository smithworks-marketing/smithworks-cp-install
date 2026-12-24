import { Help } from "@/components/Help";
import { getSetting } from "@/lib/data/operations";
import { currentPerson } from "@/lib/session";

export async function HeadingHelp({ title, text }: { title: string; text: string }) {
  const person = await currentPerson();
  const help = person ? (await getSetting(`help:${person.id}`)) !== "off" : false;
  return <h1 className="title-row">{title} <Help on={help} text={text} /></h1>;
}
