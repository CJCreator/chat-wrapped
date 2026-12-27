import { describe, expect, it } from "vitest";
import { parseChat } from "./parse";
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
      mediaType: flag === "media" ? "other" : null,
      mentions: [],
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
    // Gaps of 6 h or more, and who broke them: Mar 1 20:00 Asha, Mar 2 10:00 Ben, Mar 2 22:00 Chen,
    // Mar 3 08:00 Asha, Mar 5 09:00 Ben, Mar 6 11:00 Chen, Mar 10 21:00 Asha.
    // The chat's very first message (Asha, Mar 1 09:00) is not a revival, so Asha is 3 (was 4).
    expect(stats.conversationStarters).toEqual({ Asha: 3, Ben: 2, Chen: 2 });
  });

  it("computes median reply times between 2 minutes and 12 hours", () => {
    // Each sender has at least 3 qualifying replies (Asha 10, Ben 9, Chen 8), so nobody is left out.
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

  it("fills the new fields", () => {
    // Switches within 12 h: Asha 15, Ben 15, Chen 14 (qualifying replies 10 / 9 / 8, plus 5 / 6 / 6 under 2 minutes).
    expect(stats.replyCounts).toEqual({ Asha: 15, Ben: 15, Chen: 14 });
    expect(stats.doubleTextChampion).toBeNull(); // longest run is 2
    expect(stats.personality).toBeNull(); // under 200 messages
    expect(stats.topWords.length).toBeLessThanOrEqual(10);
  });

  it("keeps weekHourCounts in step with hourlyCounts", () => {
    expect(stats.weekHourCounts).toHaveLength(7);
    for (let h = 0; h < 24; h++) {
      expect(stats.weekHourCounts.reduce((sum, row) => sum + row[h], 0)).toBe(stats.hourlyCounts[h]);
    }
  });

  it("labels the range and leaves the title for the worker", () => {
    expect(stats.rangeLabel).toBe("Mar 1 – Mar 10, 2026");
    expect(stats.groupTitle).toBe("");
  });
});

const at = (y: number, mo: number, d: number, h: number, mi: number, sender: string, content: string, media = false): ChatMessage => ({
  id: `${y}-${mo}-${d}-${h}-${mi}-${sender}-${content.length}`,
  timestamp: new Date(y, mo - 1, d, h, mi),
  sender,
  content,
  isSystemMessage: false,
  isMediaOmitted: media,
  containsLink: false,
  mediaType: media ? "other" : null,
  mentions: [],
});

