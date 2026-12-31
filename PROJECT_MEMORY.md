# Project engineering memory

## Source of truth

Product architecture and deployment: `README.md`, `plan.md`, `SETUP_STEPS.md`, `apps-script/README.md`. Architecture analysis and this task's change audit: `ARCHITECTURE_REVIEW.md`. This file records engineering evidence without rewriting the product README.

## Evidence log

### 2026-09-08 — production deployment preparation

- Branch/revision: `codex/unified-portal-revamp`, base `f7df4a3646b290eb9e150bc41cc55b9f00b76f1b`; concurrent uncommitted UI and module-refactor work preserved.
- Added release build, container and Kubernetes templates, GitHub Actions CI/controlled Pages promotion, semantic probes/alerts and `docs/PRODUCTION.md`. Added bounded API waits without write retries and privacy-minimized backend request telemetry in authoritative modules.
- `npm test` passed: generated-source parity, structure/auth, 19 backend/frontend architecture checks and production failure-path checks. Both browser suites passed using `UI_BROWSER_CHANNEL=msedge` against localhost:4173 with backend interception. Twelve YAML files parsed with PyYAML.
- Sandbox Node child-process creation initially returned EPERM; approved execution passed. Registry lookup similarly needed approved network execution. Docker/kubectl absent; container runtime, Trivy, Kubernetes schema/runtime and live Google-service behavior remain unverified.
- User confirmed no existing infrastructure. No cloud, monitor receiver or backup destination was configured. Runtime acceptance, mail capacity, concurrency/idempotency, backups/restores, abuse controls and cluster prerequisites remain launch gates. Full audit: `change_audits/2026-09-08-production-readiness.md`.
- No commit/push/deployment performed; shared uncommitted changes cannot be attributed wholesale to this task. Next focused step: reviewed CI run and isolated staging operational acceptance from the production checklist.

### 2026-09-08 22:17 +05:30 — architecture and behavior-preserving backend refactor

- Branch/revision: `codex/unified-portal-revamp` at `f7df4a3646b290eb9e150bc41cc55b9f00b76f1b`, local uncommitted changes.
- Starting state: `index.html`, `script.js` and untracked `ui/` already contained separate work. UI tests and deployment tooling subsequently appeared during this task; they were not authored here. No commit, push or deployment was requested or performed.
- Baseline action: `node --test tests/*.test.js`. Expected: existing auth and structure tests pass. Sandbox attempt failed with `spawn EPERM`; authorized execution outside the sandbox passed both existing suites. Do not misclassify the first failure as an application defect.
- Changed: `apps-script/Code.gs` now loads nine dashboard tables once per assembly, builds ordered indexes, shares them between projections, and indexes family directory joins. Sheet mutations map actual headers and update only supplied cells; required-column validation fails before mutation. All action names and public payload contracts remain unchanged.
- Added: `tests/dashboard-refactor.test.js`, frozen pre-refactor dashboard functions under `tests/fixtures/legacy-dashboard.js`, and `ARCHITECTURE_REVIEW.md` as the architecture/refactoring/change audit.
- Acceptance: compare exact old/new dashboard JSON on fixtures with 0, 1, 3, 20 and 100 students; check duplicates, sorting, first-match semantics, visibility behavior, link/enrolment filtering, fresh revocations, unchanged snapshot order, reordered/custom headers, untouched formulas and schema validation.
- Observed: 100-student synthetic fixture reduced dashboard source-table `rows_` calls from 1,492 to 9. This excludes authentication/config reads and is not a live latency or throughput benchmark. Reads still scale with total sheet data size; no cross-request cache or transaction isolation was introduced.
- Expanded wildcard run: ten checks passed; concurrently added browser test initially failed to resolve `playwright`. Retried with `NODE_PATH=C:\Users\diwij\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules` and `UI_BROWSER_CHANNEL=msedge`, against the existing localhost:4173 server. Runtime issue resolved; browser test failed at the 320px site overflow assertion (document width 504px). Browser test blocks live Apps Script requests. Its screenshot outputs may be refreshed by the test. No frontend source edits were made here.
- Final scoped verification: `node --test tests/auth-flow.test.js tests/site-structure.test.js tests/dashboard-refactor.test.js` passed 10/10. `node --check script.js`, `node --check ui/components.js`, and `git diff --check` passed. Backend source parses and executes in the regression VM.
- Status: source changed and local backend regression acceptance passed. Full browser acceptance failed; live Apps Script behavior, external-service failures, mail delivery, deployment and concurrency remain unverified.
- Residual risks: unlocked session creation/check-then-write mutations, non-atomic Drive/Sheets operations, full-history admin payloads, differing assignment release-date predicates, and frontend async response races. Refer to the review for staged strategies; do not claim these were fixed.
- Next focused checks: validate actual Sheets writes with canonical/reordered headers in a private staging workbook; exercise parent dashboard and file workflows there. Coordinate the 320px layout failure and regression-test integration with the separate UI/deployment work. The newly observed `npm test` did not yet include the dashboard regression file, so use the explicit command above until integrated.

