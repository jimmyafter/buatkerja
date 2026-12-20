// Generates src/tokens.css from src/index.ts (run through Node's TS type stripping).
import { writeFileSync } from "node:fs";
import { renderCss } from "../src/index.ts";
writeFileSync(new URL("../src/tokens.css", import.meta.url), renderCss());
process.stdout.write("tokens.css written\n");
