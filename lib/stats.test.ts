import { describe, expect, it } from "vitest";
import { computeStats } from "./stats";
import type { ChatMessage } from "./types";

type Row = [day: number, time: string, sender: string, content: string, flag?: "media" | "link" | "system"];

// 50 real messages on Mar 1, 2, 3, 5, 6 and 10 of 2026 (local time), plus 2 system lines that must be ignored.
const ROWS: Row[] = [
  [1, "09:00", "Asha", "good morning everyone"],
  [1, "09:05", "Ben", "morning haha 😂"],
  [1, "09:06", "Chen", "hello"],
  [1, "09:30", "Asha", "lunch plan today"],
  [1, "09:31", "Ben", "lol sure 😂😂"],
  [1, "20:00", "Asha", "dinner tonight"],
  [1, "20:10", "Chen", "<Media omitted>", "media"],
  [1, "20:12", "Ben", "https://example.com/menu", "link"],
  [2, "10:00", "Ben", "project update"],
  [2, "10:10", "Asha", "project looks good"],
  [2, "10:11", "Asha", "call me 9876543210 later"],
  [2, "10:30", "Chen", "ok"],
  [2, "10:31", "Ben", "hahaha 😭"],
  [2, "15:00", "Chen", "weekend trip plan"],
  [2, "15:05", "Asha", "trip budget"],
  [2, "15:06", "Ben", "🤣🤣🤣"],
  [2, "22:00", "Chen", "night all"],
  [3, "08:00", "Asha", "good morning"],
  [3, "08:03", "Ben", "morning"],
  [3, "08:04", "Asha", "lol"],
  [3, "12:00", "Ben", "lunch break"],
  [3, "12:01", "Chen", "😂"],
  [3, "12:02", "Ben", "💀"],
  [3, "12:03", "Chen", "dead 💀"],
  [3, "18:00", "Asha", "https://news.site/a", "link"],
  [3, "18:10", "Ben", "what a story, really long message about the story we read today"],
  [3, "18:20", "Chen", "yes"],
  [5, "09:00", "Ben", "good morning team"],
  [5, "09:10", "Asha", "morning"],
  [5, "09:15", "Chen", "morning all"],
  [5, "09:16", "Asha", "<Media omitted>", "media"],
  [5, "14:00", "Ben", "meeting at two"],
  [5, "14:30", "Chen", "ok ok"],
  [5, "14:31", "Asha", "sure"],
  [6, "11:00", "Chen", "friday vibes"],
  [6, "11:05", "Ben", "haha 😂"],
  [6, "11:06", "Asha", "😂"],
  [6, "11:30", "Chen", "ok"],
  [6, "17:00", "Asha", "dinner?"],
  [6, "17:03", "Ben", "yes"],
  [6, "17:04", "Chen", "yes"],
  [10, "21:00", "Asha", "long time no talk"],
  [10, "21:05", "Ben", "hey"],
  [10, "21:06", "Chen", "hey"],
  [10, "21:10", "Asha", "all good"],
  [10, "21:11", "Ben", "yes"],
  [10, "21:12", "Asha", "bye"],
  [10, "21:13", "Chen", "bye"],
  [10, "21:14", "Ben", "bye"],
  [10, "22:00", "Asha", "bye"],
  [3, "03:00", "Asha", "Asha joined using this group's invite link", "system"],
  [10, "12:00", "Ben", "You deleted this message", "system"],
];

function build(rows: Row[], month = 3, year = 2026): ChatMessage[] {
  return rows.map(([day, time, sender, content, flag], i) => {
    const [h, m] = time.split(":").map(Number);
    return {
      id: String(i),
      timestamp: new Date(year, month - 1, day, h, m),
      sender,
      content,
      isSystemMessage: flag === "system",
      isMediaOmitted: flag === "media",
      containsLink: flag === "link",
    };
  });
}

const fixture = build(ROWS);
const stats = computeStats(fixture, "all-time");