### 2026-09-08 — concurrent source extraction revalidation

- A later read found `Code.gs` had become generated from `apps-script/modules.json` and `apps-script/src/` through separate work. The dashboard loader/indexes and header-aware writes were preserved in `src/application/dashboard.gs`, `src/projections/dashboard.gs`, and `src/adapters/sheets.gs`. Future changes must use source modules, not patch the generated bundle alone.
- Because the backend had changed, reran `node --test tests/auth-flow.test.js tests/site-structure.test.js tests/dashboard-refactor.test.js` against the newly generated version. Observed 10/10 passed; the fixture still reported 1,492 -> 9 table reads. The broader concurrent extraction and deployment additions are not independently certified by this task's scoped regression checks.

### 2026-09-08 22:25 +05:30 — evidence-only commit and push preparation

- User explicitly invoked `git-evidence-push`. Active branch: `codex/unified-portal-revamp`; observed base: `f7df4a3646b290eb9e150bc41cc55b9f00b76f1b`; configured upstream: `origin/codex/unified-portal-revamp` at `https://github.com/Edu-WaveAcademy/Website.git`.
- Re-ran `node --test tests/auth-flow.test.js tests/site-structure.test.js tests/dashboard-refactor.test.js`: 10/10 passed, including the 1,492 -> 9 dashboard table-read comparison. This is local execution with mocked Google services, not live production validation. The earlier 320px browser failure was not retested in this push task.
- Observed working-file SHA-256: `apps-script/Code.gs` = `530CA0B5A96B1181659658D1064A2602FBF37B7874DDE18E09B0A488639477D8`; `tests/dashboard-refactor.test.js` = `069948415258499AA6C8CA1AE91E4D34DFDCD8BE9A65A513BB66D32BC9ABD158`.
- Commit scope: only `ARCHITECTURE_REVIEW.md` and `PROJECT_MEMORY.md`. Implementation/source extraction, frontend changes, tests, deployment tooling and generated outputs are mixed with separate ongoing work and are excluded. Therefore this evidence-only commit does not itself contain or reproduce the refactored implementation described above.
- Separate UI files became staged during preparation. Use an explicit path-limited commit so that their staging is preserved and they are not included accidentally.
- Updated observation: the current local `package.json` now includes the dashboard regression test in `npm test`; the earlier integration gap has been addressed by separate work. No full `npm test`, deployment or live acceptance claim is made here.
- Next test: private staging-workbook validation of headers, dashboard and file workflows; coordinate separate implementation commits before treating this evidence as a release. Push outcome must be verified from Git's response rather than inferred from a local commit.

### 2026-09-08 — frontend/backend module extraction complete

- Branch: codex/unified-portal-revamp; started at f7df4a3, final verification observed cf0bd02 after parallel task commits. This task made no commit, push, or deployment.
- Editable code now lives in src/ and apps-script/src/. node tools/build.cjs produces script.js and apps-script/Code.gs; --check detects stale artifacts. ARCHITECTURE.md explains ownership and remaining coupling.
- Verified all 70 extracted frontend function ASTs unchanged against the local pre-extraction snapshot. Mocked browser runs produced exact equal DOM for the parent dashboard and all six academy tabs; both session roles and independent logout passed. Existing UI browser suite passed in approved headless Chrome at four viewport widths.
- Final npm test passed: freshness, structure, auth, 20 architecture/dashboard tests, and integrated production checks. No live Google-service or scale validation performed. Existing dashboard indexing and concurrent deployment changes were preserved, not attributed to this extraction.
- Environment/test failures and fixes are recorded in change_audits/2026-09-08-modular-architecture.md. Next focused check: real login, file upload/submission, and revocation in a private staging workbook. Edit source modules and rebuild before any deployment.

