#!/usr/bin/env node
/**
 * Checks the dashboard's snapshot helpers and data transforms against a
 * synthetic partial snapshot, and optionally against real snapshot files.
 *
 * Usage:
 *   node scripts/check-dashboard-data.cjs [snapshot.json ...]
 *
 * Real snapshots can be downloaded without credentials, e.g.
 *   https://firebasestorage.googleapis.com/v0/b/aurora-dashboard/o/dashboard-data%2Fsummarised-export-1764459156892.json?alt=media
 *
 * The TypeScript sources are compiled with the project's TypeScript into
 * node_modules/.cache, so no extra dependencies are needed.
 */
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "node_modules", ".cache", "dashboard-check");
const tsconfigPath = path.join(outDir, "tsconfig.json");

fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(
  tsconfigPath,
  JSON.stringify({
    compilerOptions: {
      outDir,
      rootDir: path.join(root, "src"),
      module: "commonjs",
      moduleResolution: "node",
      target: "es2020",
      jsx: "react-jsx",
      esModuleInterop: true,
      skipLibCheck: true,
      noEmitOnError: false,
      baseUrl: root,
      paths: { "@/*": ["src/*"] },
    },
    files: ["transformData.ts", "snapshots.ts", "countryRows.ts"].map((f) =>
      path.join(root, "src", "lib", f),
    ),
  }),
);
execFileSync(
  process.execPath,
  [
    path.join(root, "node_modules", "typescript", "bin", "tsc"),
    "-p",
    tsconfigPath,
  ],
  { stdio: "inherit" },
);

// Resolve the "@/..." alias to the compiled files
const resolveFilename = Module._resolveFilename;
Module._resolveFilename = function (request, ...rest) {
  const mapped = request.startsWith("@/")
    ? path.join(outDir, request.slice(2))
    : request;
  return resolveFilename.call(this, mapped, ...rest);
};

const td = require("@/lib/transformData");
const sn = require("@/lib/snapshots");
const cr = require("@/lib/countryRows");
const { getYearsInSummary } = require("@/lib/utilities");

const categories = ["electricity", "heating", "transportation"];
let checks = 0;
const check = (name, fn) => {
  fn();
  checks++;
  console.log(`ok - ${name}`);
};

// --- Payload validation ---------------------------------------------------

check("rejects error responses and non-snapshots", () => {
  assert.equal(sn.parseSnapshotPayload({ error: { code: 404 } }, 1), undefined);
  assert.equal(sn.parseSnapshotPayload("not json", 1), undefined);
  assert.equal(sn.parseSnapshotPayload(null, 1), undefined);
  assert.equal(sn.parseSnapshotPayload({ date: 1 }, 1), undefined);
});

check("falls back to the file name time without a valid date", () => {
  assert.equal(sn.parseSnapshotPayload({ countries: [] }, 42).date, 42);
  assert.equal(
    sn.parseSnapshotPayload({ date: "x", countries: [] }, 42).date,
    42,
  );
  assert.equal(sn.parseSnapshotPayload({ date: 7, countries: [] }, 42).date, 7);
});

// --- Partial snapshot -----------------------------------------------------

const partial = sn.parseSnapshotPayload(
  {
    countries: [
      { countryID: "noCities" },
      { countryID: "emptyCity", cities: [{ cityID: "a" }] },
      {
        countryID: "partial",
        cities: [
          {
            cityID: "b",
            users: { userCount: 3 },
            categories: [
              { category: "transportation", consumptionsCount: 5 },
              {
                category: "electricity",
                carbonEmissions: -10.4,
                temporal: [
                  { year: "2025" },
                  {
                    year: "2026",
                    data: [{ month: 1, carbonEmissions: 6 }, { month: 2 }],
                  },
                ],
              },
            ],
          },
        ],
      },
      null,
    ],
  },
  Date.UTC(2026, 5, 1),
);

