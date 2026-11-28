interface WelcomeCounts {
  totalItems: number;
  totalCollections: number;
}

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

// The dashboard heading's messages, in the order they are typed. A count line is
// left out when its count is 0 or not loaded yet.
export function getWelcomeMessages(firstName: string, counts?: WelcomeCounts): string[] {
  const { totalItems = 0, totalCollections = 0 } = counts ?? {};

  return [
    `Welcome back, ${firstName}`,
    "Ready to ship something?",
    totalItems > 0 ? `${plural(totalItems, "item")} stashed` : null,
    "What will you stash today?",
    totalCollections > 0 ? `${plural(totalCollections, "collection")} and counting` : null,
    "Never lose a snippet again",
    `Happy coding, ${firstName}`,
  ].filter((message): message is string => message !== null);
}