### 2026-09-08 — production readiness evidence push

- Active branch/upstream: `codex/unified-portal-revamp` → `origin/codex/unified-portal-revamp`; production preparation was validated after architecture commit `8a47a03`.
- Exact evidence: `npm test` passed source freshness, structure/auth, 20 architecture/dashboard checks, semantic smoke, timeout-without-retry, privacy-minimized telemetry, allowlisted packaging, invalid-configuration rejection and wrong-release detection. `npm audit --audit-level=high` reported zero vulnerabilities. PyYAML parsed all 12 workflow/Compose/Kubernetes/monitoring YAML files; `git diff --check` passed.
- Browser evidence from the same working implementation: `UI_BROWSER_CHANNEL=msedge npm run test:browser` passed both mocked suites, including four responsive widths, session restoration, both dashboards and independent logout. Backend requests were intercepted; no production records or login emails were created.
- Status boundary: source and configuration changed; local Node/browser behavior passed. Docker and kubectl are absent, so container execution, Trivy scanning, Kubernetes server validation, live Apps Script workflows, alert delivery, backup restore and production capacity remain unverified. No cloud or production deployment was performed.
- Commit boundary: production runbook, CI/CD, Docker/Compose, Kubernetes, monitoring, public release/smoke tooling, production tests, dependency hygiene and this evidence/audit entry. Generated screenshots remain untracked and excluded. Next acceptance is a green GitHub workflow followed by isolated Google staging and restore/alert drills.

### 2026-12-19 — selected readable typography restored

- Branch/base: `codex/unified-portal-revamp` at `e121e5bce1713f3f8e4378371f584cfee8320f55`.
- Corrected the earlier Atkinson implementation to the user's selected Lexend headings + Source Sans 3 body; introduced shared font tokens and readable scales/contrast.
- `npm test` passed. Both mocked browser suites passed on Edge at four responsive widths after normalizing showcase tab-label whitespace. First browser attempt had no localhost server; starting the local preview resolved that environment error. The formatted showcase HTML then exposed the whitespace-only assertion failure; trimming labels resolved it.
- Inspected desktop/mobile/home and mobile login screenshots; font faces loaded, computed body is 18px Source Sans 3, headings Lexend, no horizontal overflow. Detailed scope: `change_audits/2026-12-19-readable-typography.md`.
- Publishing diagnosis: Pages settings actually served `main` from root, so earlier `gh-pages` pushes did not change production. Saved repository `API_URL` and changed Pages source to GitHub Actions in the signed-in browser. Deployment itself remains pending the hardened workflow.

### 2026-12-19 — release pipeline local acceptance

- Branch `codex/unified-portal-revamp`, following typography commit `8caa1b8`; scoped pipeline changes detailed in `change_audits/2026-12-19-release-pipeline.md`.
- Added explicit release jobs, one-build artifact promotion, failure evidence retention, production preflight, strict container security, and public asset checksum verification. Updated the old vulnerable base to the official Nginx 1.30.9 slim digest without relaxing the scan.
- Passed `npm test`, audit (zero findings), both Edge browser suites, packaged portal browser, full artifact smoke, actionlint 1.7.12 and YAML parsing. Negative smoke tests detect missing/stale CSS and wrong revisions. Read-only GET against the configured production API passed its configured/email_otp envelope.
- Hosted Docker/Trivy execution remains the next gate because local Docker/kubectl are absent. Source changes and local passes are not yet a live deployment. Branch/environment enforcement and real Google workflows remain separately unverified.
- Hosted run `50496276286`: source/browser/artifact checks passed; container stopped before Trivy because `/.nojekyll` returned 403, as intended by Nginx's dotfile deny rule. Smoke now verifies this marker's empty-file checksum without fetching it; hosted rerun still pending. GitHub `github-pages` environment initially excluded this branch; added the exact task branch as an allowed deployment branch, without weakening other branch restrictions.
- Hosted run `50496532852` passed source/browser and container runtime but Trivy failed on three HIGH BusyBox advisories across nine package records. The retained JSON shows `busybox`, `busybox-binsh`, and `ssl_client` at `1.37.0-r31`, fixed by at least `r35`; Alpine v3.24 lists `r35`. Dockerfile now runs `apk upgrade --no-cache` so all installed packages receive compatible security fixes. Scanner remains a required release gate; hosted rebuild/scan still pending.

