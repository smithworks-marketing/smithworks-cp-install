import fs from "node:fs";
import postcss from "postcss";
import prefixwrap from "postcss-prefixwrap";

const source = "node_modules/bootstrap/dist/css/bootstrap.css";
const target = "core/bootstrap-public.css";
const css = fs.readFileSync(source, "utf8");
const result = await postcss([prefixwrap(".public-frame")]).process(css, { from: undefined });
const scoped = result.css
  .replaceAll(".public-frame html", ".public-frame")
  .replaceAll(".public-frame body", ".public-frame")
  .replaceAll(".public-frame :root", ".public-frame");
fs.writeFileSync(target, scoped);
