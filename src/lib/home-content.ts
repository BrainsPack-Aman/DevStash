import type { HomeImageName } from "@/lib/home-images";
import { THEMES } from "@/lib/theme";

import { SYSTEM_ITEM_TYPES, type SystemItemType } from "../../prisma/seed-data";

export const ITEM_TYPES = SYSTEM_ITEM_TYPES;

export const NAV_LINKS = [
  { href: "#features", label: "Features" },
  { href: "#types", label: "Item types" },
  { href: "#how", label: "How it works" },
];

// The hero's headlines, in the order they are typed.
export const HEADLINES = [
  "Code scattered everywhere? Stash it.",
  "Stash it. Find it.",
  "Never lose a snippet.",
  "Less hunting. More building.",
];

export interface SampleCard {
  type: SystemItemType;
  title: string;
  preview: string;
}

function getItemType(slug: string): SystemItemType {
  const type = SYSTEM_ITEM_TYPES.find((candidate) => candidate.slug === slug);
  if (!type) throw new Error(`Unknown item type: ${slug}`);
  return type;
}

const sample = (slug: string, title: string, preview: string): SampleCard => ({
  type: getItemType(slug),
  title,
  preview,
});

// Made-up items that float around the hero image.
export const SAMPLE_CARDS: SampleCard[] = [
  sample("snippets", "useDebounce hook", "const value = useDebounce(q)"),
  sample("prompts", "Code review prompt", "Review this diff for bugs"),
  sample("commands", "Undo last commit", "git reset --soft HEAD~1"),
  sample("links", "Tailwind docs", "tailwindcss.com/docs"),
];

export interface FeatureBlock {
  image: HomeImageName;
  title: string;
  text: string;
  // What isn't built yet.
  comingSoon?: string;
}

export const FEATURE_BLOCKS: FeatureBlock[] = [
  {
    image: "snippets",
    title: "Your best code, one glance away",
    text: "Snippets and terminal commands keep their language and tags, right next to the collections they belong to.",
    comingSoon: "adding your own",
  },
  {
    image: "prompts",
    title: "Prompts worth keeping",
    text: "Give the prompts that work a home of their own, instead of losing them in old chats.",
    comingSoon: "AI tags, summaries and sharper prompts",
  },
  {
    image: "collections",
    title: "Group it your way",
    text: "A collection holds any type of item, and its card shows at a glance what is inside.",
    comingSoon: "creating collections and pinning",
  },
  {
    image: "themes",
    title: "Make it feel like yours",
    text: `${THEMES.length} themes with their own colors and fonts, each in light and dark. Pick one from the palette button above.`,
  },
];

export const TYPE_SECTION_TEXT =
  "Everything a developer collects, sorted by what it is and colored so you can spot it.";

interface TypeDetail {
  description: string;
  comingSoon?: boolean;
}

// Keyed by item type slug.
export const TYPE_DETAILS: Record<string, TypeDetail> = {
  snippets: { description: "Hooks, helpers and patterns you write once and reuse." },
  prompts: { description: "The AI prompts and system messages that get good answers." },
  notes: { description: "Decisions, checklists and things you had to learn the hard way." },
  commands: { description: "Terminal one-liners you would otherwise dig out of history." },
  links: { description: "Docs, tools and articles, without the bookmark pile." },
  files: { description: "Context files and documents next to the code they explain.", comingSoon: true },
  images: { description: "Screenshots and diagrams, ready when you need them.", comingSoon: true },
};

export interface Step {
  title: string;
  text: string;
  comingSoon?: string;
}

export const STEPS: Step[] = [
  {
    title: "Save it",
    text: "Drop a snippet, prompt, command, note or link into your stash the moment you find it.",
    comingSoon: "adding items and uploading files",
  },
  {
    title: "Organize it",
    text: "Put it in as many collections as make sense, tag it, and keep your favorites close.",
    comingSoon: "editing collections, tags and favorites",
  },
  {
    title: "Find it",
    text: "Browse your collections and recent items from one dashboard.",
    comingSoon: "search by content, title, tag and type",
  },
  {
    title: "Reuse it",
    text: "Take it straight back into your project, and keep your knowledge portable.",
    comingSoon: "one-click copy and export",
  },
];
