import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseChat } from "./parse";
import { computeStats } from "./stats";

const text = readFileSync("fixtures/stats/chat-50.txt", "utf8");
const expected = JSON.parse(readFileSync("fixtures/stats/chat-50.expected.json", "utf8"));

describe("computeStats on fixtures/stats/chat-50.txt", () => {
  it("matches the hand-checked numbers", async () => {
    const s = computeStats(await parseChat(text), "all-time");
    expect(s.totalMessages).toBe(expected.totalMessages);
    expect(s.messagesBySender).toEqual(expected.messagesBySender);
    expect(s.busiestHour).toBe(expected.busiestHour);
    expect(s.hourlyCounts[expected.busiestHour]).toBe(expected.busiestHourCount);
    expect(s.activeDays).toBe(expected.activeDays);
    expect(s.longestStreakDays).toBe(expected.longestStreakDays);
    expect(s.topEmojis[0]).toEqual(expected.topEmoji);
    expect(s.laughScores).toEqual(expected.laughScores);
    expect(s.conversationStarters).toEqual(expected.conversationStarters);
    expect(s.medianReplyTimeSeconds).toEqual(expected.medianReplyTimeSeconds);
    expect(s.replyCounts).toEqual(expected.replyCounts);
    expect(s.doubleTextChampion).toEqual(expected.doubleTextChampion);
    expect(s.personality).toBe(expected.personality);
    expect(s.longestSilence?.endedBy).toBe(expected.longestSilence.endedBy);
    expect(s.longestSilence!.durationHours * 60).toBeCloseTo(expected.longestSilence.durationMinutes, 6);
  });
});
