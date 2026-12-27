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
    people: [],
    awards: { ghost: null, killer: null, mediaHoarder: null, linkDropper: null, mostMentioned: null },
    duo: null,
    months: { counts: [], busiest: null, quietest: null },
    personal: null,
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

  it("never shows the ~ of an unsaved contact, and keeps those people distinct", () => {
    const stats = { ...makeStats(), messagesBySender: { "~\u202fRavi Kumar": 5, "~\u202fPriya": 4, "Ravi Kumar": 3 } };
    const names = (mode: "off" | "first" | "initials") => Object.keys(applyAnonymization(stats, mode).messagesBySender);
    expect(names("off")).toEqual(["Ravi Kumar", "Priya", "Ravi Kumar 2"]);
    expect(names("first")).toEqual(["Ravi", "Priya", "Ravi 2"]);
    expect(names("initials")).toEqual(["RK", "P", "RK 2"]);
  });

  it("skips titles in first mode unless nothing else is left", () => {
    const stats = { ...makeStats(), messagesBySender: { "Dr. Ramesh Iyer": 5, "Mrs Rao": 4, "~ Prof. Sen": 3, Dr: 2, "🔥🔥": 1 } };
    expect(Object.keys(applyAnonymization(stats, "first").messagesBySender)).toEqual(["Ramesh", "Rao", "Sen", "Dr", "🔥🔥"]);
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

  describe("new fields (people, awards, duo, months, personal)", () => {
    const REAL_NAMES = /zubin|rao|neha|iyer|arjun|9876500001/i;

    function makeNewFieldStats(): ChatStatsView {
      return {
        ...makeStats(),
        groupTitle: "Weekend plans",
        messagesBySender: { Priya: 9, "+91 98765 00001": 4 },
        conversationStarters: {},
        medianReplyTimeSeconds: {},
        laughScores: {},
        mediaCount: {},
        linkCount: {},
        longestMessage: null,
        longestSilence: null,
        doubleTextChampion: null,
        replyCounts: null,
        topWords: [],
        // Each real name below appears in exactly one new field and nowhere else.
        people: [
          { id: 0, name: "Priya", messages: 9 },
          { id: 1, name: "+91 98765 00001", messages: 4 },
          { id: 2, name: "Zubin Rao", messages: 3 },
        ],
        awards: {
          ghost: { sender: "+91 98765 00001", ignoredPct: 40, ignored: 4, chances: 10 },
          killer: null,
          mediaHoarder: {
            sender: "Priya",
            count: 7,
            byType: { photo: 4, video: 1, sticker: 1, voice: 1, doc: 0, other: 0 },
          },
          linkDropper: null,
          mostMentioned: { sender: "Neha Iyer", count: 5 },
        },
        duo: { a: "Priya", b: "Arjun", exchanges: 12, sharePct: 60 },
        months: {
          counts: [{ month: "2026-01", count: 5 }, { month: "2026-02", count: 8 }],
          busiest: { month: "2026-02", count: 8 },
          quietest: { month: "2026-01", count: 5 },
        },
        personal: {
          id: 2,
          name: "Zubin Rao",
          messages: 3,
          sharePct: 23,
          rank: 3,
          of: 3,
          medianReplySeconds: 90,
          chatsStarted: 1,
          peakHour: 22,
          favouriteEmoji: { emoji: "😂", count: 6 },
          topWord: { word: "zubin", count: 4 },
          longestMessageLength: 120,
        },
      };
    }

    it("leaks no real name in full mask, wherever the name appears", () => {
      const out = applyAnonymization(makeNewFieldStats(), "mask");
      expect(JSON.stringify(out)).not.toMatch(REAL_NAMES);
      expect(out.personal?.name).toMatch(/^Member \d$/);
      expect(out.awards.mostMentioned?.sender).toMatch(/^Member \d$/);
      expect(out.duo?.b).toMatch(/^Member \d$/);
      expect(out.personal?.topWord).toBeNull();
    });

    it("leaks no phone number in any mode", () => {
      for (const mode of ["off", "first", "initials", "mask"] as const) {
        const out = applyAnonymization(makeNewFieldStats(), mode);
        expect(JSON.stringify(out)).not.toMatch(/98765/);
        expect(out.people[1].name).toMatch(/^Member \d$/);
        expect(out.awards.ghost?.sender).toBe(out.people[1].name);
      }
    });

    it("names the same member the same way in every field", () => {
      for (const mode of ["off", "first", "initials", "mask"] as const) {
        const out = applyAnonymization(makeNewFieldStats(), mode);
        expect(out.personal?.name).toBe(out.people[2].name);
        expect(out.awards.mediaHoarder?.sender).toBe(out.people[0].name);
        expect(out.duo?.a).toBe(out.people[0].name);
      }
    });

    it("first shortens Zubin Rao to Zubin in people and personal, and drops his name as top word", () => {
      const out = applyAnonymization(makeNewFieldStats(), "first");
      expect(out.people[2]).toEqual({ id: 2, name: "Zubin", messages: 3 });
      expect(out.personal?.name).toBe("Zubin");
      expect(out.personal?.topWord).toBeNull();
      expect(out.duo?.b).toBe("Arjun");
      expect(out.awards.mostMentioned?.sender).toBe("Neha");
    });

    it("initials uses initials everywhere", () => {
      const out = applyAnonymization(makeNewFieldStats(), "initials");
      expect(out.personal?.name).toBe("ZR");
      expect(out.awards.mostMentioned?.sender).toBe("NI");
      expect(out.duo?.b).toBe("A");
      expect(out.personal?.topWord).toBeNull();
    });

    it("off keeps names, top word and every number as is", () => {
      const input = makeNewFieldStats();
      const out = applyAnonymization(input, "off");
      expect(out.personal?.name).toBe("Zubin Rao");
      expect(out.personal?.topWord).toEqual({ word: "zubin", count: 4 });
      expect(out.personal?.favouriteEmoji).toEqual({ emoji: "😂", count: 6 });
      expect(out.awards.mediaHoarder?.byType).toEqual(input.awards.mediaHoarder?.byType);
      expect(out.duo).toEqual(input.duo);
      expect(out.months).toEqual(input.months);
      expect(out.people.map((p) => p.id)).toEqual([0, 1, 2]);
      expect(out.personal?.id).toBe(2);
    });

    it("keeps an ordinary top word and the favourite emoji in first and mask", () => {
      const input = makeNewFieldStats();
      input.personal = { ...input.personal!, topWord: { word: "dinner", count: 4 } };
      const first = applyAnonymization(input, "first");
      expect(first.personal?.topWord).toEqual({ word: "dinner", count: 4 });
      expect(first.personal?.favouriteEmoji).toEqual({ emoji: "😂", count: 6 });
      const mask = applyAnonymization(input, "mask");
      expect(mask.personal?.topWord).toBeNull();
      expect(mask.personal?.favouriteEmoji).toEqual({ emoji: "😂", count: 6 });
    });

    it("keeps a null personal and null awards as null", () => {
      const out = applyAnonymization(makeStats(), "mask");
      expect(out.personal).toBeNull();
      expect(out.duo).toBeNull();
      expect(out.awards).toEqual({ ghost: null, killer: null, mediaHoarder: null, linkDropper: null, mostMentioned: null });
    });

    it("does not mutate the new fields of the input", () => {
      const input = makeNewFieldStats();
      applyAnonymization(input, "mask");
      expect(input).toEqual(makeNewFieldStats());
    });

    it("fails if a name-bearing top-level field passes through untouched", () => {
      const input = makeNewFieldStats();
      const out = applyAnonymization(input, "mask") as unknown as Record<string, unknown>;
      const inRecord = input as unknown as Record<string, unknown>;
      const untouched = Object.keys(inRecord).filter(
        (k) => REAL_NAMES.test(JSON.stringify(inRecord[k])) && JSON.stringify(out[k]) === JSON.stringify(inRecord[k]),
      );
      expect(untouched).toEqual([]);
    });
  });

  it("does not treat honorifics as name parts: Rohan Bhai keeps 'bhai' in words and text", () => {
    const text = "bhai chal, Rohan Bhai is here";
    const stats: ChatStatsView = {
      ...makeStats(),
      messagesBySender: { "Rohan Bhai": 5, Priya: 3 },
      conversationStarters: {},
      medianReplyTimeSeconds: {},
      laughScores: {},
      mediaCount: {},
      linkCount: {},
      longestSilence: null,
      longestMessage: { sender: "Priya", text, length: text.length },
      topWords: [{ word: "bhai", count: 8 }, { word: "rohan", count: 3 }],
    };
    const out = applyAnonymization(stats, "first");
    expect(out.topWords).toEqual([{ word: "bhai", count: 8 }]);
    expect(out.longestMessage?.text).toBe("bhai chal, Rohan is here");
  });

  it("handles stats with no messages", () => {
    const empty = { ...makeStats(), messagesBySender: {}, conversationStarters: {}, medianReplyTimeSeconds: {}, laughScores: {}, mediaCount: {}, linkCount: {}, longestMessage: null, longestSilence: null };
    const out = applyAnonymization(empty, "mask");
    expect(out.longestMessage).toBeNull();
    expect(out.longestSilence).toBeNull();
  });
});
