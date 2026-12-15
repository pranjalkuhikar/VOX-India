import { describe, expect, it } from "vitest";
import { buildFollowUpReminderKey } from "./follow-up-reminder.service";

describe("follow-up reminder key", () => {
  it("creates a stable key for the same lead and scheduled date", () => {
    const dueAt = new Date("2026-12-15T10:30:00.000Z");
    expect(buildFollowUpReminderKey("lead-123", dueAt))
      .toBe("follow-up:lead-123:2026-12-15T10:30:00.000Z");
    expect(buildFollowUpReminderKey("lead-123", dueAt))
      .toBe(buildFollowUpReminderKey("lead-123", new Date(dueAt)));
  });

  it("creates a different key when the follow-up is rescheduled", () => {
    expect(buildFollowUpReminderKey("lead-123", new Date("2026-12-15T10:30:00.000Z")))
      .not.toBe(buildFollowUpReminderKey("lead-123", new Date("2026-12-16T10:30:00.000Z")));
  });

  it("keeps reminders separate for different leads", () => {
    const dueAt = new Date("2026-12-15T10:30:00.000Z");
    expect(buildFollowUpReminderKey("lead-123", dueAt))
      .not.toBe(buildFollowUpReminderKey("lead-456", dueAt));
  });
});
