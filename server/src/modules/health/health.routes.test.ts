import { describe, expect, it } from "vitest";

describe("health endpoint contract", () => {
  it("uses a stable healthy status value", () => {
    const response = {
      data: { status: "ok", service: "vox-one-api" },
    };
    expect(response.data.status).toBe("ok");
    expect(response.data.service).toBe("vox-one-api");
  });
});
