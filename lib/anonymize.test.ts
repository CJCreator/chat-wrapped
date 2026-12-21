import { describe, expect, it } from "vitest";
import { applyAnonymization } from "./anonymize";
import type { ChatStatsView } from "./types";

function makeStats(): ChatStatsView {
  const text = "Ravi Kumar said call 99999 11111 or ask Priya";
  return {
    totalMessages: 10,
    messagesBySender: { "Ravi Kumar": 5, "+91 98765 43210": 3, Priya: 2 },
    busiestHour: 9,
    hourlyCounts: new Array(24).fill(0),
    busiestDayOfWeek: 1,
    activeDays: 2,
    longestStreakDays: 1,
    memberCount: 3,
    conversationStarters: { "Ravi Kumar": 1, "+91 98765 43210": 1, Priya: 0 },
    medianReplyTimeSeconds: { "Ravi Kumar": 60, "+91 98765 43210": 0, Priya: 30 },
    topEmojis: [],
    topWords: [],
    laughScores: { "Ravi Kumar": 2, "+91 98765 43210": 1, Priya: 0 },
    longestMessage: { sender: "Priya", text, length: text.length },
    longestSilence: { durationHours: 8, endedBy: "+91 98765 43210", timestamp: new Date(2026, 0, 1) },
    mediaCount: { "Ravi Kumar": 0, "+91 98765 43210": 0, Priya: 1 },
    linkCount: { "Ravi Kumar": 1, "+91 98765 43210": 0, Priya: 0 },
    groupTitle: "Friends",
    rangeLabel: "Jan 1 – Jan 2, 2026",
  };
}

describe("applyAnonymization", () => {
  it("mask renames by message count and scrubs the quoted message", () => {
    const input = makeStats();
    const out = applyAnonymization(input, "mask");
    expect(out.messagesBySender).toEqual({ "Member 1": 5, "Member 2": 3, "Member 3": 2 });
    expect(out.conversationStarters).toEqual({ "Member 1": 1, "Member 2": 1, "Member 3": 0 });
    expect(out.medianReplyTimeSeconds["Member 3"]).toBe(30);
    expect(out.laughScores["Member 1"]).toBe(2);
    expect(out.mediaCount["Member 3"]).toBe(1);
    expect(out.linkCount["Member 1"]).toBe(1);
    expect(out.longestMessage?.sender).toBe("Member 3");
    expect(out.longestSilence?.endedBy).toBe("Member 2");
    expect(out.longestMessage?.text).toBe("Member 1 said call [number] or ask Member 3");
    expect(out.longestMessage?.text).not.toMatch(/99999/);
  });

  it("does not mutate the input", () => {
    const input = makeStats();
    applyAnonymization(input, "mask");
    expect(input).toEqual(makeStats());
  });

  it("off keeps normal names but always masks phone-like names and numbers", () => {
    const out = applyAnonymization(makeStats(), "off");
    expect(Object.keys(out.messagesBySender).sort()).toEqual(["Member 1", "Priya", "Ravi Kumar"]);
    expect(out.longestSilence?.endedBy).toBe("Member 1");
    expect(out.longestMessage?.sender).toBe("Priya");
    expect(out.longestMessage?.text).toBe("Ravi Kumar said call [number] or ask Priya");
  });

  it("first and initials shorten names, still masking phones", () => {
    const first = applyAnonymization(makeStats(), "first");
    expect(Object.keys(first.messagesBySender).sort()).toEqual(["Member 1", "Priya", "Ravi"]);
    expect(first.longestMessage?.text).toBe("Ravi said call [number] or ask Priya");

    const initials = applyAnonymization(makeStats(), "initials");
    expect(Object.keys(initials.messagesBySender).sort()).toEqual(["Member 1", "P", "RK"]);
  });

  it("keeps names unique when two senders would collapse into one", () => {
    const stats = makeStats();
    stats.messagesBySender = { "Ravi Kumar": 5, "Ravi Shah": 3 };
    stats.conversationStarters = { "Ravi Kumar": 1, "Ravi Shah": 2 };
    const out = applyAnonymization(stats, "first");
    expect(out.messagesBySender).toEqual({ Ravi: 5, "Ravi 2": 3 });
    expect(out.conversationStarters).toEqual({ Ravi: 1, "Ravi 2": 2 });
  });

  it("handles stats with no messages", () => {
    const empty = { ...makeStats(), messagesBySender: {}, conversationStarters: {}, medianReplyTimeSeconds: {}, laughScores: {}, mediaCount: {}, linkCount: {}, longestMessage: null, longestSilence: null };
    const out = applyAnonymization(empty, "mask");
    expect(out.longestMessage).toBeNull();
    expect(out.longestSilence).toBeNull();
  });
});
