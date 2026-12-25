// Builds the email alert from the scholarship data in index.html.
// Daily: only scholarships that hit a reminder day. Digest (Mondays or manual): everything in the next 30 days.
const fs = require("fs");
const html = fs.readFileSync("index.html", "utf8");
const i = html.indexOf("const S=["), j = html.indexOf("}));", i) + 4;
const S = new Function(html.slice(i, j) + ";return S")();

const CLOSE_DAYS = [14, 7, 3, 1, 0];   // email when a deadline is this many days away
const OPEN_DAYS = [7, 1, 0];           // email when applications open in this many days (0 = today)
const SITE = "https://mahaba254002.github.io/scholarships/";

// today in Nairobi
const today = new Date(new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Nairobi" }) + "T00:00:00Z");
const day = s => new Date(s + "T00:00:00Z");
const diff = s => Math.round((day(s) - today) / 864e5);
const nice = s => day(s).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const digest = process.env.MODE === "digest" || (process.env.MODE !== "daily" && today.getUTCDay() === 1);

const usable = S.filter(x => x.st !== "no" && x.st !== "closed");
const closing = usable.filter(x => x.e && diff(x.e) >= 0 && (!x.s || diff(x.s) <= 0))
  .filter(x => digest ? diff(x.e) <= 30 : CLOSE_DAYS.includes(diff(x.e)))
  .sort((a, b) => diff(a.e) - diff(b.e));
const opening = usable.filter(x => x.s && diff(x.s) >= 0 && x.e && diff(x.e) >= 0)
  .filter(x => digest ? diff(x.s) > 0 && diff(x.s) <= 30 : OPEN_DAYS.includes(diff(x.s)))
  .sort((a, b) => diff(a.s) - diff(b.s));

if (!closing.length && !opening.length) { console.log("Nothing to send today."); process.exit(0); }

const cell = s => String(s || "").replace(/\|/g, "/");
const when = n => n === 0 ? "**today**" : n === 1 ? "**tomorrow**" : `${n} days`;
const row = (x, date, n) => `| [${cell(x.name)}](${x.url}) | ${cell(x.cty)} | ${nice(date)} | ${when(n)} | ${cell(x.cov)} | ${x.ok ? "checked" : "unconfirmed"} |`;
const table = (rows, col) => `| Scholarship | Country | ${col} | In | Covers | Date |\n|---|---|---|---|---|---|\n${rows.join("\n")}`;

let body = `@${process.env.NOTIFY_USER}\n\n`;
if (closing.length) body += `## Closing soon (${closing.length})\n\n${table(closing.map(x => row(x, x.e, diff(x.e))), "Deadline")}\n\n`;
if (opening.length) body += `## Opening (${opening.length})\n\n${table(opening.map(x => row(x, x.s, diff(x.s))), "Opens")}\n\n`;
body += `"Unconfirmed" dates come from last year's cycle, so check the official page.\n\nFull list and your tracker: ${SITE}\n\n`;
body += `<sub>Sent by the "Scholarship email alerts" workflow in this repository. ${digest ? "This is the weekly digest of the next 30 days." : "Daily alerts go out only when a deadline is 14, 7, 3, 1 or 0 days away, or applications open in 7 days, tomorrow or today."} To stop them, disable the workflow under the Actions tab.</sub>\n`;

const parts = [];
if (closing.length) parts.push(`${closing.length} closing`);
if (opening.length) parts.push(`${opening.length} opening`);
const title = `${digest ? "Weekly scholarship digest" : "Scholarship alert"}, ${nice(today.toISOString().slice(0, 10))}: ${parts.join(", ")}`;
fs.writeFileSync("alert-title.txt", title);
fs.writeFileSync("alert-body.md", body);
console.log(title);
