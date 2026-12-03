import type { NewItemTypeValue } from "@/lib/item-schemas";

/** What the New item form can work out from pasted text alone: no AI, no network. */
export interface ItemGuess {
  type: NewItemTypeValue;
  /** The normalised address, for links only. */
  url: string | null;
  language: string | null;
  title: string | null;
  description: string | null;
  tags: string[];
  /** How sure the rules are about the type: "low" is where an AI answer helps most. */
  confidence: "high" | "low";
}

export interface LinkMetadata {
  title: string | null;
  description: string | null;
  siteName: string | null;
}

const MAX_TAGS = 5;
const MAX_TITLE = 60;
const MAX_LINK_TITLE = 80;
const MAX_DESCRIPTION = 200;
/** Only this much of a long paste is analysed: the guess does not need more, and it keeps every pattern fast. */
const SAMPLE_CHARS = 20_000;

// ---------------------------------------------------------------------------
// Links
// ---------------------------------------------------------------------------

// Bare domains such as "example.com/page" count as links only with one of these endings, so file
// names like "index.js" or "install.sh" stay text.
const LINK_TLDS = new Set([
  "com", "org", "net", "io", "dev", "app", "ai", "co", "edu", "gov", "info", "tech", "cloud", "page", "xyz", "tv", "me",
]);

function count(text: string, char: string): number {
  return text.split(char).length - 1;
}

