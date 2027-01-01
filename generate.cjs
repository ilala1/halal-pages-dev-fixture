/**
 * Regenerates every page and PDF of this test fixture. All content is synthetic.
 * Usage: npm install && node generate.cjs   (sharp is needed only for the scanned page)
 */
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

const OUT = __dirname;
const MOSQUE = "Exampleton Test Mosque (fictional)";
const NOTICE = "HALAL PAGES SOFTWARE TEST FIXTURE - FICTIONAL MOSQUE - NOT REAL PRAYER TIMES";
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const pad = (n) => String(n).padStart(2, "0");
const clock = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
const daysIn = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/**
 * Rough sun-based values for an invented place at 52 degrees north, so that parsers' sanity checks pass.
 * They are not a prayer calculation and must not be used for prayer.
 */
function timesFor(month, day, shift = 0) {
  const date = Date.UTC(2027, month - 1, day);
  const n = Math.round((date - Date.UTC(2027, 0, 0)) / 86400000);
  const rad = Math.PI / 180;
  const decl = -23.44 * Math.cos(rad * (360 / 365) * (n + 10));
  const b = rad * (360 / 365) * (n - 81);
  const equation = 9.87 * Math.sin(2 * b) - 7.53 * Math.cos(b) - 1.5 * Math.sin(b);
  // British Summer Time 2027: 28 March to 30 October inclusive.
  const summer = date >= Date.UTC(2027, 2, 28) && date < Date.UTC(2027, 9, 31) ? 60 : 0;
  const noon = 720 - equation + 4 + summer;
  const halfDay =
    (Math.acos((Math.sin(rad * -0.83) - Math.sin(rad * 52) * Math.sin(rad * decl)) / (Math.cos(rad * 52) * Math.cos(rad * decl))) / rad) * 4;
  const sunrise = Math.round(noon - halfDay);
  const sunset = Math.round(noon + halfDay) + shift;
  const dhuhr = Math.round(noon) + 5;
  const asr = Math.round(noon + halfDay * 0.6);
  const fajr = sunrise - 100;
  const isha = sunset + 90;
  return [fajr, fajr + 25, sunrise, dhuhr, dhuhr + 30, asr, asr + 25, sunset, isha, isha + 30].map(clock);
}

/** Column x positions and headings. `named` parses directly; `unnamed` needs column mapping. */
const XS = [160, 420, 570, 720, 860, 1000, 1150, 1300, 1450, 1600, 1750];
const LAYOUTS = {
  named: [
    ["Date", ""], ["Fajr", "Start"], ["Fajr", "Jama'ah"], ["Sunrise", ""], ["Dhuhr", "Start"], ["Dhuhr", "Jama'ah"],
    ["Asr", "Start"], ["Asr", "Jama'ah"], ["Maghrib", "Start"], ["Isha", "Start"], ["Isha", "Jama'ah"],
  ],
  unnamed: [
    ["", "Date"], ["", "Begins"], ["", "Iqamah"], ["", "Sunrise"], ["", "Begins"], ["", "Iqamah"],
    ["", "Begins"], ["", "Iqamah"], ["", "Begins"], ["", "Begins"], ["", "Iqamah"],
  ],
};

/** One month as a list of positioned strings on a 2000 x 3000 page. */
function monthItems(year, month, { layout = "named", shift = 0, note = "" } = {}) {
  const items = [
    [160, 2930, `${MOSQUE}`],
    [160, 2870, NOTICE],
    [900, 3000 - 40, `Prayer Timetable ${MONTHS[month - 1]} ${year}`],
  ];
  if (note) items.push([160, 2810, note]);
  LAYOUTS[layout].forEach(([top, bottom], i) => {
    if (top) items.push([XS[i], 2740, top]);
    if (bottom) items.push([XS[i], 2700, bottom]);
  });
  for (let day = 1; day <= daysIn(year, month); day += 1) {
    const y = 2650 - (day - 1) * 70;
    items.push([XS[0], y, String(day)]);
    timesFor(month, day, shift).forEach((t, i) => items.push([XS[i + 1], y, t]));
  }
  return items;
}

function pdfBuffer(objects) {
  const chunks = [Buffer.from("%PDF-1.4\n")];
  const offsets = [];
  let length = chunks[0].length;
  objects.forEach((body, i) => {
    offsets.push(length);
    const parts = Array.isArray(body) ? body : [body];
    const obj = Buffer.concat([Buffer.from(`${i + 1} 0 obj\n`), ...parts.map((p) => Buffer.from(p)), Buffer.from("\nendobj\n")]);
    chunks.push(obj);
    length += obj.length;
  });
  const xref = offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  chunks.push(
    Buffer.from(
      `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${xref}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`,
    ),
  );
  return Buffer.concat(chunks);
}

const escapePdf = (s) => s.replace(/[\\()]/g, (c) => `\\${c}`);

function textPdf(pages) {
  const font = 3 + pages.length * 2;
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 2} 0 R`).join(" ")}] >>`,
  ];
  pages.forEach((items, i) => {
    const content = items.map(([x, y, s]) => `BT /F1 28 Tf 1 0 0 1 ${x} ${y} Tm (${escapePdf(s)}) Tj ET`).join("\n");
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 2000 3000] /Resources << /Font << /F1 ${font} 0 R >> >> /Contents ${4 + i * 2} 0 R >>`,
      `<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`,
    );
  });
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  return pdfBuffer(objects);
}

/** The same sheet as an image only, so it has no text layer. */
async function scannedPdf(items) {
  const xml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/'/g, "&apos;");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="2000" height="3000"><rect width="2000" height="3000" fill="white"/>` +
    items.map(([x, y, s]) => `<text x="${x}" y="${3000 - y}" font-family="DejaVu Sans, sans-serif" font-size="30">${xml(s)}</text>`).join("") +
    "</svg>";
  const jpeg = await sharp(Buffer.from(svg)).flatten({ background: "#ffffff" }).grayscale().toColourspace("b-w").jpeg({ quality: 85 }).toBuffer();
  const content = "q 2000 0 0 3000 0 0 cm /Im1 Do Q";
  return pdfBuffer([
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Count 1 /Kids [3 0 R] >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 2000 3000] /Resources << /XObject << /Im1 5 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    [
      `<< /Type /XObject /Subtype /Image /Width 2000 /Height 3000 /ColorSpace /DeviceGray /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`,
      jpeg,
      "\nendstream",
    ],
  ]);
}

