import { describe, expect, it } from "vitest";

import {
  applyGuess,
  applyLinkMetadata,
  clearGuesses,
  EMPTY_SMART_VALUES,
  guessItem,
  mergeSuggestion,
  normalizeUrl,
  type SmartState,
} from "@/lib/item-guess";
import type { NewItemTypeValue } from "@/lib/item-schemas";

const HOOK = `import { useEffect, useState } from "react";

/** Delays updating a value until the user stops typing. */
export function useDebounce<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}`;

const AUTHENTICATE = `import jwt from "jsonwebtoken";

export const authenticate = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ message: "Invalid token" });
  }
};
`;

const COUNTER = `import { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);

  return (
    <button onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}
`;

const BASH_SCRIPT = "#!/bin/bash\nset -e\ncd app\nnpm ci\nnpm run build\nnpm test\necho done\nexit 0";

// Every input the type must come out right for. The first block is the stress run that found the
// bugs this engine fixes; the rest guards against the opposite mistakes (real code taken for text).
const TYPE_CASES: [name: string, text: string, expected: NewItemTypeValue][] = [
  // --- links
  ["GitHub URL", "https://github.com/vercel/next.js", "link"],
  ["bare domain", "example.com", "link"],
  ["www address", "www.example.com/docs", "link"],
  ["<url> autolink", "<https://example.com>", "link"],
  ["markdown link", "[Next.js](https://nextjs.org)", "link"],
  ["url in parentheses", "(https://example.com/a)", "link"],
  ["url with trailing dot", "https://example.com/page.", "link"],
  ["localhost url", "http://localhost:3000/admin", "link"],
  ["sentence containing a url", "check https://example.com for details", "note"],
  ["file name index.js", "index.js", "note"],
  ["file name install.sh", "install.sh", "note"],
  ["file name package.json", "package.json", "note"],
  ["file name README.md", "README.md", "note"],

  // --- commands
  ["git rebase", "git rebase -i HEAD~3", "command"],
  ["git status", "git status", "command"],
  ["chained npm", "npm run build && npm run start", "command"],
  ["docker run", "docker run -p 3000:3000 my-image", "command"],
  ["prompted npm", "$ npm install", "command"],
  ["sudo apt", "sudo apt install ripgrep", "command"],
  ["curl pipe", "curl -s https://api.example.com | jq .", "command"],
  ["kubectl", "kubectl get pods -n prod", "command"],
  ["cd path", "cd ~/projects/app", "command"],
  ["ls flags", "ls -la", "command"],
  ["npx", "npx prisma migrate dev", "command"],
  ["python script", "python manage.py runserver", "command"],
  ["pip", "pip install requests", "command"],
  ["echo redirect", 'echo "hello" > out.txt', "command"],
  ["export var", "export FOO=bar", "command"],
  ["sentence starting with git", "git is a version control system used by developers", "note"],
  ["sentence starting with docker", "docker is great for running apps anywhere", "note"],
  ["sentence starting with npm", "npm is slow today", "note"],
  ["sentence starting with node", "node is a runtime for javascript", "note"],
  ["sentence starting with go", "go to the shop and buy milk", "note"],
  ["sentence starting with cat", "cat food list for next week", "note"],
  ["sentence starting with echo", "echo chamber effects in social media", "note"],
  ["sentence starting with make", "make sure to call mom", "note"],
  ["sentence starting with touch", "touch base with the team on Friday", "note"],
  ["sentence starting with export", "export the report from this tool", "note"],
  ["markdown quote", "> quoted text from the email", "note"],
  ["dollar amount", "$ 5 each, two for $9", "note"],

  // --- snippets
  ["react hook", HOOK, "snippet"],
  ["express middleware", AUTHENTICATE, "snippet"],
  ["react component", COUNTER, "snippet"],
  ["arrow function", "const sum = (a, b) => a + b;", "snippet"],
  ["python function", "def parse_config(path):\n    with open(path) as handle:\n        return json.load(handle)\n", "snippet"],
  ["python without def", "x = [i * 2 for i in range(10)]\nprint(x)", "snippet"],
  ["one-line html", '<div class="card"><p>Hello</p></div>', "snippet"],
  ["one-line sql", "SELECT * FROM users WHERE id = 1", "snippet"],
  ["json object", '{ "name": "devstash", "private": true }', "snippet"],
  ["json array", '["a", "b", "c"]', "snippet"],
  ["dockerfile", "FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci", "snippet"],
  ["fenced code block", "```js\nconst a = 1;\nconsole.log(a);\n```", "snippet"],
  ["crlf code", "const a = 1;\r\nconst b = 2;\r\nexport default a + b;\r\n", "snippet"],
  ["bash script with shebang", BASH_SCRIPT, "snippet"],
  ["long bash script without shebang", "cd app\nnpm ci\nnpm run build\nnpm test\nnpm run lint\nnpm run start\ncd ..", "snippet"],
  ["css rule", ".card {\n  color: red;\n  padding: 4px;\n}", "snippet"],
  ["go function", 'package main\n\nfunc main() {\n  fmt.Println("hi")\n}', "snippet"],

  // --- prompts
  ["you are", "You are a senior code reviewer. Review the diff below and list the risks.", "prompt"],
  ["write a function", "Write a function that reverses a string", "prompt"],
  ["variable template", "Summarize {{article}} in three bullet points", "prompt"],
  ["act as", "Act as a travel guide for Tokyo", "prompt"],
  ["create a migration", "Create a new database migration for users", "prompt"],
  ["instruction followed by code", "Explain what this code does:\n\nconst a = 1;\nconst b = 2;\nexport default a + b;", "prompt"],

  // --- notes (including the words that look like prompts, commands or code)
  ["groceries list", "list of groceries: eggs, milk, bread", "note"],
  ["review colon", "Review: the new onboarding flow felt slow", "note"],
  ["describe colon", "Describe: weather today was awful", "note"],
  ["one word", "Explain", "note"],
  ["markdown heading note", "# Meeting notes\nTalked about the Q3 launch plan.", "note"],
  ["bullet list with urls", "- read https://example.com/a\n- read https://example.com/b\n- buy milk", "note"],
  ["parenthesised todo lines", "Call mom (urgent)\nBuy milk (2L)", "note"],
  ["emoji and japanese", "🚀 Launch plan for Q3 — 日本語のメモ", "note"],
  ["windows path", "C:\\Users\\amank\\file.txt", "note"],
  ["long sentence", "Remember to call the bank about the mortgage paperwork before Friday and also ask about the transfer limits for the new account", "note"],
  ["sql words in prose", "I want to select one item from the list and delete the rest", "note"],
  ["two plain sentences", "Meeting moved to Tuesday.\nBring the signed contract.", "note"],
];

