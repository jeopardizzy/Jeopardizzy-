import { expect, test, type Page } from "@playwright/test";
import { weekOf, weeklyBoard } from "../src/lib/weekly";

/** This week's clues, as the page computes them. */
const board = () => weeklyBoard(weekOf(Date.now()));

async function answerClue(page: Page, text: string) {
  await page.locator("#weekly-answer").fill(text);
  await page.getByRole("button", { name: "Check" }).click();
  await page.getByRole("button", { name: /Next clue|See your score/ }).click();
}

/** A phone: a stand-in for the Leaderboard plugin that records what is posted. */
async function asPhone(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__posted = [];
    w.webkit = { messageHandlers: { bridge: { postMessage: () => {} } } };
    const answers: Record<string, (o: Record<string, unknown>) => unknown> = {
      signIn: () => ({ signedIn: true }),
      submit: (o) => ((w.__posted as unknown[]).push(o), { posted: true }),
      myRank: () => ({ rank: 3 }),
      show: () => ({}),
      getProducts: () => ({ products: [] }),
      getPurchases: () => ({ purchases: [] }),
    };
    w.Capacitor = {
      PluginHeaders: [
        { name: "Leaderboard", methods: ["signIn", "submit", "myRank", "show"].map((name) => ({ name, rtype: "promise" })) },
        { name: "NativePurchases", methods: ["getProducts", "getPurchases"].map((name) => ({ name, rtype: "promise" })) },
      ],
      nativePromise: async (_p: string, method: string, opts: Record<string, unknown>) => answers[method]?.(opts) ?? {},
      nativeCallback: () => "cb-1",
    };
  });
}

test.describe("Weekly Board", () => {
  test("website: a full ranked try, then practice only; rankings point to the apps", async ({ page }) => {
    const b = board();
    await page.goto("/");
    await page.getByRole("button", { name: /Weekly Board/ }).click();
    await expect(page).toHaveURL(/#\/weekly/);
    await expect(page.getByText(`This week: ${b.categories.join(" · ")}`)).toBeVisible();

    await page.getByRole("button", { name: "Play your ranked try →" }).click();
    await expect(page.getByRole("timer")).toHaveText(/^(10:00|9:5\d)$/);
    for (const [i, q] of b.clues.entries()) await answerClue(page, i === 0 ? "definitely wrong" : q.answer);

    const total = Number((await page.getByTestId("weekly-total").innerText()).replace(/,/g, ""));
    expect(total).toBeGreaterThanOrEqual(7_400);
    expect(total).toBeLessThanOrEqual(7_499);
    await expect(page.getByText(/7,400 points \+ \d+ speed bonus/)).toBeVisible();
    await expect(page.getByText("24 of 25 right")).toBeVisible();
    await expect(page.getByText(/Rankings live in the Quizzical Club app/)).toBeVisible();

    // one ranked try: back on the board, only practice is offered
    await page.getByRole("button", { name: "Home", exact: true }).click();
    await expect(page.getByRole("button", { name: /Weekly Board/ })).toContainText(`Your score: ${total.toLocaleString("en-US")}`);
    await page.goto("/#/weekly");
    await expect(page.getByTestId("weekly-your-score")).toContainText(total.toLocaleString("en-US"));
    await expect(page.getByRole("button", { name: /ranked try/ })).toHaveCount(0);
    await page.getByRole("button", { name: "Practice this board" }).click();
    await expect(page.getByText(/^Practice · clue 1 of 25/)).toBeVisible();
  });

  test("leaving mid-board ends the ranked try with what was answered", async ({ page }) => {
    const b = board();
    await page.goto("/#/weekly");
    await page.getByRole("button", { name: "Play your ranked try →" }).click();
    await answerClue(page, b.clues[0].answer);
    await page.getByRole("button", { name: "← Leave" }).click();
    await page.getByRole("button", { name: "Leave", exact: true }).click();
    await expect(page.getByTestId("weekly-total")).toHaveText("100");
    await expect(page.getByText("100 points + 0 speed bonus")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("weekly-your-score")).toContainText("100");
  });

  test("a ranked try survives a reload and ends when the clock runs out", async ({ page }) => {
    await page.clock.install();
    const b = board();
    await page.goto("/#/weekly");
    await page.getByRole("button", { name: "Play your ranked try →" }).click();
    await answerClue(page, b.clues[0].answer);
    await page.reload();
    await expect(page.getByText(/^Ranked try · clue 2 of 25/)).toBeVisible();
    await page.clock.fastForward("10:01");
    await expect(page.getByTestId("weekly-total")).toHaveText("100");
  });

  test("phone: the ranked score is posted with its week and the rank shows", async ({ page }) => {
    await asPhone(page);
    const b = board();
    await page.goto("/#/weekly");
    await page.getByRole("button", { name: "Play your ranked try →" }).click();
    for (const q of b.clues) await answerClue(page, q.answer);
    await expect(page.getByTestId("weekly-rank")).toHaveText("Rank 3 this week");
    const posted = (await page.evaluate(() => (window as unknown as { __posted: unknown[] }).__posted)) as {
      score: number;
      week: number;
    }[];
    expect(posted).toHaveLength(1);
    expect(posted[0].week).toBe(b.week);
    expect(posted[0].score).toBeGreaterThanOrEqual(7_500);
    await expect(page.getByRole("button", { name: "🏆 See rankings" })).toBeVisible();
  });
});