/** Removes what often wraps a pasted address: <…>, quotes, brackets and sentence punctuation. */
function stripUrlWrappers(input: string): string {
  let text = input.trim().replace(/^[<"'`(]+/, "");
  for (;;) {
    const next = /[>"'`.,;:!?]$/.test(text)
      ? text.slice(0, -1)
      : text.endsWith(")") && count(text, ")") > count(text, "(")
        ? text.slice(0, -1)
        : text;
    if (next === text) return text;
    text = next;
  }
}

const MARKDOWN_LINK = /^\[([^\]]*)\]\(\s*(\S+?)\s*\)$/;

/**
 * The address when the whole text is one URL (adding https:// to a bare domain), otherwise null.
 * Wrapping `<>`, quotes, trailing punctuation and a markdown link `[label](url)` are accepted.
 */
export function normalizeUrl(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;

  const markdown = MARKDOWN_LINK.exec(raw);
  const text = stripUrlWrappers(markdown ? markdown[2] : raw);
  if (!text || /\s/.test(text)) return null;

  if (/^https?:\/\/\S+$/i.test(text)) {
    try {
      new URL(text);
      return text;
    } catch {
      return null;
    }
  }

  const match = /^(?:www\.)?((?:[a-z0-9-]+\.)+([a-z]{2,}))(?::\d+)?(?:[/?#]\S*)?$/i.exec(text);
  if (!match) return null;
  if (!/^www\./i.test(text) && !LINK_TLDS.has(match[2].toLowerCase())) return null;

  try {
    new URL(`https://${text}`);
  } catch {
    return null;
  }
  return `https://${text}`;
}

const DOMAIN_TAGS: [RegExp, string][] = [
  [/(^|\.)github\.com$/, "github"],
  [/(^|\.)stackoverflow\.com$|(^|\.)stackexchange\.com$/, "stackoverflow"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "video"],
  [/(^|\.)npmjs\.com$/, "npm"],
  [/^developer\.mozilla\.org$/, "mdn"],
  [/(^|\.)(medium\.com|dev\.to|hashnode\.dev)$/, "article"],
  [/(^|\.)(twitter\.com|x\.com)$/, "twitter"],
];

function linkTagsFromUrl(url: string): string[] {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return [];
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const tags: string[] = [];
  for (const [pattern, tag] of DOMAIN_TAGS) {
    if (pattern.test(host)) tags.push(tag);
  }
  if (host.startsWith("docs.") || /\/docs?(\/|$)/i.test(parsed.pathname)) tags.push("docs");
  return tags;
}

function titleFromUrl(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }

  const host = parsed.hostname.replace(/^www\./, "");
  const segments = parsed.pathname.split("/").filter(Boolean);

  if (host === "github.com" && segments.length >= 2) return `${segments[0]}/${segments[1]} on GitHub`;
  const last = segments.at(-1);
  if (last) {
    const readable = decodeURIComponent(last).replace(/\.[a-z0-9]{1,5}$/i, "").replace(/[-_]+/g, " ").trim();
    if (readable) return truncate(`${readable} · ${host}`, MAX_LINK_TITLE);
  }
  return host;
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

// A command needs more than its first word: "git is a version control system" is a sentence. For the
// tools below, a known subcommand counts as that evidence; a flag, a path or a pipe counts for all.
const SUBCOMMANDS: Record<string, string> = {
  git: "add commit push pull clone checkout switch branch merge rebase reset stash log diff status fetch init tag remote cherry-pick revert restore bisect config show clean blame mv rm",
  npm: "install i run test start build init publish ci update uninstall ls audit exec link pack version cache config outdated",
  pnpm: "add install i run dev build test dlx exec remove update create init store",
  yarn: "add install run dev build test remove upgrade create init",
  bun: "add install run dev build test create x init",
  docker: "run build ps images pull push exec logs stop start rm rmi compose network volume system login tag inspect cp kill restart",
  kubectl: "get apply delete describe logs exec config create rollout port-forward scale edit patch top cp",
  brew: "install uninstall update upgrade list search info tap services cleanup doctor",
  pip: "install uninstall freeze list show download search",
  pip3: "install uninstall freeze list show download search",
  cargo: "build run test add install new init check clippy fmt publish update",
  terraform: "init plan apply destroy validate fmt output state import workspace",
  helm: "install upgrade repo list uninstall template lint rollback",
  apt: "install update upgrade remove purge autoremove search list show",
  "apt-get": "install update upgrade remove purge autoremove",
  systemctl: "start stop restart status enable disable reload daemon-reload",
};
const SUBCOMMAND_SETS = Object.fromEntries(
  Object.entries(SUBCOMMANDS).map(([cli, words]) => [cli, new Set(words.split(" "))]),
);

// Tools that take an argument of their own (a package, a host, a URL) rather than a subcommand.
const ARGUMENT_CLI = new Set(["npx", "curl", "ssh", "wget", "aws", "gcloud", "sudo"]);

// Words that are also commands, so they count only with a flag, a path or a pipe.
const WEAK_CLI = new Set([
  "cd", "ls", "cat", "echo", "go", "rm", "cp", "mv", "mkdir", "export", "node", "python", "python3", "make", "tar",
  "grep", "kill", "chmod", "deno", "touch", "chown", "ln", "find", "sed", "awk",
]);

// A second word like these means the line is a sentence ("git is a…", "go to the shop").
const STOPWORDS = new Set(
  "is are was were be been am the a an for to of in on at and or but it its that this these those with can will would should could has have had does do did as by from not if so my your our their you we i he she they what when where why how".split(
    " ",
  ),
);

const CLI_TAGS: Record<string, string> = {
  git: "git",
  npm: "npm",
  npx: "npm",
  pnpm: "pnpm",
  yarn: "yarn",
  bun: "bun",
  docker: "docker",
  kubectl: "kubernetes",
  helm: "kubernetes",
  curl: "http",
  wget: "http",
  brew: "homebrew",
  pip: "python",
  pip3: "python",
  ssh: "ssh",
  cargo: "rust",
  terraform: "terraform",
  aws: "aws",
  gcloud: "gcp",
  apt: "linux",
  "apt-get": "linux",
  systemctl: "linux",
};

const HAS_FLAG = /(^|\s)--?[A-Za-z][\w-]*/;
const HAS_PATH_OR_PIPE = /\||&&|;\s*\w| >{1,2} |[./~]\S*\//;

/** The command part of a line: a `$ ` or PowerShell prompt removed, and `sudo` skipped. */
function commandWords(line: string): { words: string[]; prompted: boolean } {
  let body = line.trim();
  let prompted = false;
  const prompt = /^(?:\$|PS [^>]*>)\s+(.*)$/.exec(body);
  if (prompt) {
    body = prompt[1];
    prompted = true;
  }

  const words = body.split(/\s+/);
  if (words[0] === "sudo" && words.length > 1) words.shift();
  return { words, prompted };
}

function isCommandLine(line: string, alone: boolean): boolean {
  const { words, prompted } = commandWords(line);
  const [cli, sub] = words;
  if (!cli) return false;

  const body = words.join(" ");
  const known = cli in SUBCOMMAND_SETS || ARGUMENT_CLI.has(cli) || WEAK_CLI.has(cli);
  const isPath = /^(?:\.{1,2}|~)?\/\S/.test(cli);
  if (!known && !isPath) return false;
  if (words.length === 1) return alone && !WEAK_CLI.has(cli) && (cli in SUBCOMMAND_SETS || ARGUMENT_CLI.has(cli) || isPath);
  if (STOPWORDS.has(sub.toLowerCase())) return false;

  if (isPath) return true;
  if (HAS_FLAG.test(body) || HAS_PATH_OR_PIPE.test(body)) return true;
  if (prompted && known) return true;

  if (cli in SUBCOMMAND_SETS) return SUBCOMMAND_SETS[cli].has(sub);
  if (ARGUMENT_CLI.has(cli)) return /^[\w@./:=-]+$/.test(sub);
  // Weak words: only a few plain shapes.
  if (cli === "cd") return words.length === 2;
  if ((cli === "echo" || cli === "export") && /["'$=]/.test(body)) return true;
  if (["node", "python", "python3", "deno"].includes(cli)) return /^[\w./-]+\.\w{1,4}$/.test(sub);
  if (["ls", "mkdir", "rm", "touch"].includes(cli)) return words.length === 2 && /^[\w./~-]+$/.test(sub);
  return false;
}

interface CommandCheck {
  isCommand: boolean;
  /** A long block of commands: a script rather than one command. */
  isScript: boolean;
}

function checkCommand(text: string): CommandCheck {
  const lines = text.split("\n").map((line) => line.trim()).filter(Boolean);
  const body = lines.filter((line) => !line.startsWith("#"));
  if (body.length === 0) return { isCommand: false, isScript: false };

  const alone = lines.length === 1;
  const flags = body.map((line, index) => isCommandLine(line, alone) || (index > 0 && /^-{1,2}\w/.test(line)));

  if (lines.length > 6) {
    return { isCommand: false, isScript: flags.filter(Boolean).length / body.length >= 0.6 && body.length >= 5 };
  }
  if (!flags[0]) return { isCommand: false, isScript: false };
  // Later lines may continue the command (a trailing backslash, an indented flag) or be commands.
  const ok = body.every((_, index) => index === 0 || flags[index] || body[index - 1].endsWith("\\"));
  return { isCommand: ok, isScript: false };
}

function commandTitle(text: string): string | null {
  const first = text.split("\n").map((line) => line.trim()).find((line) => line && !line.startsWith("#"));
  if (!first) return null;

  const { words } = commandWords(first);
  const [cli, sub] = words;
  return sub && /^[a-z][\w:-]*$/.test(sub) ? `${cli} ${sub}` : cli;
}

function commandTags(text: string): string[] {
  const tags: string[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const tag = CLI_TAGS[commandWords(line).words[0]];
    if (tag) tags.push(tag);
  }
  return tags;
}

// ---------------------------------------------------------------------------
// Code
// ---------------------------------------------------------------------------

function looksLikeJson(text: string): boolean {
  const trimmed = text.trim();
  if (!/^[[{]/.test(trimmed)) return false;
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

/** SQL needs a statement at the start of a line and a clause after it; both tests are linear. */
function looksLikeSql(text: string): boolean {
  const upper = /^\s*(?:SELECT|INSERT\s+INTO|UPDATE|DELETE\s+FROM|CREATE\s+TABLE|ALTER\s+TABLE|WITH)\b/m.test(text);
  const lower = /^\s*select\b[^\n]{0,200}\bfrom\b[^\n]{0,200}(?:;|\bwhere\b|\bjoin\b)/im.test(text);
  return (upper || lower) && /\b(?:FROM|VALUES|SET|WHERE|JOIN|TABLE|INTO)\b/i.test(text);
}

function countMatches(text: string, pattern: RegExp): number {
  return text.match(new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`))?.length ?? 0;
}

const PYTHON_SIGNS: RegExp[] = [
  /\bfor\s+\w+\s+in\s+/,
  /\bprint\(/,
  /\brange\(/,
  /\blen\(/,
  /^\s*elif\b/m,
  /\blambda\b/,
  /\bdef\s+\w+\s*\(/,
  /^\s*(?:if|for|while|with|try|else|except|finally|class)\b[^\n]*:\s*$/m,
  /^\s*(?:from\s+[\w.]+\s+import\s+[\w*, ]+|import\s+[\w.]+)\s*$/m,
];

/** A line that looks like code on its own: statements, blocks, calls, assignments or indentation. */
function isCodeShaped(line: string): boolean {
  return (
    /[;{}]\s*$/.test(line) ||
    /\)\s*[:{]\s*$/.test(line) ||
    /^\s*[A-Za-z_$][\w.$]*\s*(?:[+\-*/]|\|\||&&)?=\s*\S/.test(line) ||
    /^\s*[A-Za-z_$][\w.$]*\(.*\)\s*;?\s*$/.test(line) ||
    /^\s{2,}\S/.test(line)
  );
}

/** How code-like the text is: 2 or more means a snippet. */
function codeScore(text: string): number {
  if (looksLikeJson(text)) return 3;

  let score = 0;
  const add = (condition: boolean, points = 1) => {
    if (condition) score += points;
  };

  add(/\b(?:const|let|var)\s+[\w{[]/.test(text));
  add(/\bfunction\s*\*?\s*\w*\s*\(/.test(text));
  add(/=>/.test(text));
  add(/^\s*import\s+[^\n]+\s+from\s+['"]/m.test(text) || /^\s*import\s+['"]/m.test(text));
  add(/^\s*export\s+(?:default|const|function|class|async|type|interface)\b/m.test(text));
  add(/\bclass\s+\w+[^\n]*[{:(]/.test(text));
  add(/\breturn\b[^\n]*[;)]/.test(text));
  add(countMatches(text, /[;{}]\s*$/m) >= 2);
  add(countMatches(text, /^\s{2,}\S/m) >= 2);
  add(countMatches(text, /<\/?[A-Za-z][\w-]*(?:\s[^<>]*)?\/?>/) >= 2, 2);
  add(looksLikeSql(text), 2);
  add(/\b(?:fn|func|package|impl)\s+\w+/.test(text));
  add(/^\s*FROM\s+\S+/m.test(text) && /^\s*(?:RUN|CMD|COPY|WORKDIR|ENV)\b/m.test(text), 3);
  // The selector is bounded: an open-ended `[\w.#-]+` rescans a long run of word characters from every position.
  add(/[\w.#-]{1,60}\s*\{[^}]*:[^}]*\}/.test(text), 2);
  add(PYTHON_SIGNS.filter((pattern) => pattern.test(text)).length >= 2, 2);

  const lines = text.split("\n").filter((line) => line.trim());
  add(lines.length >= 2 && lines.filter(isCodeShaped).length / lines.length >= 0.6, 2);
  return score;
}

const FENCE_LANGUAGES: Record<string, string> = {
  js: "javascript", javascript: "javascript", jsx: "jsx", ts: "typescript", typescript: "typescript", tsx: "tsx",
  py: "python", python: "python", sh: "bash", bash: "bash", shell: "bash", zsh: "bash", json: "json", sql: "sql",
  html: "html", css: "css", yaml: "yaml", yml: "yaml", go: "go", rust: "rust", rs: "rust", dockerfile: "dockerfile",
};

/** The text of a fenced code block without its fence lines, and the language the fence names. */
function unfence(text: string): { code: string; hint: string | null } {
  const first = /^\s*```([\w-]*)[^\n]*\n/.exec(text);
  const code = text
    .replace(/^\s*```[\w-]*[^\n]*\n/, "")
    .replace(/\n\s*```\s*$/, "")
    .replace(/^\s*```\s*$/gm, "");
  return { code: first ? code : text, hint: first ? (FENCE_LANGUAGES[first[1].toLowerCase()] ?? null) : null };
}

/** The language of a code snippet, or null when no signature matches. */
function detectLanguage(text: string): string | null {
  if (looksLikeJson(text)) return "json";
  if (/^\s*#!.*\b(?:ba|z|)sh\b/.test(text)) return "bash";
  if (looksLikeSql(text)) return "sql";
  if (/^\s*FROM\s+\S+/m.test(text) && /^\s*(?:RUN|CMD|COPY|WORKDIR|ENV)\b/m.test(text)) return "dockerfile";
  if (/^package\s+\w+/m.test(text) || /\bfunc\s+(?:\(\w+\s+\*?\w+\)\s+)?\w+\s*\(/.test(text)) return "go";
  if (/\bfn\s+\w+\s*[(<]/.test(text) && /\b(?:let\s+mut|->|impl|pub\s)/.test(text)) return "rust";
  if (PYTHON_SIGNS.filter((pattern) => pattern.test(text)).length >= 1 && /\bself\b|\bprint\(|\bdef\s|\belif\b|\bfor\s+\w+\s+in\b/.test(text) && !/[;{}]\s*$/m.test(text)) {
    return "python";
  }

  // JSX needs a closing or self-closing tag, a returned element or className: a generic such as
  // `useDebounce<T>(` has none of them.
  const hasJsx = /<\/[A-Za-z][\w.]*>|\/>|\breturn\s*\(?\s*<[A-Za-z]|\bclassName=/.test(text);
  const hasTypes =
    /\binterface\s+\w+/.test(text) ||
    /\btype\s+\w+\s*(?:<[^>]*>)?\s*=/.test(text) ||
    /:\s*(?:string|number|boolean|void|any|unknown|never|Record<)/.test(text) ||
    /\bas\s+const\b/.test(text) ||
    // A generic function, a parameter annotation such as `(value: T`, or a return type.
    /\b\w+\s*<[A-Z]\w*(?:\s*(?:,|extends)\s*[\w<>[\]|&, ]+)?>\s*\(/.test(text) ||
    /\(\s*\w+\??\s*:\s*[A-Za-z_]/.test(text) ||
    /\)\s*:\s*[A-Za-z_][\w<>[\]|&. ]*\s*(?:=>|\{)/.test(text);
  const hasJs = /\b(?:const|let|var|function|require\(|module\.exports|console\.log|import\s|export\s)|=>/.test(text);

  if (hasJs && hasJsx) return hasTypes ? "tsx" : "jsx";
  if (hasJs && hasTypes) return "typescript";
  if (hasJs) return "javascript";
  if (/[\w.#-]{1,60}\s*\{[^}]*:[^}]*;?[^}]*\}/.test(text)) return "css";
  if (/<!doctype html|<html|<\/?(?:div|p|span|ul|ol|li|section|body|head|h[1-6]|a|img|button|form|table)\b/i.test(text)) return "html";
  const yamlLines = text.split("\n").filter((line) => /^\s*[\w-]+:(\s|$)/.test(line));
  if (yamlLines.length >= 2 && !/[{};]/.test(text)) return "yaml";
  return null;
}

const NAME_PATTERNS: RegExp[] = [
  /\bexport\s+default\s+(?:async\s+)?function\s+(\w+)/,
  /\b(?:async\s+)?function\s*\*?\s*(\w+)\s*(?:<[^>(]*>)?\s*\(/,
  /\b(?:const|let|var)\s+(\w+)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*(?::[^=\n]+)?=>|\w+\s*=>)/,
  /\bclass\s+(\w+)/,
  /\bdef\s+(\w+)\s*\(/,
  /\bfunc\s+(?:\([^)]*\)\s*)?(\w+)\s*\(/,
  /\bfn\s+(\w+)/,
  /\binterface\s+(\w+)/,
  /\btype\s+(\w+)\s*(?:<[^>]*>)?\s*=/,
  /\bexport\s+(?:const|let|var)\s+(\w+)/,
  /\bconst\s+(\w+)\s*=/,
];

/** The first thing the snippet declares (the earliest match wins), or null. */
function declaredName(text: string): string | null {
  let best: { index: number; name: string } | null = null;
  for (const pattern of NAME_PATTERNS) {
    const match = pattern.exec(text);
    if (match && (best === null || match.index < best.index)) {
      best = { index: match.index, name: match[1] };
    }
  }
  return best?.name ?? null;
}

function snippetTitle(text: string, language: string | null): string | null {
  if (language === "bash") return truncate(leadingComment(text) ?? "Bash script", MAX_TITLE);

  const name = declaredName(text);
  if (name) {
    if (/^use[A-Z0-9]/.test(name)) return `${name} hook`;
    if (/^[A-Z][a-z0-9]/.test(name) && (language === "jsx" || language === "tsx")) return `${name} component`;
    return name;
  }
  return firstCodeLine(text);
}

function isShebang(line: string): boolean {
  return line.trimStart().startsWith("#!");
}

function firstCodeLine(text: string): string | null {
  const line = text
    .split("\n")
    .map((entry) => entry.trim())
    .find((entry) => entry && !isShebang(entry) && !/^(?:\/\/|\/\*|\*|#|--)/.test(entry));
  return line ? truncate(line, MAX_TITLE) : null;
}

/**
 * The comment at the top of the text (block, // or #), collapsed to one line, or null. Import
 * lines and "use client" directives above it are skipped, since a doc comment usually follows them.
 */
function leadingComment(text: string): string | null {
  const body = text
    .replace(/^\s*#!.*\n/, "")
    .split("\n")
    .reduce<string[]>((lines, line) => {
      const skipped =
        lines.length === 0 && /^\s*(?:import\b.*|from\s+\S+\s+import\b.*|["']use \w+["'];?|)$/.test(line);
      return skipped ? lines : [...lines, line];
    }, [])
    .join("\n")
    .trimStart();

  const block = /^\/\*+([\s\S]*?)\*\//.exec(body);
  if (block) {
    const lines = block[1]
      .split("\n")
      .map((line) => line.replace(/^\s*\*+ ?/, "").trim())
      .filter(Boolean);
    const end = lines.findIndex((line) => line.startsWith("@"));
    const used = end === -1 ? lines : lines.slice(0, end);
    return used.length ? truncate(used.join(" "), MAX_DESCRIPTION) : null;
  }

  const lines: string[] = [];
  for (const line of body.split("\n")) {
    const match = /^\s*(?:\/\/+|#+|--)\s?(.*)$/.exec(line);
    if (!match) break;
    if (match[1].trim()) lines.push(match[1].trim());
    if (lines.length === 3) break;
  }
  return lines.length ? truncate(lines.join(" "), MAX_DESCRIPTION) : null;
}

// ---------------------------------------------------------------------------
// Prompts and notes
// ---------------------------------------------------------------------------

// Phrases that only a prompt starts with.
const STRONG_PROMPT_START = /^(?:you are|you're an?|act as|pretend (?:to be|you)|imagine you|your task is|as an? [\w -]{2,40},)/i;
// Verbs that begin a request; with a short text they are not enough on their own.
const IMPERATIVE_START =
  /^(?:write|explain|generate|create|summari[sz]e|translate|rewrite|give me|help me|draft|compose|suggest|compare|convert|refactor|debug|optimi[sz]e)\b/i;
// Everyday words that start a request only when followed by what to act on ("review this", not "Review: …").
const WEAK_PROMPT_START =
  /^(?:list|review|describe|improve|analy[sz]e|outline|check|fix|find)\s+(?:the|this|these|that|those|my|me|all|every|each|a|an|your|its|any|some)\b/i;

function wordCount(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/** True when the text reads as an instruction to an AI. */
function isPromptLike(text: string): boolean {
  const first = text.trim().split("\n")[0] ?? "";
  const words = wordCount(first);

  if (words >= 3 && STRONG_PROMPT_START.test(first)) return true;
  if (/\{\{\s*\w+\s*\}\}/.test(text) || /\[(?:insert|your)[^\]]*\]/i.test(text)) return words >= 3;
  if (/\bstep by step\b/i.test(first) && words >= 4) return true;
  if (IMPERATIVE_START.test(first) && words >= 4) return true;
  return WEAK_PROMPT_START.test(first) && words >= 5;
}

/** An instruction that is followed by code ("Explain what this code does:" then the code). */
function isPromptWithCode(text: string): boolean {
  const lines = text.split("\n");
  const lead = lines[0] ?? "";
  if (/[{};=()<>[\]]/.test(lead) || !isPromptLike(lead)) return false;
  return codeScore(lines.slice(1).join("\n")) >= 2;
}

function proseTitle(text: string): string | null {
  const line = text
    .split("\n")
    .map((entry) => entry.trim())
    .find((entry) => entry && !isShebang(entry));
  if (!line) return null;

  const cleaned = line
    .replace(/^#{1,6}\s+/, "")
    .replace(/^>\s*/, "")
    .replace(/^[-*]\s+/, "")
    .replace(/^["'“]+|["'”]+$/g, "");
  const sentence = cleaned.split(/(?<=[.!?])\s/)[0] ?? cleaned;
  const title = truncate(sentence.replace(/[.:;]+$/, "").trim(), MAX_TITLE);
  return title || null;
}

// ---------------------------------------------------------------------------
// Tags
// ---------------------------------------------------------------------------

const LANGUAGE_TAGS: Record<string, string[]> = {
  typescript: ["typescript"],
  tsx: ["react", "typescript"],
  jsx: ["react", "javascript"],
  javascript: ["javascript"],
  python: ["python"],
  go: ["go"],
  rust: ["rust"],
  sql: ["sql"],
  json: ["json"],
  yaml: ["yaml"],
  dockerfile: ["docker"],
  css: ["css"],
  html: ["html"],
  bash: ["shell"],
};

// The third value marks tags that only mean something in code: in a note or a page description
// "authorization", "api" or "test(" are ordinary words, so those entries apply to code only.
const KEYWORD_TAGS: [string, RegExp, codeOnly?: boolean][] = [
  ["react", /from\s+['"]react['"]|\buse(?:State|Effect|Ref|Memo|Callback|Context|Reducer)\b|\bclassName=|\bReact\b/],
  ["nextjs", /from\s+['"]next(?:\/|['"])|\bgetServerSideProps\b|['"]use (?:client|server)['"]|\bNext\.?js\b/i],
  ["prisma", /\bprisma\.\w+|@prisma\/client|\bPrisma\b/],
  ["tailwind", /\bTailwind\b|\b(?:className|class)=["'][^"']*\b(?:flex|grid|p-\d|m-\d|text-\w+|bg-\w+)\b/],
  ["docker", /^\s*FROM\s+\S+|\bdocker\b/im],
  ["git", /^\s*(?:\$\s+)?git\s/m],
  ["npm", /\b(?:npm|npx|pnpm|yarn)\s/],
  ["typescript", /\bTypeScript\b/],
  ["regex", /\.(?:test|match|replace)\(\s*\/|new\s+RegExp/, true],
  ["api", /\bfetch\(|\baxios\b|\bGraphQL\b/i, true],
  ["testing", /\b(?:describe|it|test|expect)\(/, true],
  ["auth", /\b(?:jwt|jsonwebtoken|oauth|bearer|authenticat\w*|authoriz\w*)\b/i, true],
  [
    "express",
    /\bfrom\s+['"]express['"]|\brequire\(['"]express['"]\)|\b(?:req|request),\s*(?:res|response)\b|\bapp\.(?:get|post|put|delete|use|listen)\(/,
    true,
  ],
];

/** Tags for what the text mentions; `isCode` also allows the ones that need code around them. */
function keywordTags(text: string, isCode = true): string[] {
  const tags = KEYWORD_TAGS.filter(([, pattern, codeOnly]) => (isCode || !codeOnly) && pattern.test(text)).map(
    ([tag]) => tag,
  );
  if (isCode && looksLikeSql(text)) tags.push("sql");
  if (isCode && /\buse[A-Z]\w*\s*\(/.test(text) && /\b(?:use(?:State|Effect|Ref|Memo|Callback|Context|Reducer)|hooks?)\b/i.test(text)) {
    tags.push("hooks");
  }
  return tags;
}

function uniqueTags(tags: string[]): string[] {
  return [...new Set(tags.filter(Boolean))].slice(0, MAX_TAGS);
}

// ---------------------------------------------------------------------------
// Shared helpers
// ---------------------------------------------------------------------------

function truncate(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;

  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

// ---------------------------------------------------------------------------
// The guess
// ---------------------------------------------------------------------------

interface Detected {
  type: NewItemTypeValue;
  confidence: "high" | "low";
  /** The language the text states itself (a code fence or a shebang). */
  language?: string | null;
}

/** Decides what kind of item the text is. Order matters: each step rules out the confusions of the next. */
function detectType(sample: string): Detected {
  if (normalizeUrl(sample)) return { type: "link", confidence: "high" };

  const fenced = unfence(sample);
  const code = fenced.code;

  if (/^\s*#!.*\b(?:ba|z|)sh\b/.test(code)) return { type: "snippet", confidence: "high", language: "bash" };

  const command = checkCommand(code);
  if (command.isScript) return { type: "snippet", confidence: "high", language: "bash" };
  if (command.isCommand) return { type: "command", confidence: "high" };

  if (isPromptWithCode(sample)) return { type: "prompt", confidence: "high" };

  const score = codeScore(code);
  if (score >= 2) return { type: "snippet", confidence: score >= 4 ? "high" : "low", language: fenced.hint };

  if (isPromptLike(sample)) {
    const strong = STRONG_PROMPT_START.test(sample.trim()) || /\{\{\s*\w+\s*\}\}/.test(sample);
    return { type: "prompt", confidence: strong ? "high" : "low" };
  }
  return { type: "note", confidence: "low" };
}

/**
 * Works out the type, language, title, description and tags of pasted text. Null for empty text.
 * `forcedType` is a type the user picked by hand: the other fields then follow that type.
 */
export function guessItem(text: string, forcedType?: NewItemTypeValue): ItemGuess | null {
  const normalized = text.replace(/\r\n?/g, "\n").trim();
  if (!normalized) return null;
  const sample = normalized.slice(0, SAMPLE_CHARS);

  const detected = detectType(sample);
  const type = forcedType ?? detected.type;
  const confidence = forcedType ? "high" : detected.confidence;
  const { code, hint } = unfence(sample);

  if (type === "link") {
    const markdown = MARKDOWN_LINK.exec(sample.trim());
    const url = normalizeUrl(sample);
    return {
      type,
      url,
      language: null,
      title: markdown?.[1].trim() ? truncate(markdown[1], MAX_LINK_TITLE) : url ? titleFromUrl(url) : proseTitle(sample),
      description: null,
      tags: uniqueTags(url ? linkTagsFromUrl(url) : []),
      confidence,
    };
  }

  if (type === "command") {
    const comment = code.trim().startsWith("#") && !isShebang(code.trim()) ? leadingComment(code) : null;
    return {
      type,
      url: null,
      language: "bash",
      title: comment ? truncate(comment, MAX_TITLE) : (commandTitle(code) ?? proseTitle(sample)),
      description: null,
      tags: uniqueTags([...commandTags(code), ...keywordTags(code).filter((tag) => tag !== "npm")]),
      confidence,
    };
  }

  if (type === "snippet") {
    const language = detected.language ?? hint ?? detectLanguage(code);
    const title = snippetTitle(code, language);
    const hookTitle = title?.endsWith(" hook") ? ["hooks"] : [];
    return {
      type,
      url: null,
      language,
      title,
      description: language === "bash" ? null : leadingComment(code),
      tags: uniqueTags([
        ...(language ? (LANGUAGE_TAGS[language] ?? [language]) : []),
        ...keywordTags(code),
        ...hookTitle,
      ]),
      confidence,
    };
  }

  return {
    type,
    url: null,
    language: null,
    title: proseTitle(sample),
    description: null,
    tags: uniqueTags(keywordTags(sample, false)),
    confidence,
  };
}

/** Removes " - Site", " | Site" and "Site: " from a page title when the site name is known. */
function cleanPageTitle(title: string, siteName: string | null): string {
  let cleaned = title.trim();
  if (siteName) {
    const site = siteName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned
      .replace(new RegExp(`\\s*[-|–—·•:]\\s*${site}\\s*$`, "i"), "")
      .replace(new RegExp(`^${site}\\s*[-|–—·•:]\\s*`, "i"), "");
  }
  return truncate(cleaned, MAX_LINK_TITLE);
}

/** Adds what the fetched page says (its title and description) to a link's guess. */
export function applyLinkMetadata(guess: ItemGuess, metadata: LinkMetadata): ItemGuess {
  const title = metadata.title ? cleanPageTitle(metadata.title, metadata.siteName) : "";
  const description = metadata.description ? truncate(metadata.description, MAX_DESCRIPTION) : "";
  const fromPage = keywordTags(`${metadata.title ?? ""} ${metadata.description ?? ""}`, false);

  return {
    ...guess,
    title: title || guess.title,
    description: description || guess.description,
    tags: uniqueTags([...guess.tags, ...fromPage]),
  };
}

// ---------------------------------------------------------------------------
// Filling the form
// ---------------------------------------------------------------------------

export interface SmartValues {
  type: NewItemTypeValue;
  title: string;
  description: string;
  language: string;
  /** Comma-separated, as typed in the tags input. */
  tags: string;
}

/** Where a field's value came from: typed by the user (locked), the rules ("guess") or the AI ("ai"). */
export type SmartSource = "user" | "guess" | "ai";
export type SmartSources = Partial<Record<keyof SmartValues, SmartSource>>;

export interface SmartState {
  values: SmartValues;
  sources: SmartSources;
}

export const EMPTY_SMART_VALUES: SmartValues = {
  type: "snippet",
  title: "",
  description: "",
  language: "",
  tags: "",
};

const GUESSABLE_FIELDS = ["title", "description", "language", "tags"] as const;

/**
 * Puts a guess into the form. A field the user typed in (or a type the user picked) is never
 * touched; every other field takes the guess, or is emptied when the guess has nothing for it, so
 * an older guess does not stay behind after the pasted text changes. A null guess clears them all.
 * `origin` records who made the guess, for the marker shown next to the field.
 */
export function applyGuess(
  state: SmartState,
  guess: Pick<ItemGuess, "type" | "language" | "title" | "description" | "tags"> | null,
  origin: "guess" | "ai" = "guess",
): SmartState {
  const values = { ...state.values };
  const sources = { ...state.sources };

  if (sources.type !== "user") {
    if (guess) {
      values.type = guess.type;
      sources.type = origin;
    } else {
      delete sources.type;
    }
  }

  const guessed: Record<(typeof GUESSABLE_FIELDS)[number], string> = {
    title: guess?.title ?? "",
    description: guess?.description ?? "",
    language: guess?.language ?? "",
    tags: guess?.tags.join(", ") ?? "",
  };

  for (const field of GUESSABLE_FIELDS) {
    if (sources[field] === "user") continue;
    values[field] = guessed[field];
    if (guessed[field]) {
      sources[field] = origin;
    } else {
      delete sources[field];
    }
  }

  return { values, sources };
}

/** Empties the fields that still hold a guess (the type stays), keeping what the user typed. */
export function clearGuesses(state: SmartState): SmartState {
  const values = { ...state.values };
  const sources = { ...state.sources };

  for (const field of GUESSABLE_FIELDS) {
    if (sources[field] === "guess" || sources[field] === "ai") {
      values[field] = "";
      delete sources[field];
    }
  }
  return { values, sources };
}

// ---------------------------------------------------------------------------
// AI suggestions
// ---------------------------------------------------------------------------

/** What the AI sends back, already checked and cleaned (see `parseSuggestion` in src/lib/ai/suggest.ts). */
export interface AiSuggestion {
  type: NewItemTypeValue;
  title: string;
  description: string;
  /** An empty string when the type has no language. */
  language: string;
  tags: string[];
}

/**
 * Lays the AI's answer over the rules' guess: whatever the AI leaves empty keeps the rules' value,
 * so a blank answer never wipes a good title.
 */
export function mergeSuggestion(
  rules: ItemGuess | null,
  ai: AiSuggestion,
): Pick<ItemGuess, "type" | "language" | "title" | "description" | "tags"> {
  return {
    type: ai.type,
    title: ai.title || rules?.title || null,
    description: ai.description || rules?.description || null,
    // The rules' language only fits when both agree on the type.
    language: ai.language || (rules?.type === ai.type ? rules.language : null) || null,
    tags: ai.tags.length > 0 ? ai.tags : (rules?.tags ?? []),
  };
}
