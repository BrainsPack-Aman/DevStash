import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { LOGO_BOX, LOGO_LINES, LOGO_VIEW } from "@/lib/logo-mark";

const icon = readFileSync(new URL("../app/icon.svg", import.meta.url), "utf8");

describe("the static tab icon", () => {
  it("draws the same shapes as the logo", () => {
    expect(icon).toContain(`d="${LOGO_BOX}"`);
    expect(icon).toContain(`d="${LOGO_LINES}"`);
    expect(icon).toContain(
      `viewBox="${LOGO_VIEW.x} ${LOGO_VIEW.y} ${LOGO_VIEW.size} ${LOGO_VIEW.size}"`,
    );
  });
});