describe("computeStats on the 50-message fixture", () => {
  it("counts messages and excludes system lines", () => {
    expect(stats.totalMessages).toBe(50);
    expect(stats.messagesBySender).toEqual({ Asha: 18, Ben: 17, Chen: 15 });
    expect(stats.memberCount).toBe(3);
  });

  it("finds the busiest hour and weekday", () => {
    expect(stats.hourlyCounts).toHaveLength(24);
    expect(stats.hourlyCounts[9]).toBe(9);
    expect(stats.hourlyCounts[21]).toBe(8);
    expect(stats.hourlyCounts.reduce((a, b) => a + b, 0)).toBe(50);
    expect(stats.busiestHour).toBe(9);
    expect(stats.busiestDayOfWeek).toBe(2); // Tuesday: Mar 3 (10) + Mar 10 (9)
  });

  it("counts active days and the longest streak", () => {
    expect(stats.activeDays).toBe(6);
    expect(stats.longestStreakDays).toBe(3);
  });

  it("counts conversation starters after 6-hour gaps", () => {
    expect(stats.conversationStarters).toEqual({ Asha: 4, Ben: 2, Chen: 2 });
  });

  it("computes median reply times between 2 minutes and 12 hours", () => {
    expect(stats.medianReplyTimeSeconds.Asha).toBe(2100);
    expect(stats.medianReplyTimeSeconds.Ben).toBe(300);
    expect(stats.medianReplyTimeSeconds.Chen).toBe(1290);
  });

  it("counts emojis and laughs", () => {
    expect(stats.topEmojis[0]).toEqual({ emoji: "😂", count: 6 });
    expect(stats.topEmojis.map((e) => e.emoji)).toEqual(["😂", "🤣", "💀", "😭"]);
    expect(stats.laughScores).toEqual({ Asha: 2, Ben: 13, Chen: 2 });
  });

  it("ranks words without short words, links or numbers", () => {
    expect(stats.topWords[0]).toEqual({ word: "morning", count: 7 });
    for (const { word } of stats.topWords) {
      expect(word.length).toBeGreaterThanOrEqual(3);
      expect(word).not.toMatch(/\d|http/);
    }
  });

  it("finds the longest message, media and links", () => {
    const text = "what a story, really long message about the story we read today";
    expect(stats.longestMessage).toEqual({ sender: "Ben", text, length: text.length });
    expect(stats.mediaCount).toEqual({ Asha: 1, Ben: 0, Chen: 1 });
    expect(stats.linkCount).toEqual({ Asha: 1, Ben: 1, Chen: 0 });
  });

  it("finds the longest silence", () => {
    // Mar 6 17:04 -> Mar 10 21:00 = 99h 56m
    expect(stats.longestSilence?.endedBy).toBe("Asha");
    expect(stats.longestSilence?.durationHours).toBeCloseTo(99 + 56 / 60, 6);
    expect(stats.longestSilence?.timestamp).toEqual(new Date(2026, 2, 10, 21, 0));
  });

  it("labels the range and leaves the title for the worker", () => {
    expect(stats.rangeLabel).toBe("Mar 1 – Mar 10, 2026");
    expect(stats.groupTitle).toBe("");
  });
});

describe("computeStats edge cases", () => {
  it("latest-year keeps the 365 days ending at the last message", () => {
    const msgs = [
      ...build([[10, "23:59", "Asha", "too old"]], 3, 2025),
      ...build([[11, "00:00", "Asha", "just inside"]], 3, 2025),
      ...build([[10, "12:00", "Ben", "the end"]], 3, 2026),
    ];
    expect(computeStats(msgs, "latest-year").totalMessages).toBe(2);
    expect(computeStats(msgs, "all-time").totalMessages).toBe(3);
    expect(computeStats(msgs, "latest-year").rangeLabel).toBe("Mar 11, 2025 – Mar 10, 2026");
  });

  it("does not crash on an empty chat", () => {
    for (const range of ["latest-year", "all-time"] as const) {
      const s = computeStats([], range);
      expect(s.totalMessages).toBe(0);
      expect(s.messagesBySender).toEqual({});
      expect(s.hourlyCounts).toEqual(new Array(24).fill(0));
      expect(s.longestMessage).toBeNull();
      expect(s.longestSilence).toBeNull();
      expect(s.topEmojis).toEqual([]);
      expect(s.longestStreakDays).toBe(0);
      expect(s.memberCount).toBe(0);
    }
  });

  it("does not crash when there are only system messages", () => {
    const s = computeStats(build([[1, "10:00", "Asha", "joined", "system"]]), "latest-year");
    expect(s.totalMessages).toBe(0);
    expect(s.longestMessage).toBeNull();
  });

  it("handles a one-person chat", () => {
    const s = computeStats(build([[1, "10:00", "Asha", "hello there"]]), "all-time");
    expect(s.totalMessages).toBe(1);
    expect(s.memberCount).toBe(1);
    expect(s.longestSilence).toBeNull();
    expect(s.medianReplyTimeSeconds).toEqual({ Asha: 0 });
    expect(s.longestStreakDays).toBe(1);
  });
});