### 2026-12-19 — featured program badge clearance

- Branch/base `codex/unified-portal-revamp` / `38349e3`: user photo showed the diagonal MOST REQUESTED ribbon crossing the Classes 6–10 badge. Replaced the rotated, absolutely positioned pseudo-element with a real horizontal label in normal flex flow ahead of the card header.
- `npm test` and both mocked Edge browser suites passed. Browser regression asserts no badge overlap and no rotation at 320, 375, 768 and 1440px. Inspected desktop and 320/375/768px card screenshots: the two pills have a 12px gap and no page overflow.
- Detailed audit: `change_audits/2026-12-19-featured-program-label.md`. Live release not yet verified; next checks are hosted CI/Trivy and the deployed HTML/CSS at the exact source revision.

### 2026-12-27 — EDU-IL-2026-08 — request and plan

- Worktree / branch / starting revision: `D:\AI\Eduwave Website`; `codex/unified-portal-revamp`; `679800a09bac7ca8c43a123dc171fca6bc77f0ad`. The public apex release manifest serves this same revision, which is retained for rollback alongside the existing zip archive.
- User request: review yesterday's student-site and abacus work, and deploy Abacus and Learning as the main sections. Question banks and study materials will be supplied later. User explicitly authorized committing and pushing the scoped release on this branch.
- Interpretation and plan: promote Abacus and Learning in the existing student library; publish the revised Soroban and Number Flash. Adapt the existing allowlisted Pages build, browser acceptance and smoke checks to the student frontend. Preserve the exact-artifact and container gates and feed the validated release into the established Pages workflow.
- Acceptance: both main links reach their sections at desktop and mobile widths; Soroban and Number Flash work in the packaged site with no storage or backend traffic; local release tests pass on the scoped source; Pages succeeds and the live site serves the matching release revision and assets.
- Scope: preserve unrelated working changes, especially the four draft Apps Script modules, local backups and design artifacts. Do not publish question banks, study materials, or a Google backend change.

### 2026-12-27 — EDU-IL-2026-08 — local release verification

- Worktree / branch / starting and observed revision: `D:\AI\Eduwave Website`; `codex/unified-portal-revamp`; `679800a09bac7ca8c43a123dc171fca6bc77f0ad` before the release commit.
- Abacus and Learning are named navigation targets and practice sections at every supported width. The existing Soroban target, cascade and number-drill features are part of the release. The Pages build now compiles the standalone frontend, validates its packaged activities and file checksums, and retains the hosted container gate.
- `node tools/build.cjs --frontend-only --check`, `node tests/site-structure.test.js`, `node tests/learning-core.test.cjs`, and `git diff --check` passed. `npm test` passed in a snapshot containing the proposed release files plus the starting revision's Apps Script (27 Node subtests, structure/auth and release integration checks). Windows archive checkout conversion initially caused a stale bundle assertion; re-extracting the Git baseline as LF resolved it without changing backend files.
- Local Edge `npm run test:browser` passed after letting viewport changes settle before measuring layout. `UI_TEST_URL=http://127.0.0.1:4179 node tests/learning-browser.test.cjs` and `SITE_URL=http://127.0.0.1:4179 EXPECTED_REVISION=local npm run smoke` passed against `dist`. Browser checks verified cascading beads, target 37, Number Flash, anonymous state, and responsive layout. Browser audio on physical phones, hosted gates, and production remained for follow-up.

### 2026-12-27 — EDU-IL-2026-08 — returning-browser fix

