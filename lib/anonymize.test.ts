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
    weekHourCounts: Array.from({ length: 7 }, () => new Array<number>(24).fill(0)),
    personality: null,
    doubleTextChampion: null,
    replyCounts: null,
  };
}

describe("applyAnonymization", () => {
  it("mask renames by message count and hides the quoted message", () => {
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
    expect(out.longestMessage?.text).toBe("Hidden while names are masked.");
    expect(out.longestMessage?.length).toBe(input.longestMessage?.length);
  });

  it("mask drops free text so a name that is not a sender cannot survive", () => {
    const text = "Ravi Kumar said hi to Neha";
    const stats: ChatStatsView = {
      ...makeStats(),
      messagesBySender: { "Ravi Kumar": 5, Asha: 3 },
      conversationStarters: {},
      medianReplyTimeSeconds: {},
      laughScores: {},
      mediaCount: {},
      linkCount: {},
      longestSilence: null,
      longestMessage: { sender: "Asha", text, length: text.length },
      topWords: [
        { word: "neha", count: 9 },
        { word: "dinner", count: 4 },
      ],
    };
    const out = applyAnonymization(stats, "mask");
    expect(out.topWords).toEqual([]);
    expect(out.longestMessage).toEqual({
      sender: "Member 2",
      text: "Hidden while names are masked.",
      length: text.length,
    });
    expect(JSON.stringify(out)).not.toMatch(/neha|ravi|kumar|asha/i);
  });

  it("other modes still show top words and the name-replaced text", () => {
    const text = "Ravi Kumar said hi to Neha";
    const stats: ChatStatsView = {
      ...makeStats(),
      messagesBySender: { "Ravi Kumar": 5, Asha: 3 },
      conversationStarters: {},
      medianReplyTimeSeconds: {},
      laughScores: {},
      mediaCount: {},
      linkCount: {},
      longestSilence: null,
      longestMessage: { sender: "Asha", text, length: text.length },
      topWords: [
        { word: "neha", count: 9 },
        { word: "kumar", count: 7 },
        { word: "dinner", count: 4 },
      ],
    };
    const expected = {
      off: ["Ravi Kumar said hi to Neha", [{ word: "neha", count: 9 }, { word: "kumar", count: 7 }, { word: "dinner", count: 4 }]],
      first: ["Ravi said hi to Neha", [{ word: "neha", count: 9 }, { word: "dinner", count: 4 }]],
      initials: ["RK said hi to Neha", [{ word: "neha", count: 9 }, { word: "dinner", count: 4 }]],
    } as const;
    for (const mode of ["off", "first", "initials"] as const) {
      const out = applyAnonymization(stats, mode);
      expect(out.longestMessage?.text).toBe(expected[mode][0]);
      expect(out.topWords).toEqual(expected[mode][1]);
    }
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

  it("hides every name, number and link in full mask", () => {
    const text =
      "ravi RAVI Kumar 98765.43210 ९८७६५४३२१० https://example.com/p/12345678 wa.me/919876543210 and प्रिया";
    const stats: ChatStatsView = {
      ...makeStats(),
      messagesBySender: { "Ravi Kumar": 5, "~ +91 98765 22222": 4, Priya: 3, प्रिया: 2 },
      conversationStarters: { "Ravi Kumar": 1 },
      medianReplyTimeSeconds: {},
      laughScores: {},
      mediaCount: {},
      linkCount: {},
      groupTitle: "+91 98765 43210",
      longestMessage: { sender: "Ravi Kumar", text, length: text.length },
      longestSilence: { durationHours: 8, endedBy: "~ +91 98765 22222", timestamp: new Date(2026, 0, 1) },
      topWords: [
        { word: "ravi", count: 9 },
        { word: "dinner", count: 4 },
      ],
      doubleTextChampion: { sender: "प्रिया", run: 5 },
      replyCounts: { "Ravi Kumar": 3, "~ +91 98765 22222": 2, Priya: 1 },
    };
    const out = applyAnonymization(stats, "mask");
    const json = JSON.stringify(out);
    expect(json).not.toMatch(/ravi|kumar|priya|प्रिया/i);
    expect(json).not.toMatch(/\p{Nd}{7,}/u);
    expect(json).not.toMatch(/wa\.me/);
    expect(out.groupTitle).toBe("Our group chat");
    expect(out.topWords).toEqual([]);
    expect(out.longestMessage?.text).toBe("Hidden while names are masked.");
    expect(out.doubleTextChampion?.sender).toMatch(/^Member \d$/);
    expect(Object.keys(out.replyCounts ?? {}).every((k) => k.startsWith("Member "))).toBe(true);
  });

  it("keeps ordinary links when names are shown but masks phone links", () => {
    const text = "see https://example.com/p/12345678, wa.me/919876543210 and tel:+919876543210";
    const stats: ChatStatsView = {
      ...makeStats(),
      messagesBySender: { "Ravi Kumar": 5, "~ +91 98765 22222": 3 },
      longestMessage: { sender: "Ravi Kumar", text, length: text.length },
    };
    const out = applyAnonymization(stats, "off");
    expect(out.longestMessage?.text).toBe("see https://example.com/p/12345678, [link] and [link]");
    expect(Object.keys(out.messagesBySender).sort()).toEqual(["Member 1", "Ravi Kumar"]);
  });

  it("scrubs names in text and title in first mode, case-insensitively", () => {
    const text = "RAVI and kumar met Priya";
    const stats: ChatStatsView = {
      ...makeStats(),
      groupTitle: "Ravi Kumar's gang",
      longestMessage: { sender: "Ravi Kumar", text, length: text.length },
      topWords: [{ word: "kumar", count: 3 }, { word: "chai", count: 2 }],
    };
    const out = applyAnonymization(stats, "first");
    expect(out.longestMessage?.text).toBe("Ravi and Ravi met Priya");
    expect(out.groupTitle).toBe("Ravi's gang");
    expect(out.topWords).toEqual([{ word: "chai", count: 2 }]);
  });

  it("replaces a name part shared by two senders with [name]", () => {
    const text = "Shah said hi";
    const stats: ChatStatsView = {
      ...makeStats(),
      messagesBySender: { "Ravi Shah": 5, "Meera Shah": 3 },
      conversationStarters: {},
      medianReplyTimeSeconds: {},
      laughScores: {},
      mediaCount: {},
      linkCount: {},
      longestSilence: null,
      longestMessage: { sender: "Ravi Shah", text, length: text.length },
    };
    expect(applyAnonymization(stats, "first").longestMessage?.text).toBe("[name] said hi");
  });

  it("falls back to a neutral title when nothing readable is left", () => {
    const out = applyAnonymization({ ...makeStats(), groupTitle: "+91 98765 43210" }, "off");
    expect(out.groupTitle).toBe("Our chat");
    expect(applyAnonymization({ ...makeStats(), memberCount: 2 }, "mask").groupTitle).toBe("Our chat");
  });

  it("numbers 2,000 senders with the same first name quickly", () => {
    const senders = Array.from({ length: 2000 }, (_, i) => `Ravi S${i}`);
    const stats: ChatStatsView = {
      ...makeStats(),
      messagesBySender: Object.fromEntries(senders.map((s, i) => [s, 5000 - i])),
      conversationStarters: {},
      medianReplyTimeSeconds: {},
      laughScores: {},
      mediaCount: {},
      linkCount: {},
      longestSilence: null,
      longestMessage: { sender: "Ravi S1", text: "Ravi S1 and Ravi S1999", length: 22 },
    };
    const start = performance.now();
    const out = applyAnonymization(stats, "first");
    expect(performance.now() - start).toBeLessThan(200);
    expect(new Set(Object.keys(out.messagesBySender)).size).toBe(2000);
  });

  it("handles stats with no messages", () => {
    const empty = { ...makeStats(), messagesBySender: {}, conversationStarters: {}, medianReplyTimeSeconds: {}, laughScores: {}, mediaCount: {}, linkCount: {}, longestMessage: null, longestSilence: null };
    const out = applyAnonymization(empty, "mask");
    expect(out.longestMessage).toBeNull();
    expect(out.longestSilence).toBeNull();
  });
});
