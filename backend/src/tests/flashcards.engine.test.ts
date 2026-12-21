import { describe, expect, it } from "vitest";
import { INITIAL_STATE, masteryLevel, schedule, statusOf } from "../modules/flashcards/flashcards.engine";

const now = new Date("2026-12-21T12:00:00Z");
const days = (d: Date) => Math.round((d.getTime() - now.getTime()) / 86_400_000);

describe("schedule", () => {
  it("primeiro Bom agenda para amanhã e depois para 3 dias", () => {
    const first = schedule(INITIAL_STATE, "GOOD", now);
    expect(first.state.intervalDays).toBe(1);
    expect(days(first.dueAt)).toBe(1);
    const second = schedule(first.state, "GOOD", now);
    expect(second.state.intervalDays).toBe(3);
  });

  it("Revisar de novo zera o intervalo, conta lapso e volta logo", () => {
    const learned = schedule(schedule(INITIAL_STATE, "GOOD", now).state, "GOOD", now).state;
    const again = schedule(learned, "AGAIN", now);
    expect(again.state.intervalDays).toBe(0);
    expect(again.state.reps).toBe(0);
    expect(again.state.lapses).toBe(1);
    expect(again.dueAt.getTime() - now.getTime()).toBe(60_000);
    expect(again.state.ease).toBeCloseTo(2.3);
  });

  it("a facilidade nunca cai abaixo de 1.3", () => {
    let state = INITIAL_STATE;
    for (let i = 0; i < 20; i += 1) state = schedule(state, "AGAIN", now).state;
    expect(state.ease).toBe(1.3);
  });

  it("Fácil cresce mais rápido que Bom", () => {
    const base = schedule(schedule(INITIAL_STATE, "GOOD", now).state, "GOOD", now).state;
    expect(schedule(base, "EASY", now).state.intervalDays).toBeGreaterThan(schedule(base, "GOOD", now).state.intervalDays);
  });
});

describe("statusOf e masteryLevel", () => {
  it("classifica novo, pendente, aprendendo e dominado", () => {
    expect(statusOf(null, now)).toBe("NEW");
    expect(statusOf({ intervalDays: 3, dueAt: new Date(now.getTime() - 1) }, now)).toBe("DUE");
    expect(statusOf({ intervalDays: 3, dueAt: new Date(now.getTime() + 1e6) }, now)).toBe("LEARNING");
    expect(statusOf({ intervalDays: 30, dueAt: new Date(now.getTime() + 1e6) }, now)).toBe("MASTERED");
    expect(masteryLevel(null)).toBe(0);
    expect(masteryLevel({ intervalDays: 30, lastRating: "GOOD" })).toBe(4);
    expect(masteryLevel({ intervalDays: 30, lastRating: "AGAIN" })).toBe(1);
  });
});
