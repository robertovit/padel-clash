import { expect, test, type Page } from "@playwright/test";

/** Coach notes off in the flow tests (they have their own test); a finished run, so the draw is the full field. */
const NO_COACH = JSON.stringify({ enabled: false, seen: ["intro"], runsFinished: 1 });
test.beforeEach(async ({ context }) => {
  await context.addInitScript((v) => {
    if (!localStorage.getItem("padel-clash:coach")) localStorage.setItem("padel-clash:coach", v);
  }, NO_COACH);
});

/** Visible text on the page, minus the Tough-point threshold (a rule, not a forecast). */
async function visiblePercentages(page: Page): Promise<string[]> {
  const text = (await page.locator("body").innerText()).replace(/under \d+ %/g, "");
  return text.match(/\d+\s?%/g) ?? [];
}

/** Resolve the rally, skip its playback and wait for the result (or the match end). Returns true when the match is over. */
async function endRally(page: Page): Promise<boolean> {
  // The previous result (and its Next rally button) has left before this rally ends.
  await expect(page.getByRole("button", { name: /Next rally/ })).toHaveCount(0);
  await page.keyboard.press("e");
  await page.keyboard.press("Escape");
  const result = page.getByRole("button", { name: /Next rally/ });
  const over = page.getByRole("dialog");
  await expect(result.or(over)).toBeVisible({ timeout: 15_000 });
  return over.isVisible();
}

test("a rally: plan, commit, resolve with a cause line, next rally", async ({ page }) => {
  await page.goto("/?seed=1002");
  await expect(page.getByText("TIDE BREAKERS").first()).toBeVisible();
  // The panel leads with the rival plan; the coaching tip sits with the energy; the rest is one click away.
  await expect(page.getByRole("heading", { name: "Rival plan", exact: true })).toBeVisible();
  await expect(page.getByLabel("Actions").locator("[data-part=tip]")).toBeVisible();
  await expect(page.getByText("Their options vs your plan")).toBeHidden();
  await page.getByText(/^Details/).click();
  await expect(page.getByText("Read of the rally")).toBeVisible();
  await expect(page.getByText("Their options vs your plan")).toBeVisible();
  expect(await visiblePercentages(page)).toEqual([]);

  // Play the cheapest affordable card through the keyboard flow (select + Enter).
  const before = await page.getByLabel("Actions").innerText();
  for (let i = 1; i <= 5; i++) {
    await page.keyboard.press(String(i));
    await page.keyboard.press("Enter");
    if ((await page.getByLabel("Actions").innerText()) !== before) break;
  }
  expect(await page.getByLabel("Actions").innerText()).not.toBe(before);
  // The committed card lands on the strip on court.
  await expect(page.locator("[data-commit-uid]")).toHaveCount(1);

  expect(await endRally(page)).toBe(false);
  await expect(page.getByLabel("Actions").getByText(/Point (won|lost)/)).toBeVisible();
  await expect(page.getByLabel("Actions").getByText(/^(Bounce|Read|Answered|Commitment|Saved)$/)).toBeVisible();

  await page.keyboard.press("Enter");
  await expect(page.getByText("Their options vs your plan")).toBeVisible();
  await expect(page.getByText("02", { exact: true })).toBeVisible();
});

