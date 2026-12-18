import { expect, test as base } from "@playwright/test";
import { test } from "./fixtures";

// Free player: the website, nothing bought.
base.describe("Country Studies (free)", () => {
  base("pick British History; Medieval is open, other periods open the Full Club sheet", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("link", { name: /History/ }).click();
    await expect(page.getByRole("heading", { name: "What would you like to study?" })).toBeVisible();
    await page.getByRole("button", { name: /British History/ }).click();
    await expect(page.getByRole("heading", { name: "Medieval Britain (1066–1485)" })).toBeVisible();

    await page.getByRole("group", { name: "Study period" }).getByRole("button", { name: /Modern Times/ }).click();
    await expect(page.getByRole("dialog", { name: "Full Club" })).toBeVisible();
    await page.getByRole("button", { name: "Not now" }).click();
    await expect(page.getByRole("heading", { name: "Medieval Britain (1066–1485)" })).toBeVisible();
  });

  base("read a chapter with key facts, search, timeline and glossary", async ({ page }) => {
    await page.goto("/#/history/uk/read");
    const ch1 = page.locator("#chapter-0");
    await expect(ch1.getByText(/1\. Norman Conquest/)).toBeVisible();
    await expect(ch1.getByText(/Key dates, figures and terms/)).toBeVisible();
    await expect(ch1.locator("p .kw-date").first()).toBeVisible();

    await page.getByLabel("Search the chapters").fill("Domesday");
    await expect(page.locator("mark").first()).toHaveText(/Domesday/i);

    await page.getByRole("button", { name: "Timeline" }).click();
    await expect(page.getByText("Battle of Hastings").first()).toBeVisible();
    await page.getByRole("button", { name: "Glossary" }).click();
    await page.getByLabel("Search the glossary").fill("feudal");
    await expect(page.getByText("Feudalism", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Diagrams" }).click();
    await expect(page.locator("figure.dg").first()).toBeVisible();
  });

  base("flashcards flip and mastery is remembered", async ({ page }) => {
    await page.goto("/#/history/uk/study");
    const card = page.locator(".flip-card");
    await card.click();
    await expect(card).toHaveClass(/flipped/);
    await page.getByRole("button", { name: "Mark as mastered" }).click();
    await expect(page.getByText(/Mastered\s*1\s*\//)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Mastered\s*1\s*\//)).toBeVisible();
  });

  base("quiz: answer and see the explanation", async ({ page }) => {
    await page.goto("/#/history/uk/test");
    await expect(page.getByText(/Question\s*1\s*of\s*40/)).toBeVisible();
    await page.locator("main .flex-col > button").first().click();
    await expect(page.getByRole("status")).toContainText(/Correct\.|Not quite\./);
    await page.getByRole("button", { name: "Next question →" }).click();
    await expect(page.getByText(/Question\s*2\s*of\s*40/)).toBeVisible();
    await page.getByRole("button", { name: "Critical thinking" }).click();
    await page.getByRole("button", { name: "Show the model answer" }).first().click();
    await expect(page.getByRole("button", { name: "Hide the model answer" })).toBeVisible();
  });

  base("Olympiad round: link pairs and check", async ({ page }) => {
    await page.goto("/#/history/uk/olympiad");
    await page.getByRole("button", { name: "6", exact: true }).click();
    const lefts = page.locator("main .grid > div").first().locator("button[aria-pressed]");
    await expect(lefts).toHaveCount(6);
    await lefts.first().click();
    await page.locator("main .grid > div").nth(1).locator("button").first().click();
    await expect(lefts.first()).toContainText("→ A");
    await page.getByRole("button", { name: "Check answers" }).click();
    await expect(page.getByTestId("olympiad-result")).toContainText(/This round: \d \/ 6\./);
    await expect(page.getByText(/Rounds: 1/)).toBeVisible();
  });

  base("drills: a monarch's details, prime ministers absent in Medieval", async ({ page }) => {
    await page.goto("/#/history/uk/drills");
    await page.getByRole("button", { name: /Details for William I, The Conqueror/ }).click();
    const dlg = page.getByRole("dialog", { name: "William I" });
    await expect(dlg.getByText("Key achievements")).toBeVisible();
    await dlg.getByRole("button", { name: "Close" }).click();
    await page.getByRole("button", { name: /Prime ministers/ }).click();
    await expect(page.getByText("There were no prime ministers in this period.")).toBeVisible();
  });

  base("US History is free and credits OpenStax", async ({ page }) => {
    await page.goto("/#/history/us");
    await expect(page.getByRole("heading", { name: "US History" })).toBeVisible();
    await expect(page.getByText(/adapted from/)).toContainText("OpenStax");
    await expect(page.getByRole("link", { name: /Creative Commons Attribution 4.0/ })).toHaveAttribute("href", /creativecommons\.org\/licenses\/by\/4\.0/);
    await page.getByRole("tab", { name: /Drills/ }).click();
    await page.getByRole("button", { name: /Details for Prince Henry the Navigator/ }).click();
    await expect(page.getByRole("dialog", { name: "Prince Henry the Navigator" })).toBeVisible();
  });
});

// Full Club player: every period opens.
test("Full Club: Modern Times opens with its own chapters and prime ministers", async ({ page }) => {
  await page.goto("/#/history/uk");
  await page.getByRole("group", { name: "Study period" }).getByRole("button", { name: /Modern Times/ }).click();
  await expect(page.getByRole("heading", { name: "Modern Times (1914–present)" })).toBeVisible();
  await page.getByRole("tab", { name: /Drills/ }).click();
  await page.getByRole("button", { name: /Prime ministers/ }).click();
  await expect(page.getByRole("button", { name: /Details for Winston Churchill/ })).toBeVisible();
});