function page(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow, noarchive">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
</head>
<body>
<p><strong>This website is a Halal Pages software test fixture. The mosque is fictional and the times are synthetic. Do not use them for prayer.</strong></p>
<h1>${title}</h1>
${body}
</body>
</html>
`;
}

function write(file, data) {
  const target = path.join(OUT, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, data);
}

/** Scenario pages never link to each other, so one discovery run sees one scenario. */
const SCENARIOS = [
  ["monthly", "Monthly timetable", "prayer-timetable-january-2027.pdf"],
  ["template-month-1", "Monthly timetable, layout needing mapping (month 1)", "prayer-timetable-january-2027.pdf"],
  ["template-month-2", "Monthly timetable, same layout (month 2)", "prayer-timetable-february-2027.pdf"],
  ["changed-layout", "Monthly timetable, changed layout", "prayer-timetable-march-2027.pdf"],
  ["annual", "Annual timetable 2027", "prayer-timetable-2027.pdf"],
  ["scanned", "Scanned monthly timetable", "prayer-timetable-january-2027-scan.pdf"],
];

/**
 * A month as an HTML table. `heading` states the month; pass "" for a timetable that does not say which month it is.
 * The weekday column is left blank on purpose, so that an undated table really is undated.
 */
function htmlTable(month, { heading = "", length = daysIn(2027, month), year = 2027, shift = 0 } = {}) {
  const head =
    "<tr><th>Date</th><th>Day</th><th colspan=2>Fajr</th><th>Sunrise</th><th colspan=2>Zuhr</th><th colspan=2>Asr</th><th>Maghrib</th><th colspan=2>Isha</th></tr>" +
    "<tr><th></th><th></th><th>Start</th><th>Jamat</th><th></th><th>Start</th><th>Jamat</th><th>Start</th><th>Jamat</th><th></th><th>Start</th><th>Jamat</th></tr>";
  const rows = Array.from({ length }, (_, i) => {
    const t = timesFor(month, i + 1, shift);
    return `<tr><td>${i + 1}</td><td></td>${t.map((v) => `<td>${v}</td>`).join("")}</tr>`;
  });
  void year;
  return `${heading ? `<h2>${heading}</h2>` : ""}\n<table border="1">\n${head}\n${rows.join("\n")}\n</table>`;
}

const HTML_SCENARIOS = [
  ["html-dated", "Web timetable with its month", { heading: "Prayer Timetable January 2027" }, 1],
  ["html-undated", "Web timetable without a month", {}, 1],
  // December 2026 values are synthetic like the rest; the page is deliberately out of date.
  ["html-stale", "Web timetable for a past month", { heading: "Prayer Timetable December 2026", length: 31 }, 12],
  // Replace index.html with variants/html-updating-revised.html to publish a changed version at the same address.
  ["html-updating", "Web timetable that gets revised", { heading: "Prayer Timetable January 2027" }, 1],
];

async function main() {
  const year = (opts) => Array.from({ length: 12 }, (_, i) => monthItems(2027, i + 1, opts));
  const changed = monthItems(2027, 3, { layout: "unnamed" }).map(([x, y, s]) => (y <= 2740 && x > 160 ? [2000 - x + 40, y, s] : [x, y, s]));
  const pdfs = {
    monthly: textPdf([monthItems(2027, 1)]),
    "template-month-1": textPdf([monthItems(2027, 1, { layout: "unnamed" })]),
    "template-month-2": textPdf([monthItems(2027, 2, { layout: "unnamed" })]),
    "changed-layout": textPdf([changed]),
    annual: textPdf(year()),
    scanned: await scannedPdf(monthItems(2027, 1)),
  };
  for (const [dir, title, file] of SCENARIOS) {
    write(`${dir}/${file}`, pdfs[dir]);
    write(`${dir}/index.html`, page(`${MOSQUE}: ${title}`, `<p><a href="${file}">Prayer timetable (PDF)</a></p>`));
  }
  for (const [dir, title, options, month] of HTML_SCENARIOS) {
    write(`${dir}/index.html`, page(`${MOSQUE}: ${title}`, htmlTable(month, options)));
  }
  write(
    "variants/html-updating-revised.html",
    page(
      `${MOSQUE}: Web timetable that gets revised`,
      htmlTable(1, { heading: "Prayer Timetable January 2027", shift: 5 }).replace("</h2>", "</h2>\n<p>Revised edition</p>"),
    ),
  );
  // Swap this over monthly/prayer-timetable-january-2027.pdf to publish a revision at the same URL.
  write("variants/monthly-january-2027-revised.pdf", textPdf([monthItems(2027, 1, { shift: 5, note: "Revised edition" })]));
  write(
    "index.html",
    page(
      `${MOSQUE}: test scenarios`,
      `<ul>\n${[...SCENARIOS, ...HTML_SCENARIOS].map(([dir, title]) => `<li><a href="${dir}/">${title}</a></li>`).join("\n")}\n</ul>`,
    ),
  );
  write(".nojekyll", "");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
