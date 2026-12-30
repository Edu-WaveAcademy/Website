const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const http = require("node:http");
const { execFileSync } = require("node:child_process");
const { check } = require("../ops/smoke");

(async () => {
  const apiSource = fs.readFileSync("src/infrastructure/browser.cjs", "utf8");
  let calls = 0,
    cleared = 0,
    timer;
  const context = {
    module: { exports: {} },
    CONFIG: { apiUrl: "https://example.invalid" },
    AbortController,
    setTimeout(fn, ms) {
      assert.equal(ms, 45000);
      timer = fn;
      return 1;
    },
    clearTimeout() {
      cleared++;
    },
    fetch: async () => {
      calls++;
      return {
        ok: true,
        json: async () => ({ ok: true, data: { saved: true } }),
      };
    },
  };
  vm.createContext(context);
  vm.runInContext(apiSource, context);
  context.api = context.module.exports({
    ...context,
    fetch: (...args) => context.fetch(...args),
  }).api;
  assert.equal((await context.api("write")).saved, true);
  context.fetch = async (_url, options) => {
    calls++;
    return new Promise((_resolve, reject) => {
      options.signal.addEventListener("abort", () =>
        reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
      );
      timer();
    });
  };
  await assert.rejects(context.api("write"), /may still have completed/);
  assert.equal(calls, 2, "A timed-out mutation must not be retried");
  assert.equal(cleared, 2, "Timers must be cleaned on success and timeout");
  context.fetch = async () => ({ ok: false });
  await assert.rejects(context.api("write"), /temporarily unavailable/);

  // Actual backend dispatcher: never log user input, including error text.
  const records = [];
  const backend = {
    console: { info: (entry) => records.push(JSON.parse(entry)) },
    json_: (ok, message, data) => ({ ok, message, data }),
    clean_: (v) => String(v || "").trim(),
    getConfig_: () => "configured",
  };
  vm.createContext(backend);
  const gs = fs.readFileSync("apps-script/src/http/routes.gs", "utf8");
  const dispatcher = gs.slice(
    gs.indexOf("function doPost("),
    gs.indexOf("function json_("),
  );
  vm.runInContext(dispatcher, backend);
  assert.equal(
    backend.doPost({ postData: { contents: '{"action":"health"}' } }).ok,
    true,
  );
  assert.equal(
    backend.doPost({
      postData: {
        contents: '{"action":"private@example.com","sessionId":"SECRET"}',
      },
    }).ok,
    false,
  );
  assert.deepEqual(
    records.map((row) => row.ok),
    [true, false],
  );
  assert.ok(records.every((row) => Number.isFinite(row.duration_ms)));
  assert.doesNotMatch(JSON.stringify(records), /private|SECRET/);
  backend.console.info = () => {
    throw new Error("logging offline");
  };
  assert.equal(
    backend.doPost({ postData: { contents: '{"action":"health"}' } }).ok,
    true,
  );

  execFileSync(process.execPath, ["ops/build.js"], {
    stdio: "pipe",
  });
  const manifest = JSON.parse(fs.readFileSync("dist/release.json", "utf8"));
  assert.equal(
    manifest.files[".nojekyll"],
    require("node:crypto").createHash("sha256").update("").digest("hex"),
  );
  const script = Object.keys(manifest.files).find((file) => /^script\.[a-f0-9]{12}\.js$/.test(file));
  const stylesheet = Object.keys(manifest.files).find((file) => /^style\.[a-f0-9]{12}\.css$/.test(file));
  assert.ok(script && stylesheet);
  assert.equal(Object.keys(manifest.files).filter(file => /\.pdf$/i.test(file)).length, 18);
  assert.ok(Object.keys(manifest.files).filter(file => /\.pdf$/i.test(file)).every(file => file.startsWith('samples/')));
  const { publicSubjects } = require("../src/features/worksheets/catalog.cjs");
  const packagedHome = fs.readFileSync("dist/index.html", "utf8");
  assert.ok(manifest.files["favicon.svg"]);
  const contactScript = Object.keys(manifest.files).find((file) => /^contact\.[a-f0-9]{12}\.js$/.test(file));
  assert.ok(contactScript);
  for (const file of Object.keys(manifest.files).filter((file) => file.endsWith(".html"))) {
    const page = fs.readFileSync(`dist/${file}`, "utf8");
    assert.match(page, /rel="icon" href="\/favicon\.svg" type="image\/svg\+xml"/, file);
    assert.match(page, /<img class="practice-brand-mark" src="\/favicon\.svg"/, file);
    assert.ok(page.includes(`src="${file === 'index.html' ? '' : '/'}${contactScript}" defer`), file);
    assert.match(page, /href="mailto:studywitheduwaveacademy@gmail\.com" data-contact-academy/, file);
    assert.match(page, /Contact the academy<\/a>\s*<a href="https:\/\/www\.instagram\.com\/eduwave_academy\/"/, file);
  }
  for (const { grade, key, papers } of publicSubjects()) {
    const gradeRoute = `sample-papers/class-${grade}/`;
    const subjectRoute = `${gradeRoute}${key}/`;
    assert.ok(manifest.files[gradeRoute + "index.html"]);
    assert.ok(manifest.files[subjectRoute + "index.html"]);
    assert.ok(packagedHome.includes(`href="/${gradeRoute}"`));
    const hub = fs.readFileSync(`dist/${gradeRoute}index.html`, "utf8");
    assert.ok(hub.includes(`href="/${subjectRoute}"`));
    const leaf = fs.readFileSync(`dist/${subjectRoute}index.html`, "utf8");
    const links = Array.from(leaf.matchAll(/href="\/(samples\/[^"]+\.pdf)"/g), match => match[1]);
    assert.deepEqual(links, papers.map(({ file }) => file));
    assert.match(leaf, /<title>[^<]+Sample Papers with Solutions \| Eduwave Academy<\/title>/);
    assert.equal([...leaf.matchAll(/Solution section from PDF page \d+/g)].length, papers.length);
    assert.match(leaf, /worth 80 marks\. Allow 3 hours\./);
    if (grade === "10" && key === "science") {
      assert.match(leaf, /download>Download Paper 1 \(PDF\)<\/a>\s+<small>Solution section from PDF page 10/);
      assert.match(leaf, /download>Download Paper 2 \(PDF\)<\/a>\s+<small>Solution section from PDF page 11/);
      assert.match(leaf, /39 questions/);
    }
    assert.doesNotMatch(leaf, /worksheet-service|script\.google\.com|<form\b/);
  }
  assert.equal(fs.existsSync('dist/worksheet-service'), false);
  for (const file of ["apps-script", "src", "tests", "README.md", "ui", "images"])
    assert.equal(fs.existsSync("dist/" + file), false);
  const bundledScript = fs.readFileSync(path.join("dist", script), "utf8");
  assert.equal(bundledScript, fs.readFileSync("script.js", "utf8"));
  assert.doesNotMatch(bundledScript, /script\.google\.com\/macros|parentDashboard|adminDashboard/);

  // Uptime must detect an HTTP-200 application failure and wrong deployed revision.
  let healthy = true,
    corruptAsset = false,
    missingAsset = false;
  const publicFiles = new Map(
    [...Object.keys(manifest.files), "release.json"].map((file) => [
      "/" + file,
      file,
    ]),
  );
  publicFiles.set("/", "index.html");
  const server = http.createServer((request, response) => {
    if (request.url === "/api") {
      response.setHeader("content-type", "application/json");
      response.end(
        JSON.stringify({
          ok: healthy,
          data: { configured: true, auth: "email_otp" },
        }),
      );
      return;
    }
    const fileName = publicFiles.get(
      new URL(request.url, "http://127.0.0.1").pathname,
    );
    if (!fileName) {
      response.statusCode = 404;
      response.end();
      return;
    }
    if (fileName === ".nojekyll") {
      response.statusCode = 403;
      response.end();
      return;
    }
    if (fileName === stylesheet && missingAsset) {
      response.statusCode = 404;
      response.end();
      return;
    }
    if (fileName === stylesheet && corruptAsset) {
      response.end("stale cached CSS");
      return;
    }
    const file = path.join("dist", fileName);
    response.end(fs.readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const url = `http://127.0.0.1:${server.address().port}/`;
  try {
    await check(url, url + "api");
    healthy = false;
    await assert.rejects(
      check(url, url + "api"),
      /Backend application failure/,
    );
    await assert.rejects(
      check(url, undefined, "wrong-revision"),
      /Wrong deployed revision/,
    );
    corruptAsset = true;
    await assert.rejects(check(url), /Asset checksum mismatch: style\.[a-f0-9]{12}\.css/);
    corruptAsset = false;
    missingAsset = true;
    await assert.rejects(check(url), /style\.[a-f0-9]{12}\.css: HTTP 404/);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
  console.log(
    "Production checks passed: timeout without retry, private telemetry, allowlisted learning build, semantic health and release mismatch.",
  );
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
