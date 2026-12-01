// Array.from keeps characters outside the basic plane (such as emoji) whole.
const firstCharacter = (text: string) => Array.from(text)[0] ?? "";

/**
 * Initials for an avatar: the first letters of the first and last words of the
 * name ("Brad Traversy" → "BT"). Without a name, the first letter of the email.
 */
export function getInitials(name: string | null | undefined, email = ""): string {
  const words = (name ?? "").split(/\s+/).filter(Boolean);
  const letters =
    words.length > 1
      ? firstCharacter(words[0]) + firstCharacter(words[words.length - 1])
      : firstCharacter(words[0] ?? email);
  return letters.toUpperCase() || "?";
}