check("partial snapshot: transforms do not throw", () => {
  const metaData = td.getMetaData(partial);
  assert.equal(metaData.length, 3);
  const partialCountry = metaData.find((c) => c.countryID === "partial");
  assert.equal(partialCountry.userCount, 3);
  assert.equal(partialCountry.consumptions.transportation.count, 5);

  const totals = td.getCountryTotals(metaData);
  assert.equal(
    td.sumCountryTotals(totals, undefined, (c) => c.userCount),
    3,
  );
  td.getMetaDataSummary(metaData);
  cr.getCountryRows(metaData, true);
  assert.deepEqual(getYearsInSummary(partial), ["2026", "2025"]);
  td.getLabelCounts(partial, ["partial"], "carbon", categories, "2026");

  const timeline = td.getTimelineData(partial, {
    mode: "carbon",
    categories,
    from: new Date(2020, 0, 1),
    to: new Date(2030, 0, 1),
    series: [{ label: "total", countryIDs: ["partial", "noCities"] }],
    locale: "en-GB",
  });
  // No active users in the partial months, so no points
  assert.equal(timeline.filter((e) => e.total !== undefined).length, 0);
});

check("getYearsInSummary tolerates missing arrays", () => {
  assert.deepEqual(getYearsInSummary(undefined), []);
  assert.deepEqual(getYearsInSummary({ countries: [{ cities: [{}] }] }), []);
});

// --- Comparison sums ------------------------------------------------------

check("all countries: each snapshot is summed on its own", () => {
  const current = [{ countryID: "a", userCount: 5, consumptionsCount: {} }];
  const previous = [
    { countryID: "a", userCount: 3, consumptionsCount: {} },
    { countryID: "gone", userCount: 2, consumptionsCount: {} },
  ];
  assert.equal(
    td.sumCountryTotals(current, undefined, (c) => c.userCount),
    5,
  );
  assert.equal(
    td.sumCountryTotals(previous, undefined, (c) => c.userCount),
    5,
  );
  assert.equal(
    td.sumCountryTotals(previous, ["a"], (c) => c.userCount),
    3,
  );
});

// --- Day logic ------------------------------------------------------------

const day = (d, h = 23, m = 31) => Date.UTC(...d, h, m); // 00:31 Berlin next day
const files = (dates) =>
  sn.parseSnapshotFiles(dates.map((d) => `summarised-export-${d}.json`));

check("snapshot days are Berlin calendar days", () => {
  assert.equal(sn.snapshotDay(1735687919695), "2025-01-01");
  assert.equal(sn.snapshotDay(sn.PROJECT_END_DATE), "2025-11-30");
});

check("28 days earlier uses Berlin calendar days", () => {
  // Daily snapshots 1 to 30 November 2026, exported 00:31 Berlin (23:31 UTC
  // the day before)
  const daily = files(
    Array.from({ length: 30 }, (_, i) => day([2026, 9, 31 + i])),
  );
  const selected = daily[daily.length - 1];
  assert.equal(sn.snapshotDay(daily[0].date), "2026-11-01");
  assert.equal(sn.snapshotDay(selected.date), "2026-11-30");
  const result = sn.resolveComparison(daily, selected, { mode: "28d" });
  assert.equal(result.status, "ok");
  assert.equal(result.requestedDay, "2026-11-02");
  assert.equal(sn.snapshotDay(result.snapshot.date), "2026-11-02");
});

check("ties go to the earlier snapshot", () => {
  const weekly = files([day([2026, 0, 1]), day([2026, 0, 7])]); // 2 and 8 Jan
  const nearest = sn.findNearestSnapshot(weekly, "2026-01-05");
  assert.equal(sn.snapshotDay(nearest.date), "2026-01-02");
});

check("nearest day differs from requested day", () => {
  const weekly = files([
    day([2026, 0, 1]),
    day([2026, 0, 7]),
    day([2026, 0, 14]),
  ]);
  const result = sn.resolveComparison(weekly, weekly[2], {
    mode: "date",
    day: "2026-01-06",
  });
  assert.equal(result.requestedDay, "2026-01-06");
  assert.equal(sn.snapshotDay(result.snapshot.date), "2026-01-08");
});

