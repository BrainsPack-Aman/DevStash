// The "Did you know?" card on the sign-in and register pages, in the spirit of
// Discord's loading tips: facts about DevStash and the odd dev joke.

export interface Tip {
  kind: "fact" | "joke";
  text: string;
}

const fact = (text: string): Tip => ({ kind: "fact", text });
const joke = (text: string): Tip => ({ kind: "joke", text });

export const AUTH_TIPS: Tip[] = [
  fact("One item can live in many collections, say React Patterns and Interview Prep."),
  fact("Pinned items sit near the top of your dashboard, so they are never far."),
  fact("DevStash has 10 themes, each with its own light and dark mode."),
  fact("Every item type has its own color, so you can spot a command from across the room."),
  fact("Favorite collections get their own list in the sidebar."),
  fact("Sign in with GitHub or with an email and password. Your call."),
  fact("Prompts that work deserve better than an old chat history."),
  fact("Recent collections show the color of the type they hold most."),
  fact("Coming soon: one search box for titles, content, tags and types."),
  joke("The best snippet is the one you can find. Not the one you wrote at 2am and lost."),
  joke("Two kinds of developers: those who stash commands, and those who scroll history."),
  joke("git reset --soft: for when you want to undo the commit, but not the regret."),
  joke("Your 'read later' bookmarks folder misses you. We can take it from here."),
  joke("It works on my machine. Now it can work from your stash too."),
  joke("99 little snippets in the code. Stash one down... 100 little snippets in the code."),
  joke("A senior developer is just a junior developer who knows where they saved things."),
  joke("Copy, paste, stash. The holy trinity of shipping on Friday."),
  joke("Naming things is hard. Finding them later shouldn't be."),
];

/** A random tip index other than `current`, so the card always changes. */
export function nextTipIndex(current: number, count: number, random = Math.random): number {
  if (count < 2) {
    return 0;
  }
  const offset = 1 + Math.floor(random() * (count - 1));
  return (current + offset) % count;
}