describe("guessItem: type", () => {
  it.each(TYPE_CASES)("%s", (_name, text, expected) => {
    expect(guessItem(text)?.type).toBe(expected);
  });

  it("returns null for empty text", () => {
    expect(guessItem("")).toBeNull();
    expect(guessItem("   \n\t ")).toBeNull();
  });
});

describe("guessItem: details", () => {
  it("names and describes a GitHub link and tags it", () => {
    expect(guessItem("https://github.com/vercel/next.js")).toMatchObject({
      type: "link",
      url: "https://github.com/vercel/next.js",
      title: "vercel/next.js on GitHub",
      tags: ["github"],
      confidence: "high",
    });
  });

  it("cleans a wrapped link and takes a markdown label as the title", () => {
    expect(guessItem("<https://example.com>")?.url).toBe("https://example.com");
    expect(guessItem("https://example.com/page.")?.url).toBe("https://example.com/page");
    expect(guessItem("[Next.js](https://nextjs.org)")).toMatchObject({ url: "https://nextjs.org", title: "Next.js" });
    expect(guessItem("example.com")).toMatchObject({ url: "https://example.com", title: "example.com" });
  });

  it("tags an MDN docs page", () => {
    expect(guessItem("https://developer.mozilla.org/en-US/docs/Web/API/fetch")?.tags).toEqual(["mdn", "docs"]);
  });

  it("recognises a React hook with its name, comment, language and tags", () => {
    expect(guessItem(HOOK)).toMatchObject({
      type: "snippet",
      language: "typescript",
      title: "useDebounce hook",
      description: "Delays updating a value until the user stops typing.",
      tags: ["typescript", "react", "hooks"],
    });
  });

  it("recognises Express middleware as javascript with auth tags", () => {
    const guess = guessItem(AUTHENTICATE);
    expect(guess).toMatchObject({ language: "javascript", title: "authenticate" });
    expect(guess?.tags).toEqual(expect.arrayContaining(["javascript", "auth"]));
  });

  it("recognises a component as jsx and names it", () => {
    const guess = guessItem(COUNTER);
    expect(guess).toMatchObject({ language: "jsx", title: "Counter component" });
    expect(guess?.tags).toEqual(expect.arrayContaining(["react", "hooks"]));
  });

  it("recognises a tsx component", () => {
    const guess = guessItem(`export default function Card({ title }: { title: string }) {
  return <div className="card">{title}</div>;
}`);
    expect(guess).toMatchObject({ type: "snippet", language: "tsx", title: "Card component" });
  });

  it("detects languages", () => {
    expect(guessItem("def parse_config(path):\n    return 1\n")).toMatchObject({ language: "python", title: "parse_config" });
    expect(guessItem("x = [i * 2 for i in range(10)]\nprint(x)")).toMatchObject({ language: "python", tags: ["python"] });
    expect(guessItem('<div class="card"><p>Hello</p></div>')).toMatchObject({ language: "html", tags: ["html"] });
    expect(guessItem("SELECT * FROM users WHERE id = 1")).toMatchObject({ language: "sql", tags: ["sql"] });
    expect(guessItem('{ "name": "devstash" }')).toMatchObject({ language: "json" });
    expect(guessItem("FROM node:20-alpine\nWORKDIR /app\nCOPY . .\nRUN npm ci")).toMatchObject({
      language: "dockerfile",
      tags: expect.arrayContaining(["docker"]),
    });
    expect(guessItem(".card {\n  color: red;\n  padding: 4px;\n}")).toMatchObject({ language: "css" });
  });

  it("uses the language a code fence names", () => {
    expect(guessItem("```py\nx = 1\nprint(x)\n```")).toMatchObject({ type: "snippet", language: "python" });
  });

  it("titles a shell script without the shebang's characters", () => {
    expect(guessItem(BASH_SCRIPT)).toMatchObject({ type: "snippet", language: "bash", title: "Bash script" });
    expect(guessItem("#!/bin/bash\n# Deploys the app\nset -e\ncd app\nnpm ci\nnpm run build\nnpm test\nexit 0")?.title).toBe(
      "Deploys the app",
    );
  });

  it("names commands after the tool and tags them", () => {
    expect(guessItem("git rebase -i HEAD~3")).toMatchObject({ type: "command", language: "bash", title: "git rebase", tags: ["git"] });
    expect(guessItem("$ docker run -p 3000:3000 my-image")).toMatchObject({ title: "docker run", tags: ["docker"] });
    expect(guessItem("sudo apt install ripgrep")).toMatchObject({ title: "apt install", tags: ["linux"] });
  });

  it("uses a leading comment as a command's title", () => {
    expect(guessItem("# Undo the last commit but keep the changes\ngit reset --soft HEAD~1")).toMatchObject({
      type: "command",
      title: "Undo the last commit but keep the changes",
      tags: ["git"],
    });
  });

  it("titles prompts and notes from the first sentence", () => {
    expect(guessItem("You are a senior code reviewer. Review the diff below and list the risks.")?.title).toBe(
      "You are a senior code reviewer",
    );
    expect(guessItem("# Meeting notes\nTalked about the Q3 launch plan.")?.title).toBe("Meeting notes");
  });

  it("shortens long titles", () => {
    const guess = guessItem(`${"Remember to ".repeat(10)}call the bank`);
    expect(guess?.title?.length).toBeLessThanOrEqual(61);
    expect(guess?.title?.endsWith("…")).toBe(true);
  });

  it("caps tags at five", () => {
    const guess = guessItem(`import React from "react";\nimport { prisma } from "@prisma/client";\nconst x = await fetch("/api");\nexport const s = <div className="flex p-4">hi</div>;\n// next.js`);
    expect(guess?.tags.length).toBeLessThanOrEqual(5);
  });

  it("reports how sure it is", () => {
    expect(guessItem("https://example.com")?.confidence).toBe("high");
    expect(guessItem("Remember to renew the passport")?.confidence).toBe("low");
  });
});