check("project end prefers the exact file", () => {
  const list = sn.parseSnapshotFiles([
    "summarised-export-1764400000000.json",
    sn.PROJECT_END_FILE,
    "summarised-export-1764545559658.json",
  ]);
  const result = sn.resolveComparison(list, list[2], { mode: "project-end" });
  assert.equal(result.snapshot.file, sn.PROJECT_END_FILE);
});

check("no earlier snapshot and same snapshot", () => {
  const list = files([day([2026, 0, 1]), day([2026, 0, 2])]);
  assert.equal(
    sn.resolveComparison(list, list[0], { mode: "28d" }).status,
    "noEarlierSnapshot",
  );
  assert.equal(
    sn.resolveComparison(list, list[1], { mode: "date", day: "2026-01-03" })
      .status,
    "sameSnapshot",
  );
});

check("compare parameter parsing", () => {
  assert.deepEqual(sn.parseCompareParam(undefined), { mode: "28d" });
  assert.deepEqual(sn.parseCompareParam("2025-02-30"), { mode: "28d" });
  assert.deepEqual(sn.parseCompareParam("project-end"), {
    mode: "project-end",
  });
  assert.deepEqual(sn.parseCompareParam("2025-02-28"), {
    mode: "date",
    day: "2025-02-28",
  });
});

// --- Country filter in the URL -------------------------------------------

check("countries parameter", () => {
  assert.deepEqual(cr.parseCountriesParam(null), []);
  assert.deepEqual(cr.parseCountriesParam(""), []);
  assert.deepEqual(cr.parseCountriesParam("a1,b2,a1,,bad id,<x>"), [
    "a1",
    "b2",
  ]);
  assert.equal(cr.setCountriesParam("file=x&countries=a", []), "file=x");
  assert.equal(
    cr.setCountriesParam("compare=project-end", ["a1", "b2"]),
    "compare=project-end&countries=a1,b2",
  );
});

// --- Energy labels --------------------------------------------------------

check("energy labels: whole labels, one per user and category", () => {
  const labels = (counts) =>
    Object.entries(counts).map(([label, n]) => ({
      label,
      carbonEmissions: n,
      energyExpended: n,
    }));
  const summary = {
    date: 0,
    countries: [
      {
        countryID: "x",
        cities: [
          {
            categories: [
              {
                category: "transportation",
                temporal: [{ year: "2026", categoryLabels: labels({ A: 2 }) }],
              },
              {
                category: "electricity",
                temporal: [
                  { year: "2026", categoryLabels: labels({ A: 1, B: 1 }) },
                ],
              },
              {
                category: "heating",
                temporal: [
                  { year: "2026", categoryLabels: labels({ unknown: 2 }) },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
  // All categories: labels are added up (2 users, 4 known labels)
  const all = td.getLabelCounts(summary, ["x"], "carbon", categories, "2026");
  assert.equal(all.A, 3);
  assert.equal(all.B, 1);
  // One category: number of users, unchanged
  const one = td.getLabelCounts(
    summary,
    ["x"],
    "carbon",
    ["electricity"],
    "2026",
  );
  assert.equal(one.A, 1);
  assert.equal(one.B, 1);
});

// --- Real snapshots (optional) --------------------------------------------

// Report totals published before the redesign, to catch rounding changes
const knownTotals = { 1796427220004: 910878 };

for (const file of process.argv.slice(2)) {
  const match = path.basename(file).match(/(\d{13})/);
  const fallbackDate = match ? Number(match[1]) : 0;
  const data = sn.parseSnapshotPayload(
    JSON.parse(fs.readFileSync(file, "utf8")),
    fallbackDate,
  );
  check(`real snapshot ${path.basename(file)}`, () => {
    assert.ok(data, "valid snapshot");
    const metaData = td.getMetaData(data);
    const summary = td.getMetaDataSummary(metaData);
    console.log(
      `  ${sn.snapshotDay(data.date)}: ${summary.userCount} users, ` +
        `${summary.consumptions.total.count} consumptions, ` +
        `${summary.consumptions.total.carbonEmissions} kg CO2`,
    );
    const expected = knownTotals[fallbackDate];
    if (expected !== undefined) {
      assert.equal(summary.consumptions.total.carbonEmissions, expected);
    }
  });
}

console.log(`${checks} checks passed`);
