import { describe, expect, it } from "vitest";

import { getWelcomeMessages } from "@/lib/welcome-messages";

const firstName = "Ada";
const none = 0;
const one = 1;
const several = one + one;

const phrases = [
  `Welcome back, ${firstName}`,
  "Ready to ship something?",
  "What will you stash today?",
  "Never lose a snippet again",
  `Happy coding, ${firstName}`,
];

describe("getWelcomeMessages", () => {
  it("starts with the welcome and puts the counts between the phrases", () => {
    const counts = { totalItems: several, totalCollections: several };
    const [welcome, ship, stash, snippet, happy] = phrases;

    expect(getWelcomeMessages(firstName, counts)).toEqual([
      welcome,
      ship,
      `${counts.totalItems} items stashed`,
      stash,
      `${counts.totalCollections} collections and counting`,
      snippet,
      happy,
    ]);
  });

  it("uses the singular for a count of one", () => {
    const messages = getWelcomeMessages(firstName, { totalItems: one, totalCollections: one });

    expect(messages).toContain(`${one} item stashed`);
    expect(messages).toContain(`${one} collection and counting`);
  });

  it("leaves out the count lines when the counts are zero or missing", () => {
    const empty = { totalItems: none, totalCollections: none };

    expect(getWelcomeMessages(firstName, empty)).toEqual(phrases);
    expect(getWelcomeMessages(firstName)).toEqual(phrases);
  });
});