- Worktree / branch / starting revision: D:\AI\Eduwave Website; codex/unified-portal-revamp; 0fc62e98f35d126142eae0d0b17d7f9e71fe6cd6.
- Production readiness run 52101330464 passed all three jobs. An already-open browser then showed the new navigation but loaded the legacy script at the shared asset URL. Its line 650 error reached the old admin tabs handler and prevented the abacus from opening. User reported the new abacus opens in their browser.
- Package CSS and JavaScript under content-versioned filenames and rewrite the released homepage references. Smoke now validates these references, their hashes, the homepage from the root URL, and the release revision. Local npm test and git diff --check passed on the scoped release. Next check is the hosted release gate and both activities in the returning browser.

### 2026-12-28 - EDU-WEB-2026-02 - release authorization

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start 4d29c5c8b482ee21146d3e04e0efd1eec54680b7.
- User authorized committing, pushing and deploying the reviewed redesign, then testing public PDFs, Soroban and Number Flash at the production domain.
- Scope includes class and subject routes linked from the reviewed package. Preserve the existing worksheet gate, legacy Apps Script WIP, unrelated skill installation files and separate workflow edits. Run the established Pages gates and verify the exact public revision and browser flows.


### 2026-12-28 - EDU-SEO-2026-01 - release checkpoint

- D:\AI\Eduwave Website | codex/unified-portal-revamp | initial 4d29c5c8b482ee21146d3e04e0efd1eec54680b7 | release base 37a40ea832a9b3b9341b504f9d7db20fb50a76b3.
- User authorized commit, push, Pages deployment, a live SEO audit and Search Console sitemap submission. The parallel authorized redesign commit already contains the reviewed search pages, metadata, crawler files and production tests. This checkpoint adds the project-local Codex skill and its Pages CI audit step.
- On an isolated export of 37a40ea with the remaining SEO files, npm test passed all 28 subtests and release smoke, audit.py --dist dist passed 12 HTML pages and 18 public PDFs with zero findings, and the Codex skill validator passed. No Apps Script or unrelated work included. Next check is the exact Pages release, then the live audit and sitemap submission.

### 2026-12-28 - EDU-SEO-2026-01 - Search Console verification

- D:\AI\Eduwave Website | codex/unified-portal-revamp | e85c1131170c893d541f3177d49b7b3c86c59154.
- The signed-in Eduwave Academy account had no verified property. Use Google's HTML tag for the exact HTTPS URL-prefix property to enable the authorized sitemap submission. Stage the homepage tag separately and verify it in the package and on the live homepage.
- npm run build preserved the ownership tag in the release homepage. The packaged audit passed across 12 pages and 18 public PDF links with zero findings.


### 2026-12-28 - EDU-SEO-2026-02 - authorized release checkpoint

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start 1ee4e0f200a427c8d5131c29c31210e010826f63.
- User authorized committing, pushing and deploying the reviewed updates for all nine subject pages, verifying the live result, recording it in the SEO notes and keeping daily Google ranking checks active.
- Release scope is the page generator, one stylesheet rule, production tests, and ranking notes. In an isolated export, the three changed files were byte-identical to the reviewed candidate. npm test passed 28 subtests and release smoke. The packaged SEO audit passed 12 HTML pages and 18 public PDFs with zero findings.
- Confirmed the existing device-only ranking automation is active with its daily 21-check schedule. Next verify the exact Pages revision, all nine live pages, and the public PDF checksums before closing the release note.


### 2026-12-28 - EDU-SEO-2026-02 - live rollout verified

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start 1ee4e0f200a427c8d5131c29c31210e010826f63 | deployed 58e1a9c73c20e6b5bc09e62801c455dd52795480. The user authorized committing, pushing and deploying all nine updated subject pages, live verification, notes and continued daily ranking checks.
- GitHub Actions 52212880440 passed source, browser, package, container security and Pages verification. Live node ops/smoke.js passed the exact expected revision and published hashes. All nine live HTML pages were byte-identical to the tested package and 18 public PDF hashes matched the source files. Live audit.py --url https://eduwaveacademy.in returned 12 HTML pages, 18 PDF links and zero findings.
- Recorded verification in docs/SEO_SEARCH_BASELINE.md. Existing daily ranking automation 8410c21d-30c8-48d0-a7f3-0ce6b2cb5064 remained active on its original schedule. No ranking movement or indexing was inferred from the deploy. Next evidence is the scheduled post-index Google and Search Console check. No workflow bypass. Concurrent Apps Script and worksheet redesign changes were excluded.

