/**
 * The server's collections with the ones just created in this browser placed first. A created
 * collection the server list already has is skipped, so nothing shows twice once the refresh
 * that follows a create has arrived.
 */
export function mergeCreatedCollections<T extends { id: string }>(server: T[], created: T[]): T[] {
  if (created.length === 0) return server;
  const known = new Set(server.map((collection) => collection.id));
  return [...created.filter((collection) => !known.has(collection.id)), ...server];
}
