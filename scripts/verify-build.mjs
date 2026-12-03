// Post-build guard over the real output in .next/. Fails the check if:
//  1. the joined email address appears in any built HTML, RSC payload or client bundle, or
//  2. the server-rendered contact form could leak input into a URL before hydration
//     (it must be method="post" with its submit button disabled).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const failures = [];

const profile = readFileSync(join(root, "src/content/profile.ts"), "utf8");
const m = profile.match(/email:\s*\{\s*user:\s*"([^"]+)",\s*domain:\s*"([^"]+)"/);
if (!m) failures.push("could not find profile.email in src/content/profile.ts");
const address = m ? `${m[1]}@${m[2]}`.toLowerCase() : null;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.(html|rsc|txt|js|json|body)$/.test(name)) out.push(path);
  }
  return out;
}

const scanned = [...walk(join(root, ".next/server/app")), ...walk(join(root, ".next/static"))];
if (scanned.length === 0) failures.push("no build output found; run `npm run build` first");
if (address) {
  for (const file of scanned) {
    if (readFileSync(file, "utf8").toLowerCase().includes(address)) failures.push(`email address found in ${file.slice(root.length)}`);
  }
}

const home = readFileSync(join(root, ".next/server/app/index.html"), "utf8");
const form = home.match(/<form[^>]*class="contact-form"[^>]*>/)?.[0];
if (!form) failures.push("contact form not found in built home page");
else {
  if (!/method="post"/i.test(form)) failures.push(`contact form is not method="post": ${form}`);
  const formHtml = home.slice(home.indexOf(form), home.indexOf("</form>", home.indexOf(form)));
  const submit = formHtml.match(/<button[^>]*type="submit"[^>]*>/)?.[0];
  if (!submit || !/\sdisabled(=""|\s|>)/.test(submit)) failures.push(`submit button is not disabled before hydration: ${submit}`);
}

if (failures.length) {
  console.error(`verify-build: FAIL\n- ${failures.join("\n- ")}`);
  process.exit(1);
}
console.log(`verify-build: ok (${scanned.length} build files scanned, form inert before hydration)`);