### 2026-12-30 - EDU-IL-2026-11 - request and plan

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start e2c860978a3778690931d31f636fc41efff39028.
- User asked to remove per-number checks from Soroban addition. Show the entire equation, let learners add each term on the same beads, and check the final total once. Keep retry, reset, next sum and number-setting practice available.
- Verify a full sum without intermediate clicks, an incorrect retry that preserves beads, reset and next-sum behavior in the browser, and generated bundle freshness. Preserve concurrent worksheet work. No release authorization for this task.

### 2026-12-30 - EDU-IL-2026-11 - outcome

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start/end e2c860978a3778690931d31f636fc41efff39028. Addition now shows the full equation and checks the final board total. Removed intermediate step state and kept editable beads after a wrong answer, as well as reset and next sum. Rebuilt script.js from the source modules.
- node tools/build.cjs --frontend-only --check and scoped git diff --check passed. npm test passed 30 subtests plus structure, auth and release smoke in an isolated snapshot with the committed legacy Apps Script and current public and worksheet changes. The restricted run hit spawn EPERM before the approved retry passed.
- Edge against packaged dist passed tests/learning-browser.test.cjs. Worked through 5 + 25 + 12 + 32 + 7 on the same beads and accepted 81 with one check. Verified incorrect feedback preserves 5, reset keeps the same sum, next sum clears the board, and switching back restores number practice. Landscape and responsive checks passed.
- Local evidence only. No commit, push or deployment. Next check is a live addition round after an authorized Pages release.

### 2026-12-30 - EDU-IL-2026-11 - scoped release authorization

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start e2c860978a3778690931d31f636fc41efff39028 | last observed production 58e1a9c73c20e6b5bc09e62801c455dd52795480.
- User authorized committing, pushing and deploying the abacus addition fix alone. Start from committed production inputs, carry only the Soroban instructions, controller, generated bundle and regression checks. Leave the other homepage, worksheet and Apps Script work in place.
- Verify the isolated candidate, use the existing Pages workflow, and complete the entire sum in a live browser with exactly one total check.

### 2026-12-30 - EDU-IL-2026-11 - isolated release candidate verified

- D:\AI\Eduwave Website | codex/unified-portal-revamp | base e2c860978a3778690931d31f636fc41efff39028. Applied only the Soroban fix and its test and rebuilt the tracked frontend bundle against committed inputs.
- npm test passed all 28 subtests and supporting checks. npm run build packaged 36 public files. Edge passed tests/learning-browser.test.cjs against the package at http://127.0.0.1:4196, including the five-term total checked once.
- Next: publish this commit through the Pages workflow and repeat the complete addition round on production.

### 2026-12-30 - EDU-MAT-2026-04 - Gmail worksheet release candidate

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start 686048b8bd0d48dd35c8aaad65e68c983e1854b6. User authorized release of the tested gate only. Preserve the homepage draft and keep the planned enquiry demo local.
- Academy-authorized MailApp sent the test OTP, verification saved one email-only lead with no opt-in, and the test row was cleared and rechecked after reload. The verified catalog returned 18 bonus papers. Class 10 Science Paper 3 matched the original SHA-256; anonymous and unreleased requests were denied.
- Isolated npm test passed 30 subtests and production smoke. Source and packaged Edge regressions and the SEO audit (12 pages, 18 public PDF links, zero findings) passed. Existing public samples and homepage hero remain unchanged.
- Next: promote via Pages CI, verify the deployed manifest and gate in a browser, then archive v1 while preserving it for rollback.

### 2026-12-30 - EDU-UI-2026-12 - browser tab logo request

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start 18b6981e29ccc4f944637fdc7796159f3205c295. User pointed to the globe beside the Eduwave page title. Add a favicon using the existing book-and-pencil logo mark.
- Live homepage returned 200 without an icon link and /favicon.ico returned 404. Link a small vector version of the mark on the homepage and generated paper pages, include it in the release package and verify it in Edge. Preserve concurrent homepage and backend drafts. This request does not authorize a push or deployment.