describe("guessItem: a type chosen by hand", () => {
  it("builds the other fields for that type", () => {
    const asNote = guessItem("git rebase -i HEAD~3", "note");
    expect(asNote).toMatchObject({ type: "note", language: null, confidence: "high" });

    const asCommand = guessItem("npm run build", "command");
    expect(asCommand).toMatchObject({ type: "command", language: "bash", title: "npm run" });
  });

  it("does not invent a URL for text that is not one", () => {
    expect(guessItem("just some words", "link")).toMatchObject({ type: "link", url: null, title: "just some words" });
  });
});

describe("guessItem: speed", () => {
  const cases: [string, string][] = [
    ["repeated SELECT", "SELECT ".repeat(14_000)],
    ["repeated arrow functions", "const a = (x) => ".repeat(6000)],
    ["plain words", "hello world ".repeat(8500)],
    ["repeated tags", "<a ".repeat(30_000)],
    ["repeated parentheses", "f(".repeat(40_000)],
    ["repeated class attributes", 'class="x '.repeat(15_000)],
    ["a million characters", "x".repeat(1_000_000)],
  ];

  it.each(cases)("%s finishes quickly", (_name, text) => {
    const start = performance.now();
    guessItem(text);
    expect(performance.now() - start).toBeLessThan(250);
  });
});

