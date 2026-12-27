const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
async function check(siteUrl, apiUrl, expectedRevision) {
  const base = new URL(siteUrl);
  if (!base.pathname.endsWith("/")) base.pathname += "/";
  async function get(file) {
    const response = await fetch(new URL(file, base), {
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    assert.equal(response.status, 200, `${file}: HTTP ${response.status}`);
    return response;
  }
  const html = await (await get("")).text();
  assert.match(html, /<title>.*Eduwave/i);
  assert.match(html, /href="#abacus">Abacus<\/a>/);
  assert.match(html, /href="#learning">Learning<\/a>/);
  const stylesheet = html.match(/href="(style\.[a-f0-9]{12}\.css)"/)?.[1];
  const script = html.match(/src="(script\.[a-f0-9]{12}\.js)"/)?.[1];
  assert.ok(stylesheet && script, "Page must reference versioned CSS and JavaScript");
  assert.match(await (await get(script)).text(), /createLearningSite/);
  assert.equal((await (await get("healthz")).text()).trim(), "ok");
  const release = await (await get("release.json")).json();
  if (expectedRevision)
    assert.equal(release.revision, expectedRevision, "Wrong deployed revision");
  for (const file of ["index.html", stylesheet, script, "healthz"]) {
    assert.ok(release.files?.[file], `Release manifest missing ${file}`);
  }
  assert.equal(createHash("sha256").update(html).digest("hex"), release.files["index.html"], "Homepage does not match index.html");
  for (const file of [stylesheet, script]) {
    assert.equal(file.split(".")[1], release.files[file].slice(0, 12), `Wrong version for ${file}`);
  }
  for (const [file, hash] of Object.entries(release.files)) {
    if (file === ".nojekyll") {
      // GitHub Pages control marker: nginx deliberately forbids dotfile requests.
      assert.equal(hash, createHash("sha256").update("").digest("hex"));
      continue;
    }
    const url = new URL(file, base);
    assert.ok(
      url.origin === base.origin &&
        url.pathname.startsWith(base.pathname) &&
        !file.includes("..") &&
        !file.startsWith("/") &&
        !url.search &&
        !url.hash,
      `Invalid release asset path: ${file}`,
    );
    const actual = createHash("sha256")
      .update(Buffer.from(await (await get(file)).arrayBuffer()))
      .digest("hex");
    assert.equal(actual, hash, `Asset checksum mismatch: ${file}`);
  }
  if (apiUrl) {
    // GET performs no login, mail delivery, payment or data mutation.
    const response = await fetch(apiUrl, {
      signal: AbortSignal.timeout(20000),
      redirect: "follow",
    });
    assert.equal(response.status, 200, "Backend HTTP failure");
    const body = await response.json();
    assert.equal(body.ok, true, "Backend application failure");
    assert.equal(body.data?.configured, true, "Backend is not configured");
    assert.equal(body.data?.auth, "email_otp", "Unexpected backend contract");
  }
  console.log(
    "Smoke passed: frontend files, release checksums, health and optional backend contract.",
  );
}
module.exports = { check };
if (require.main === module) {
  if (!process.env.SITE_URL)
    throw new Error("Set SITE_URL (include any repository path).");
  check(
    process.env.SITE_URL,
    process.env.API_URL,
    process.env.EXPECTED_REVISION,
  ).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