describe("computeStats fixes", () => {
  it("handles a sparse chat without fake winners", () => {
    const s = computeStats([at(2026, 3, 1, 9, 0, "Asha", "hi there"), at(2026, 3, 1, 9, 1, "Ben", "hello")], "all-time");
    expect(s.conversationStarters).toEqual({ Asha: 0, Ben: 0 });
    expect(s.medianReplyTimeSeconds).toEqual({});
    expect(s.longestSilence).toBeNull();
    expect(s.personality).toBeNull();
    expect(s.doubleTextChampion).toBeNull();
    expect(s.replyCounts).toEqual({ Asha: 0, Ben: 1 });
  });

  it("never picks a media line as the longest message", () => {
    const s = computeStats(
      [at(2026, 3, 1, 9, 0, "Asha", "short"), at(2026, 3, 1, 9, 5, "Ben", "IMG-0001.jpg (file attached) with a very long caption", true)],
      "all-time",
    );
    expect(s.longestMessage).toEqual({ sender: "Asha", text: "short", length: 5 });
  });

  it("measures the longest message in graphemes", () => {
    const family = "👨‍👩‍👧‍👦";
    const s = computeStats([at(2026, 3, 1, 9, 0, "Asha", family.repeat(3))], "all-time");
    expect(s.longestMessage?.length).toBe(3);
  });

  it("counts flags, keycaps and ZWJ emoji, but not plain symbols", () => {
    const s = computeStats([at(2026, 3, 1, 9, 0, "Asha", "🇮🇳 🇮🇳 1️⃣ 👩‍💻 ❤️ © ® ™ 1 #")], "all-time");
    const counts = Object.fromEntries(s.topEmojis.map((e) => [e.emoji, e.count]));
    expect(counts).toEqual({ "🇮🇳": 2, "1️⃣": 1, "👩‍💻": 1, "❤️": 1 });
  });

  it("splits a double-text run across a gap longer than 6 hours", () => {
    const run = (hours: number[]) =>
      computeStats([...hours.map((h) => at(2026, 3, 1, h, 0, "Asha", "msg")), at(2026, 3, 2, 23, 0, "Ben", "ok")], "all-time")
        .doubleTextChampion;
    expect(run([9, 10, 11, 12])).toEqual({ sender: "Asha", run: 4 });
    expect(run([9, 10, 17, 18])).toBeNull(); // 10:00 to 17:00 is 7 h, so the runs are 2 and 2
  });

  it("gives the double-text crown to the earlier run on a tie", () => {
    const msgs = [
      at(2026, 3, 1, 9, 0, "Ben", "a"),
      at(2026, 3, 1, 9, 1, "Ben", "b"),
      at(2026, 3, 1, 9, 2, "Ben", "c"),
      at(2026, 3, 1, 10, 0, "Asha", "x"),
      at(2026, 3, 1, 10, 1, "Asha", "y"),
      at(2026, 3, 1, 10, 2, "Asha", "z"),
    ];
    expect(computeStats(msgs, "all-time").doubleTextChampion).toEqual({ sender: "Ben", run: 3 });
  });

  it("sets a personality only from 200 messages", () => {
    const make = (n: number) =>
      Array.from({ length: n }, (_, i) => at(2026, 3, 1 + (i % 3), 23, i % 60, i % 2 ? "Asha" : "Ben", "late night"));
    expect(computeStats(make(199), "all-time").personality).toBeNull();
    expect(computeStats(make(200), "all-time").personality).toBe("night-owls");
  });

  it("picks the other personalities in order", () => {
    const text = (hour: number, days: number, n = 200) =>
      Array.from({ length: n }, (_, i) => at(2026, 3, 1 + (i % days), hour, i % 60, i % 2 ? "Asha" : "Ben", "x chat"));
    expect(computeStats(text(7, 20), "all-time").personality).toBe("early-birds");
    const media = Array.from({ length: 200 }, (_, i) => at(2026, 3, 1 + (i % 20), 14, i % 60, "Asha", "pic", i < 50));
    expect(computeStats(media, "all-time").personality).toBe("media-lovers");
    // 200 messages on 2 days: 1 revival over 2 active days = 0.5, under 0.6.
    expect(computeStats(text(14, 2), "all-time").personality).toBe("all-rounders");
    // 20 days, each with a 10:xx burst and a 17:xx burst (7 h apart): about 39 revivals over 20 days.
    const burst = Array.from({ length: 200 }, (_, i) => at(2026, 3, 1 + (i % 20), i < 100 ? 10 : 17, i % 60, "Asha", "x chat"));
    expect(computeStats(burst, "all-time").personality).toBe("revivers");
  });

  it("keeps senders under 3 replies out of the median", () => {
    const msgs = ["Asha", "Ben", "Asha", "Ben", "Asha", "Ben"].map((who, i) => at(2026, 3, 1, 9, i * 10, who, `m${i}`));
    // Ben replies 3 times (600 s each); Asha only twice.
    expect(computeStats(msgs, "all-time").medianReplyTimeSeconds).toEqual({ Ben: 600 });
  });

  it("only reports a silence of an hour or more", () => {
    const short = computeStats([at(2026, 3, 1, 9, 0, "Asha", "a"), at(2026, 3, 1, 9, 59, "Ben", "b")], "all-time");
    expect(short.longestSilence).toBeNull();
    const hour = computeStats([at(2026, 3, 1, 9, 0, "Asha", "a"), at(2026, 3, 1, 10, 0, "Ben", "b")], "all-time");
    expect(hour.longestSilence?.durationHours).toBe(1);
  });

  it("keeps up to 10 top words and ignores placeholder words", () => {
    const words = ["alpha", "bravo", "charlie", "delta", "echo", "foxtrot", "golf", "hotel", "india", "juliet", "kilo", "lima"];
    const s = computeStats([at(2026, 3, 1, 9, 0, "Asha", `${words.join(" ")} omitted deleted edited media null message`)], "all-time");
    expect(s.topWords).toHaveLength(10);
    expect(s.topWords.map((w) => w.word)).not.toContain("omitted");
  });

  it("latest-year spans 365 days across 29 Feb 2024", () => {
    const msgs = [
      at(2023, 3, 1, 12, 0, "Asha", "too old"),
      at(2023, 3, 2, 0, 0, "Asha", "just inside"),
      at(2024, 2, 29, 12, 0, "Ben", "the end"),
    ];
    const s = computeStats(msgs, "latest-year");
    expect(s.totalMessages).toBe(2);
    expect(s.rangeLabel).toBe("Mar 2, 2023 – Feb 29, 2024");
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

  it("counts a captioned photo as media and only its caption as words", async () => {
    const messages = await parseChat(
      ["01/03/26, 10:00 - Asha: IMG-20260301-WA0001.jpg (file attached)", "sunset beach", "01/03/26, 10:01 - Ben: nice"].join("\n"),
    );
    const s = computeStats(messages, "all-time");
    expect(s.mediaCount).toEqual({ Asha: 1, Ben: 0 });
    expect(s.longestMessage?.text).toBe("sunset beach");
    expect(s.topWords.map((w) => w.word).sort()).toEqual(["beach", "nice", "sunset"]);
  });

  it("handles a one-person chat", () => {
    const s = computeStats(build([[1, "10:00", "Asha", "hello there"]]), "all-time");
    expect(s.totalMessages).toBe(1);
    expect(s.memberCount).toBe(1);
    expect(s.longestSilence).toBeNull();
    expect(s.medianReplyTimeSeconds).toEqual({});
    expect(s.conversationStarters).toEqual({ Asha: 0 });
    expect(s.doubleTextChampion).toBeNull();
    expect(s.replyCounts).toBeNull();
    expect(s.longestStreakDays).toBe(1);
  });
});