### 2026-12-30 - EDU-UI-2026-12 - browser tab logo verified

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start/end 18b6981e29ccc4f944637fdc7796159f3205c295. Added a 48 px SVG version of the Eduwave book-and-pencil mark. Linked it from the homepage and generated sample-paper pages, allowlisted it for the production build, and added a package regression check.
- npm test passed all 30 subtests and release smoke in an isolated package based on the starting commit. Edge automatically fetched the correct favicon from the packaged homepage and Class 10 Science page, decoded it at 48 px square, and rendered the preview. Unrelated working changes were preserved.
- Verified locally. Current task has no commit, push or production publication. Next check after an authorized release: confirm that the live homepage and sample-paper page serve and display the favicon.

### 2026-12-31 - EDU-UI-2026-12 - scoped release authorization

- D:\AI\Eduwave Website | codex/unified-portal-revamp | starting and live revision 18b6981e29ccc4f944637fdc7796159f3205c295. User authorized committing, pushing and deploying the browser-tab logo fix only.
- Stage the isolated candidate that passed all 30 npm subtests, release smoke and the Edge favicon fetch check. Exclude unrelated homepage, enquiry and backend drafts. Publish through Pages, match the public revision and observe the live favicon in an Edge tab.

### 2026-12-31 - EDU-UI-2026-13 - Instagram link and visible logo request

- D:\AI\Eduwave Website | codex/unified-portal-revamp | starting and live revision 7e2285498e31ebbe309a02f329bd0d929bd70174. User approved @eduwave_academy next to Contact the academy in public footers and asked to replace the orange e shown beside the Eduwave wordmark. Commit, push and publish both requested updates only.
- Reuse the existing book-and-pencil SVG in the public brand lockup. Use a plain Instagram link and responsive footer spacing. Test an isolated package, check it at desktop and mobile widths, publish the exact commit and follow the public link. Preserve unrelated homepage and enquiry drafts.

### 2026-12-31 - EDU-UI-2026-13 - contact choices added to release scope

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start 7e2285498e31ebbe309a02f329bd0d929bd70174. User asked for a Contact the academy popup that offers email and phone and explicitly directed reuse of the older site's details.
- Git history 3e4de9f and db5b7da independently list the same academy Gmail and three public call numbers. Preserve those names and numbers. Add mailto and tel links, keep the current direct email link as a fallback, and verify the popup, destinations and keyboard dismissal on home and sample-paper pages. No test email or call is required.

### 2026-12-31 - EDU-UI-2026-13 - worksheet heading added to release scope

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start 7e2285498e31ebbe309a02f329bd0d929bd70174. User asked to replace the public Two extra papers heading with Want more sample papers? and explicitly publish it with this release. Change the heading only and verify it in the published Gmail unlock card.

### 2026-12-31 - EDU-UI-2026-13 - scoped package verified

- D:\AI\Eduwave Website | codex/unified-portal-revamp | base 7e2285498e31ebbe309a02f329bd0d929bd70174. Packaged only the Instagram footer link, shared visible logo, contact popup, worksheet heading and directly related checks.
- Isolated npm test passed 30 subtests and release smoke. Packaged SEO audit passed for 12 pages and 18 PDF links. Edge confirmed the final unlock heading in the local preview, the logo and footer links on home and Science, exact mailto and three tel destinations, and dialog dismissal and focus restoration at desktop and 320 px.
- Next: dispatch Pages for the scoped commit, repeat the checks on the live site and follow the public Instagram link.

### 2026-12-31 - EDU-LEAD-2026-03 - public trial link release candidate

- D:\AI\Eduwave Website | codex/unified-portal-revamp | start d5627c3de59c2313884dc0b1eb183e49fed0385a. User authorized the public trial link only; staff access and the worksheet gate stay unchanged. The approved account and denial checks passed in staging, as did saving an enquiry with an optional coaching note and updating its follow-up.
- Added Request a trial to the worksheet panel, with class/subject context and the last clicked free paper for that subject. No private staff or Sheet link is included. The concurrent homepage survey, legacy Apps Script and redesign are excluded.
- Isolated npm test passed 30 subtests and release smoke, seven focused enquiry tests passed, and source and packaged Edge browser regressions passed. Tested download attribution and resetting the paper when the subject changes. SEO audit passed for 12 pages and 18 PDF links. Next: verify the live site and one synthetic submission after Pages publishes.
