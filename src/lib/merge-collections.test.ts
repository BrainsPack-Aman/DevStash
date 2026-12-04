import { describe, expect, it } from "vitest";

import { mergeCreatedCollections } from "@/lib/merge-collections";

const a = { id: "a" };
const b = { id: "b" };
const c = { id: "c" };

describe("mergeCreatedCollections", () => {
  it("returns the server list as it is when nothing was created", () => {
    const server = [a, b];
    expect(mergeCreatedCollections(server, [])).toBe(server);
  });

  it("puts created collections first", () => {
    expect(mergeCreatedCollections([a, b], [c])).toEqual([c, a, b]);
  });

  it("skips a created collection the server list already has", () => {
    expect(mergeCreatedCollections([c, a], [c])).toEqual([c, a]);
  });

  it("keeps the newest created collection first", () => {
    const newer = { id: "n2" };
    const older = { id: "n1" };
    expect(mergeCreatedCollections([a], [newer, older])).toEqual([newer, older, a]);
  });
});
