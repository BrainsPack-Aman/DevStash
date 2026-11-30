import { describe, expect, it, vi } from "vitest";

import { cacheLastIcon } from "@/lib/icon-cache";

const fakeDraw = () => vi.fn((tile: string, mark: string) => `${tile}/${mark}`);

describe("cacheLastIcon", () => {
  it("draws once while the colors stay the same", () => {
    const draw = fakeDraw();
    const getIcon = cacheLastIcon(draw);

    expect(getIcon("lime", "black")).toBe("lime/black");
    expect(getIcon("lime", "black")).toBe("lime/black");
    expect(draw).toHaveBeenCalledTimes(1);
  });

  it("draws again when either color changes", () => {
    const draw = fakeDraw();
    const getIcon = cacheLastIcon(draw);

    getIcon("lime", "black");
    expect(getIcon("blue", "black")).toBe("blue/black");
    expect(getIcon("blue", "white")).toBe("blue/white");
    expect(draw).toHaveBeenCalledTimes(3);
  });

  it("retries after a failed drawing", () => {
    const draw = vi.fn<() => string | null>().mockReturnValueOnce(null).mockReturnValue("icon");
    const getIcon = cacheLastIcon(draw);

    expect(getIcon("lime", "black")).toBeNull();
    expect(getIcon("lime", "black")).toBe("icon");
    expect(draw).toHaveBeenCalledTimes(2);
  });
});