describe("normalizeUrl", () => {
  it("keeps full URLs and adds https:// to www and known bare domains", () => {
    expect(normalizeUrl("https://github.com/vercel/next.js")).toBe("https://github.com/vercel/next.js");
    expect(normalizeUrl("www.example.com")).toBe("https://www.example.com");
    expect(normalizeUrl("vercel.com/docs")).toBe("https://vercel.com/docs");
    expect(normalizeUrl("  https://example.com/a  ")).toBe("https://example.com/a");
  });

  it("removes wrappers and sentence punctuation, keeping balanced parentheses", () => {
    expect(normalizeUrl("<https://example.com>")).toBe("https://example.com");
    expect(normalizeUrl('"https://example.com/a",')).toBe("https://example.com/a");
    expect(normalizeUrl("(https://example.com/a)")).toBe("https://example.com/a");
    expect(normalizeUrl("https://en.wikipedia.org/wiki/Foo_(bar)")).toBe("https://en.wikipedia.org/wiki/Foo_(bar)");
    expect(normalizeUrl("[docs](https://example.com/docs)")).toBe("https://example.com/docs");
  });

  it("leaves file names, sentences and other text alone", () => {
    for (const text of ["index.js", "install.sh", "package.json", "see https://example.com now", "", "just words"]) {
      expect(normalizeUrl(text)).toBeNull();
    }
  });
});

describe("applyLinkMetadata", () => {
  const guess = guessItem("https://github.com/vercel/next.js")!;

  it("uses the page title and description and adds tags from them", () => {
    const merged = applyLinkMetadata(guess, {
      title: "GitHub - vercel/next.js: The React Framework",
      description: "Next.js is a React framework for building web apps.",
      siteName: "GitHub",
    });
    expect(merged.title).toBe("vercel/next.js: The React Framework");
    expect(merged.description).toBe("Next.js is a React framework for building web apps.");
    expect(merged.tags).toEqual(expect.arrayContaining(["github", "react", "nextjs"]));
  });

  it("keeps the guess when the page has nothing", () => {
    expect(applyLinkMetadata(guess, { title: null, description: null, siteName: null })).toEqual(guess);
  });
});

