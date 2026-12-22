import fs from "node:fs";
import path from "node:path";
import mysql from "mysql2/promise";
import { parseIngredientLine } from "../lib/recipe-scale";

function envFile(file: string) {
  const out: Record<string, string> = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\n/)) {
    const index = line.indexOf("=");
    if (index > 0) out[line.slice(0, index)] = line.slice(index + 1);
  }
  return out;
}

async function main() {
const old = envFile("/Users/coreysmith/.config/recipes/mysql.env");
const connection = await mysql.createConnection({
  host: "srv1920.hstgr.io",
  port: 3306,
  user: old.DATABASE_USER,
  password: old.DATABASE_PASSWORD,
  database: old.DATABASE_NAME,
  ssl: { rejectUnauthorized: false },
});

const [recipes] = await connection.query<mysql.RowDataPacket[]>(
  `SELECT id, title, slug, introduction, prep_time, cook_time, servings, serving_size, notes, instructions,
          calories, carbs, fiber, sugar, fat, protein, archived_at
   FROM recipes ORDER BY title`,
);
const [ingredients] = await connection.query<mysql.RowDataPacket[]>("SELECT recipe_id, position, line FROM recipe_ingredients ORDER BY position");
const [steps] = await connection.query<mysql.RowDataPacket[]>("SELECT recipe_id, position, line FROM recipe_steps ORDER BY position");
const [tags] = await connection.query<mysql.RowDataPacket[]>("SELECT recipe_id, position, tag FROM recipe_tags ORDER BY position");
const [aliases] = await connection.query<mysql.RowDataPacket[]>("SELECT recipe_id, slug FROM recipe_aliases");
const [author] = await connection.query<mysql.RowDataPacket[]>("SELECT image, image_type FROM users WHERE id = 1");

const dir = path.join(process.cwd(), "recipe-import");
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const photo = author[0];
let authorFile = "";
if (photo?.image && photo.image_type) {
  authorFile = photo.image_type === "image/png" ? "author.png" : "author.jpg";
  fs.writeFileSync(path.join(dir, authorFile), photo.image, { mode: 0o600 });
}

function rowsFor(table: mysql.RowDataPacket[], id: number) {
  return table.filter((row) => Number(row.recipe_id) === id);
}

const manifest = {
  author: authorFile ? { email: "smith@smithworks.marketing", file: authorFile, mime: String(photo.image_type) } : undefined,
  recipes: recipes.map((recipe) => {
    const instruction = String(recipe.instructions || "").trim();
    const stepLines = rowsFor(steps, Number(recipe.id)).map((row) => String(row.line || "").trim()).filter(Boolean);
    return {
      title: String(recipe.title || ""),
      slug: String(recipe.slug || ""),
      introduction: String(recipe.introduction || ""),
      prepTime: String(recipe.prep_time || ""),
      cookTime: String(recipe.cook_time || ""),
      servings: String(recipe.servings || ""),
      servingSize: String(recipe.serving_size || ""),
      ingredients: rowsFor(ingredients, Number(recipe.id)).map((row) => parseIngredientLine(String(row.line || ""))),
      instructions: instruction || (stepLines.length ? `<ol>${stepLines.map((line) => `<li>${line.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</li>`).join("")}</ol>` : ""),
      notes: String(recipe.notes || ""),
      calories: String(recipe.calories || ""),
      carbs: String(recipe.carbs || ""),
      fiber: String(recipe.fiber || ""),
      sugar: String(recipe.sugar || ""),
      fat: String(recipe.fat || ""),
      protein: String(recipe.protein || ""),
      tags: rowsFor(tags, Number(recipe.id)).map((row) => String(row.tag || "")).filter((tag) => tag.toLowerCase() !== "wrap"),
      archived: Boolean(recipe.archived_at),
      aliases: rowsFor(aliases, Number(recipe.id)).map((row) => String(row.slug || "")),
    };
  }),
};

fs.writeFileSync(path.join(dir, "manifest.json"), JSON.stringify(manifest), { mode: 0o600 });
console.log(`recipes ${manifest.recipes.length} author ${authorFile || "none"}`);
await connection.end();
}

main();
