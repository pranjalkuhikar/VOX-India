import { describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { Notification } from "./notification.model";

describe("notification model", () => {
  it("requires a recipient, type, title and message", async () => {
    const notification = new Notification({});
    await expect(notification.validate()).rejects.toThrow();
  });

  it("rejects unsupported notification types", async () => {
    const notification = new Notification({
      recipient: new mongoose.Types.ObjectId(),
      type: "made_up",
      title: "Hello",
      message: "World",
    });
    await expect(notification.validate()).rejects.toThrow();
  });

  it("defaults notifications to unread", () => {
    const notification = new Notification({
      recipient: new mongoose.Types.ObjectId(),
      type: "quotation_sent",
      title: "Quotation sent",
      message: "A quotation was sent.",
    });
    expect(notification.readAt).toBeNull();
  });
});