test("a full match ends with statistics and a downloadable playtest log", async ({ page }) => {
  await page.goto("/?seed=1001");
  await expect(page.getByText("STONE WALL").first()).toBeVisible();
  let over = false;
  for (let rally = 0; rally < 120 && !over; rally++) {
    // Alternate: commit the first affordable card, or save.
    if (rally % 2 === 0) {
      await page.keyboard.press("1");
      await page.keyboard.press("Enter");
    }
    over = await endRally(page);
    if (!over) await page.keyboard.press("Enter");
  }
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText(/VICTORY|DEFEAT/)).toBeVisible();
  const stats = dialog.getByLabel("Match statistics");
  await expect(stats.getByText("Points lost to")).toBeVisible();
  await expect(stats.getByText("Most played")).toBeVisible();

  const played = Number((await dialog.getByText(/rallies played/).innerText()).match(/(\d+) rallies played/)![1]);
  const [download] = await Promise.all([page.waitForEvent("download"), dialog.getByRole("button", { name: /Download match log/ }).click()]);
  expect(download.suggestedFilename()).toBe("padel-clash-match-1001.json");
  const path = await download.path();
  const log = JSON.parse(await (await import("node:fs/promises")).readFile(path!, "utf8"));
  expect(log.seed).toBe(1001);
  expect(log.opponent).toBe("Stone Wall");
  expect(log.rallies).toBe(played);
  expect(JSON.stringify(log)).not.toMatch(/winChance|probability/);

  await dialog.getByRole("button", { name: "Play again" }).click();
  await expect(dialog).toHaveCount(0);
});

test("phone layout has no horizontal scroll and no developer panel by default", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?seed=7");
  await expect(page.getByRole("heading", { name: "Rival plan", exact: true })).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await expect(page.getByLabel("Developer statistics")).toHaveCount(0);
  expect(await visiblePercentages(page)).toEqual([]);
});

test("career: the hub starts the quarterfinal, a loss ends the run, a new run starts over", async ({ page }) => {
  await page.goto("/");
  const map = page.getByLabel("Tournament map");
  await expect(map.getByText("Quarterfinal")).toBeVisible();
  await expect(map.getByText("Next · Set to 3")).toBeVisible();
  await expect(map.getByText("Set to 4").first()).toBeVisible();
  // Map stops wait until the quarterfinal is won.
  await expect(map.locator(".tm-stop[data-state=open]")).toHaveCount(0);
  // The quarterfinal opponent is drawn from the field each run.
  await expect(page.getByLabel("Next match").getByText(/^(Tide Breakers|Stone Wall|Brisa Norte)$/)).toBeVisible();
  await expect(page.getByLabel("Next match").getByText(/1 set to 3 games/)).toBeVisible();

  await page.getByRole("button", { name: /Play the quarterfinal/ }).click();
  await expect(page.getByRole("heading", { name: "Rival plan", exact: true })).toBeVisible();
  await expect(page.getByText(/Quarterfinal/).first()).toBeVisible();

  // Concede every point: one set to 3 games ends 0–3.
  let over = false;
  for (let rally = 0; rally < 40 && !over; rally++) {
    over = await endRally(page);
    if (!over) await page.keyboard.press("Enter");
  }
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText(/knock you out in the quarterfinal/)).toBeVisible();
  await expect(dialog.getByText("0 – 3")).toBeVisible();
  await dialog.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByText("KNOCKED OUT")).toBeVisible();
  await expect(map.getByText("Lost 0–3")).toBeVisible();
  await page.getByRole("button", { name: "New tournament" }).click();
  await expect(map.getByText("Next · Set to 3")).toBeVisible();
  await expect(page.getByText("KNOCKED OUT")).toHaveCount(0);
});

test("settings: open with the gear or '?', choices survive a reload, the panel blocks match hotkeys", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Settings and shortcuts" }).click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText("End the rally")).toBeVisible();
  await dialog.getByRole("button", { name: "fast" }).click();
  await dialog.getByRole("switch", { name: "Sound" }).click();
  await expect(dialog.getByRole("switch", { name: "Sound" })).toHaveAttribute("aria-checked", "false");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);

  await page.goto("/?seed=1002");
  await page.keyboard.press("?");
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "fast" })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByRole("switch", { name: "Sound" })).toHaveAttribute("aria-checked", "false");
  // "E" would end the rally – not while the panel is open.
  await page.keyboard.press("e");
  await expect(page.getByRole("button", { name: /Next rally/ })).toHaveCount(0);
  await page.keyboard.press("?");
  await expect(dialog).toHaveCount(0);
  // With fast replay the result is up quickly.
  await page.keyboard.press("e");
  await expect(page.getByRole("button", { name: /Next rally/ })).toBeVisible({ timeout: 3000 });
});