describe("applyGuess", () => {
  const empty: SmartState = { values: EMPTY_SMART_VALUES, sources: {} };
  const guess = guessItem(HOOK);

  it("fills empty fields and marks them as guessed", () => {
    const { values, sources } = applyGuess(empty, guess);
    expect(values).toMatchObject({
      type: "snippet",
      title: "useDebounce hook",
      language: "typescript",
      tags: "typescript, react, hooks",
    });
    expect(sources).toMatchObject({ type: "guess", title: "guess", language: "guess", tags: "guess" });
  });

  it("marks what the AI filled in as ai", () => {
    expect(applyGuess(empty, guess, "ai").sources).toMatchObject({ type: "ai", title: "ai", tags: "ai" });
  });

  it("lets the AI replace the rules' guesses but never the user's typing", () => {
    const state: SmartState = {
      values: { ...EMPTY_SMART_VALUES, type: "note", title: "My own title", tags: "mine" },
      sources: { type: "user", title: "user", tags: "user" },
    };
    const { values, sources } = applyGuess(state, guess);
    expect(values).toMatchObject({ type: "note", title: "My own title", tags: "mine" });
    expect(sources).toMatchObject({ type: "user", title: "user", tags: "user" });
    // The fields the user left alone still get the guess.
    expect(values.language).toBe("typescript");

    const afterRules = applyGuess(empty, guessItem("Remember to renew the passport"));
    const afterAi = applyGuess(afterRules, guess, "ai");
    expect(afterAi.values.title).toBe("useDebounce hook");
    expect(afterAi.sources.title).toBe("ai");
  });

  it("replaces an older guess and empties fields the new guess has nothing for", () => {
    const first = applyGuess(empty, guess);
    const second = applyGuess(first, guessItem("Remember to renew the passport"));
    expect(second.values).toMatchObject({ type: "note", title: "Remember to renew the passport", language: "", tags: "" });
    expect(second.sources.language).toBeUndefined();
  });

  it("clears every guess when the text is emptied", () => {
    const cleared = applyGuess(applyGuess(empty, guess), null);
    expect(cleared.values).toMatchObject({ title: "", description: "", language: "", tags: "" });
    expect(cleared.sources).toEqual({});
  });
});

describe("clearGuesses", () => {
  it("empties guessed and AI-filled fields only", () => {
    const state: SmartState = {
      values: { ...EMPTY_SMART_VALUES, title: "Guessed", description: "Typed", tags: "a", language: "go" },
      sources: { title: "guess", description: "user", tags: "guess", language: "ai" },
    };
    const cleared = clearGuesses(state);
    expect(cleared.values).toMatchObject({ title: "", description: "Typed", tags: "", language: "" });
    expect(cleared.sources).toEqual({ description: "user" });
  });
});

describe("mergeSuggestion", () => {
  const rules = guessItem(HOOK)!;
  const ai = { type: "snippet" as const, title: "Debounce hook", description: "Delays a value.", language: "typescript", tags: ["react", "debounce"] };

  it("takes the AI's fields", () => {
    expect(mergeSuggestion(rules, ai)).toEqual({
      type: "snippet",
      title: "Debounce hook",
      description: "Delays a value.",
      language: "typescript",
      tags: ["react", "debounce"],
    });
  });

  it("keeps the rules' value for anything the AI left empty", () => {
    const merged = mergeSuggestion(rules, { ...ai, title: "", description: "", tags: [] });
    expect(merged).toMatchObject({ title: rules.title, description: rules.description, tags: rules.tags });
  });

  it("ignores the rules' language when the AI chose a different type", () => {
    const merged = mergeSuggestion(rules, { ...ai, type: "note", language: "" });
    expect(merged).toMatchObject({ type: "note", language: null });
  });

  it("works without a rules guess", () => {
    expect(mergeSuggestion(null, { ...ai, description: "" })).toMatchObject({ title: "Debounce hook", description: null });
  });
});
