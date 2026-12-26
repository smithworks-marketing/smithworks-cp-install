"use client";

import { useState } from "react";
import { saveFiveStarSettingsAction } from "@/app/admin/extensions/five-star-actions";
import type { FiveStarComments } from "@/lib/five-star-slot";

export function FiveStarSettingsForm({ comments, ratedColor, emptyColor, ratedDefault, emptyDefault, scope = "" }: { comments: FiveStarComments; ratedColor: string; emptyColor: string; ratedDefault: string; emptyDefault: string; scope?: string }) {
  const [value, setValue] = useState(comments);
  const [rated, setRated] = useState(ratedColor || ratedDefault);
  const [empty, setEmpty] = useState(emptyColor || emptyDefault);
  const unchanged = value === comments && rated === (ratedColor || ratedDefault) && empty === (emptyColor || emptyDefault);
  return (
    <form action={saveFiveStarSettingsAction} className="panel">
      {scope ? <input type="hidden" name="scope" value={scope} /> : null}
      <label htmlFor="five-star-comments">Commenting</label>
      <select id="five-star-comments" name="comments" value={value} onChange={(event) => setValue(event.target.value as FiveStarComments)}>
        <option value="off">Off</option>
        <option value="collect">Collect</option>
        <option value="display">Collect and display</option>
      </select>
      <p>Off stores stars only. Collect stores a comment with the rating and does not print it. Collect and display prints a comment where a placement asks for comments.</p>
      <label htmlFor="five-star-rated">Rated star color</label>
      <input id="five-star-rated" name="ratedColor" type="color" value={rated} onChange={(event) => setRated(event.target.value)} />
      <p>Rated stars start as Utility Colors / Warning.</p>
      <label htmlFor="five-star-empty">Not-rated star color</label>
      <input id="five-star-empty" name="emptyColor" type="color" value={empty} onChange={(event) => setEmpty(event.target.value)} />
      <p>Not-rated stars start as Utility Colors / Light.</p>
      <p className="actions"><button type="submit" disabled={unchanged}>Save</button></p>
    </form>
  );
}
