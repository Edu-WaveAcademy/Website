// Local browser acceptance only; public practice must remain offline from Apps Script.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.UI_BROWSER_CHANNEL ? { channel: process.env.UI_BROWSER_CHANNEL } : {}),
  });
  let page;
  try {
    page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const errors = [];
    let backendRequests = 0;
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route('https://script.google.com/**', (route) => {
      backendRequests += 1;
      return route.abort();
    });
    await page.route('https://fonts.googleapis.com/**', (route) => route.abort());
    await page.route('https://fonts.gstatic.com/**', (route) => route.abort());
    await page.addInitScript(() => {
      sessionStorage.setItem('eduwave-welcome-source-shown', '1');
      window.__learningStorageWrites = [];
      const original = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        window.__learningStorageWrites.push(String(key));
        return original.call(this, key, value);
      };
    });
    const base = process.env.UI_TEST_URL || 'http://localhost:4173';
    await page.goto(base);
    const navigation = page.getByRole('navigation', { name: 'Main navigation' });
    assert.deepEqual(await navigation.getByRole('link').allTextContents(), ['Abacus', 'Learning', 'Worksheets']);
    await page.getByRole('link', { name: /^Class 12/ }).click();
    await page.waitForURL('**/?class=12#worksheets');
    assert.equal(await page.locator('#worksheet-class').inputValue(), '12');
    assert.equal(await page.locator('#worksheet-selection').textContent(), 'Business Studies');
    const worksheetEndpoint = await page.locator('meta[name="worksheet-service"]').getAttribute('content');
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(new URL(page.url()).hostname);
    assert.equal(await page.locator('#worksheet-access').isVisible(), Boolean(worksheetEndpoint) && !local);
    await page.getByRole('link', { name: /^Class 10/ }).click();
    await page.waitForURL('**/?class=10#worksheets');
    assert.equal(await page.locator('#worksheet-class').inputValue(), '10');
    const trialLink = page.getByRole('link', { name: 'Request a trial', exact: true });
    const trialParams = async () => new URL(await trialLink.getAttribute('href')).searchParams;
    assert.equal((await trialParams()).get('subject'), '10:english');
    await page.locator('#worksheet-subject').selectOption('science');
    const sampleEvent = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Download Paper 1 (PDF)', exact: true }).click();
    assert.equal((await sampleEvent).suggestedFilename(), 'class-10-science-paper-1.pdf');
    assert.equal((await trialParams()).get('subject'), '10:science');
    assert.equal((await trialParams()).get('paper'), '1');
    await page.locator('#worksheet-subject').selectOption('mathematics');
    assert.equal((await trialParams()).get('subject'), '10:mathematics');
    assert.equal((await trialParams()).has('paper'), false);
    assert.equal(await page.locator('#learning-lab').isVisible(), false);
    await navigation.getByRole('link', { name: 'Abacus', exact: true }).click();
    await page.waitForURL(/#abacus$/);
    await page.getByRole('region', { name: 'Abacus', exact: true }).getByRole('button', { name: 'Open the abacus' }).click();
    await page.locator('#learning-lab').scrollIntoViewIfNeeded();

    assert.equal(await page.locator('#soroban-board .soroban-rod').count(), 5);
    assert.equal(await page.locator('#soroban-board .soroban-bead-earth').count(), 20);
    assert.equal(await page.locator('#soroban-board .soroban-beam-bar').count(), 1);
    assert.equal(await page.locator('#soroban-board .soroban-unit-dot').count(), 2);
    assert.match(await page.locator('.soroban-legend').innerText(), /Engaged: counts toward your number/);
    const firstEarthBead = page.locator('#soroban-board .soroban-bead-earth').first();
    await firstEarthBead.focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#soroban-board .soroban-bead-earth').first().getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('#soroban-board .soroban-bead-earth').first().evaluate((bead) => bead.classList.contains('is-engaged')), true);
    assert.notEqual(await page.locator('#soroban-board .soroban-bead-earth span').first().evaluate((bead) => getComputedStyle(bead, '::after').content), 'none');
    assert.match(await page.locator('#soroban-board .soroban-bead-earth').first().evaluate((bead) => getComputedStyle(bead).outlineColor), /rgb\(183, 68, 47\)|rgba\(183, 68, 47/);
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#soroban-board .soroban-bead-earth').first().getAttribute('aria-pressed'), 'false');

    // Cascading real-Soroban test on the ones rod (custom target 37).
    await page.locator('#abacus-custom-value').fill('37');
    await page.getByRole('button', { name: 'Set target' }).click();
    assert.equal(await page.locator('#abacus-target').textContent(), '37');
    // Click 3rd bead on ones rod (rod 4, beadIndex 2): beads 0, 1, 2 move up together (+3).
    await page.locator('[data-bead-focus="e-4-2"]').click();
    assert.deepEqual(
      await page.locator('[data-rod-index="4"][data-learning-action="earth"]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-pressed'))),
      ['true', 'true', 'true', 'false'],
    );
    // Value must stay hidden in feedback while Show current value is unchecked.
    assert.doesNotMatch(await page.locator('#abacus-feedback').textContent(), /Current value:/);
    // Click 2nd bead on ones rod (beadIndex 1): beads 1 and 2 drop together (-2).
    await page.locator('[data-bead-focus="e-4-1"]').click();
    assert.deepEqual(
      await page.locator('[data-rod-index="4"][data-learning-action="earth"]').evaluateAll((els) => els.map((el) => el.getAttribute('aria-pressed'))),
      ['true', 'false', 'false', 'false'],
    );
    // Reset and build 37 (tens: 3 earth beads; ones: heaven + 2 earth beads).
    await page.locator('#abacus-reset').click();
    await page.locator('[data-bead-focus="e-3-2"]').click();
    await page.locator('[data-bead-focus="h-4"]').click();
    await page.locator('[data-bead-focus="e-4-1"]').click();
    await page.locator('#abacus-check').click();
    assert.match(await page.locator('#abacus-feedback').textContent(), /Correct\. You represented 37/);
    await page.locator('#abacus-show-value').check();
    assert.equal(await page.locator('#abacus-current-value').isVisible(), true);
    assert.equal(await page.locator('#abacus-current-value').textContent(), '37');

    await page.setViewportSize({width: 740, height: 320});
    await page.locator('#abacus-mode').selectOption('add');
    const equation = page.locator('#abacus-equation');
    const checkTotal = page.getByRole('button', { name: 'Check total', exact: true });
    assert.equal(await equation.textContent(), '5 + 25 + 12 + 32 + 7 = ?');
    assert.equal(await page.locator('#abacus-target').isVisible(), false);
    const board = page.locator('#soroban-board');
    await board.scrollIntoViewIfNeeded();
    assert.ok((await board.boundingBox()).height <= 280);
    assert.notEqual(await page.locator('.practice-header').evaluate(el => getComputedStyle(el).position), 'sticky');
    for (const [total, moves] of [
      [5, ['h-4']],
      [30, ['h-4', 'e-3-2']],
      [42, ['e-3-3', 'e-4-1']],
      [74, ['h-3', 'e-3-2', 'e-4-3']],
      [81, ['e-3-2', 'e-4-1']],
    ]) {
      for (const move of moves) await page.locator(`[data-bead-focus="${move}"]`).click();
      assert.equal(await page.locator('#abacus-current-value').textContent(), String(total));
    }
    await checkTotal.click();
    assert.match(await page.locator('#abacus-feedback').textContent(), /sum is 81/);
    await page.locator('#abacus-reset').click();
    assert.equal(await page.locator('#abacus-current-value').textContent(), '0');
    assert.equal(await equation.textContent(), '5 + 25 + 12 + 32 + 7 = ?');
    await page.locator('[data-bead-focus="h-4"]').click();
    await checkTotal.click();
    assert.match(await page.locator('#abacus-feedback').textContent(), /Your beads show 5.*check the total again/);
    assert.equal(await page.locator('#abacus-current-value').textContent(), '5');
    await page.getByRole('button', { name: 'Next sum' }).click();
    assert.equal(await equation.textContent(), '8 + 6 + 21 + 15 + 4 = ?');
    assert.equal(await page.locator('#abacus-current-value').textContent(), '0');
    await page.locator('#abacus-mode').selectOption('intro');
    assert.equal(await equation.isVisible(), false);
    assert.equal(await page.getByRole('button', { name: 'Check number' }).isVisible(), true);
    await page.setViewportSize({width: 1280, height: 900});

    await page.locator('[data-activity-back]').click();
    await navigation.getByRole('link', { name: 'Learning', exact: true }).click();
    await page.waitForURL(/#learning$/);
    await page.getByRole('region', { name: 'Number Flash', exact: true }).getByRole('button', { name: 'Start a number drill' }).click();
    await page.getByRole('tab', { name: 'Number flash' }).focus();
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('#flash-panel').isVisible(), true);
    await page.locator('#flash-level').selectOption('starter');
    await page.locator('#flash-mode').selectOption('visual');
    await page.locator('#flash-start').click();
    await page.locator('#flash-pause').click();
    assert.equal(await page.locator('#flash-stage').textContent(), 'Paused');
    await page.locator('#flash-resume').click();
    await page.locator('#flash-answer-form').waitFor({ state: 'visible', timeout: 15000 });
    await page.locator('#flash-answer').fill('0');
    await page.getByRole('button', { name: 'Check total' }).click();
    assert.match(await page.locator('#flash-feedback').textContent(), /prompts|Try the same/);
    assert.equal(await page.locator('#flash-answer-form').isVisible(), false);

    await page.locator('#flash-start').click();
    await page.evaluate(() => {
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
    });
    assert.match(await page.locator('#flash-feedback').textContent(), /tab is hidden/);
    await page.evaluate(() => Object.defineProperty(document, 'hidden', { configurable: true, value: false }));

    await page.locator('#worksheet-class').selectOption('12');
    assert.equal(await page.locator('#worksheet-subject option').count(), 2);
    const sample = page.getByRole('link', {name: 'Download Paper 2 (PDF)'});
    const response = await page.request.get(new URL(await sample.getAttribute('href'), page.url()).href);
    assert.equal(response.status(), 200);
    assert.equal((await response.body()).subarray(0, 5).toString(), '%PDF-');
    await page.locator('#worksheet-class').selectOption('10');
    await page.locator('#worksheet-subject').selectOption('english-communication');
    assert.equal(await page.getByRole('link', {name:'Download Paper 4 (PDF)'}).count(), 1);

    await page.emulateMedia({ reducedMotion: 'reduce' });
    assert.equal(
      await page.locator('.soroban-bead span').first().evaluate((el) => getComputedStyle(el).transitionDuration),
      '0s',
    );
    for (const width of [320, 375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.equal(await navigation.getByRole('link', { name: 'Abacus', exact: true }).isVisible(), true);
      assert.equal(await navigation.getByRole('link', { name: 'Learning', exact: true }).isVisible(), true);
      const metrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        offenders: [...document.querySelectorAll('body *')]
          .filter((el) => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().right > window.innerWidth + 1)
          .slice(0, 5)
          .map((el) => `${el.tagName}.${el.className}#${el.id}:${Math.round(el.getBoundingClientRect().right)}`),
      }));
      assert.equal(
        metrics.scrollWidth <= metrics.innerWidth,
        true,
        `learning page overflows at ${width}px (${metrics.scrollWidth} > ${metrics.innerWidth}; ${metrics.offenders.join(', ')})`,
      );
    }
    assert.deepEqual(await page.evaluate(() => window.__learningStorageWrites), []);
    assert.equal(backendRequests, 0);
    assert.deepEqual(errors, []);
    const noScript = await browser.newPage({ javaScriptEnabled: false });
    await noScript.route('https://fonts.googleapis.com/**', (route) => route.abort());
    await noScript.goto(base);
    assert.equal(await noScript.locator('#worksheet-filters').isVisible(), false);
    const directSample = noScript.getByRole('link', { name: 'Class 10 Mathematics (PDF)' });
    assert.equal(await directSample.isVisible(), true);
    const directResponse = await noScript.request.get(new URL(await directSample.getAttribute('href'), base).href);
    assert.equal((await directResponse.body()).subarray(0, 5).toString(), '%PDF-');
    await noScript.close();
    console.log('Learning browser passed: activity-library launch, Soroban keyboard/engaged-bead feedback, flash pause/review, hidden-tab pause, reduced motion, responsive layout, and no public-practice storage/backend writes.');
  } catch (error) {
    if (page) await page.screenshot({ path: 'test-results/learning-failure.png', fullPage: true }).catch(() => {});
    throw error;
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