test("rally playback: plays the rally beat by beat, skips on a click or a key, same result as the quick replay", async ({ browser }) => {
  /** Plays four rallies with fixed inputs; returns the result line of each. */
  async function results(playback: "full" | "quick") {
    const context = await browser.newContext();
    await context.addInitScript((p) => localStorage.setItem("padel-clash:settings", JSON.stringify({ sound: false, volume: 0.6, speed: "normal", playback: p })), playback);
    await context.addInitScript((v) => localStorage.setItem("padel-clash:coach", v), NO_COACH);
    const page = await context.newPage();
    await page.goto("/?seed=1014");
    const lines: string[] = [];
    for (let rally = 0; rally < 4; rally++) {
      for (const key of rally % 2 ? [] : ["1", "1"]) {
        await page.keyboard.press(key);
        await page.keyboard.press("Enter");
      }
      await page.keyboard.press("e");
      if (playback === "full") {
        const theater = page.locator("[data-part=rally-theater]");
        await expect(theater).toBeVisible();
        // The verdict is not on the HUD before the tally.
        await expect(page.locator("[data-part=clash]").getByText(/^(won|lost)$/i)).toHaveCount(0);
        // Rally 1: watch it to the tally; then skip with a click, a key, a key.
        if (rally === 0) await expect(theater).toHaveAttribute("data-beat", "tally", { timeout: 8000 });
        else if (rally === 1) await page.getByLabel("Court", { exact: true }).click();
        else await page.keyboard.press(rally === 2 ? " " : "Escape");
        if (rally > 0) await expect(theater).toHaveCount(0, { timeout: 1000 });
      }
      const actions = page.getByLabel("Actions");
      await expect(page.getByRole("button", { name: /Next rally/ })).toBeEnabled({ timeout: 8000 });
      lines.push((await actions.getByText(/Point (won|lost)/).innerText()).replace(/\s+/g, " "));
      await page.keyboard.press("Enter");
      // The next rally is dealt before the next inputs.
      await expect(actions.getByText(/Point (won|lost)/)).toHaveCount(0);
    }
    const score = await page.locator("header").innerText();
    await context.close();
    return { lines, score };
  }
  const full = await results("full");
  const quick = await results("quick");
  expect(full.lines).toHaveLength(4);
  expect(full).toEqual(quick);
});

test("coach notes: a first-time player gets one lesson at a time; they can be turned off and back on", async ({ browser }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/");
  // A new player sees the intro first; it stays away after that.
  await expect(page.getByRole("heading", { name: /one point at a time/ })).toBeVisible();
  await page.getByRole("button", { name: /Start the tournament/ }).click();
  // The first tournament opens against Tide Breakers.
  await expect(page.getByLabel("Next match").getByText("Tide Breakers")).toBeVisible();
  await expect(page.getByText(/Your first tournament/)).toBeVisible();
  await page.getByRole("button", { name: /Play the quarterfinal/ }).click();

  const note = (title: string) => page.getByRole("note", { name: `Coach: ${title}` });
  await expect(note("Read their plan")).toBeVisible();
  await note("Read their plan").getByRole("button", { name: "Got it" }).click();
  await expect(note("Commit cards")).toBeVisible();
  await expect(note("Read their plan")).toHaveCount(0);
  await note("Commit cards").getByRole("button", { name: "Turn off coach notes" }).click();
  await expect(page.getByRole("note")).toHaveCount(0);

  // Back on from the settings: the next unseen lesson shows, seen ones stay seen.
  await page.keyboard.press("?");
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await dialog.getByRole("switch", { name: "Coach notes" }).click();
  await page.keyboard.press("Escape");
  await expect(note("Commit cards")).toBeVisible();
  await page.reload();
  await expect(note("Read their plan")).toHaveCount(0);
  await context.close();
});
