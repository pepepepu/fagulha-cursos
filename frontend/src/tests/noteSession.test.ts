import { beforeEach, describe, expect, it } from "vitest";
import { ApiError } from "../api/client";
import type { Note, NotePatch } from "../api/notebooks";
import { createNoteSession } from "../components/notebook/noteAutosave";

const START = "2026-01-10T12:00:00.000Z";
const initial: Note = {
  id: "n1",
  notebookId: "c1",
  title: "Nota",
  contentMd: "início",
  orderIndex: 0,
  createdAt: START,
  updatedAt: START,
};

let server: Note;
let clock: number;
let loseNextResponse: boolean;

const write = (patch: NotePatch) => {
  clock += 1000;
  server = { ...server, ...patch, updatedAt: new Date(clock).toISOString() };
  return server;
};

const api = {
  getNote: async () => server,
  updateNote: async (_id: string, { baseUpdatedAt, ...patch }: NotePatch & { baseUpdatedAt: string }) => {
    if (baseUpdatedAt !== server.updatedAt) throw new ApiError("Alterada", 409, "NOTE_CHANGED");
    const saved = write(patch);
    if (loseNextResponse) {
      loseNextResponse = false;
      throw new TypeError("rede");
    }
    return saved;
  },
};

const open = (recovered: Parameters<typeof createNoteSession>[0]["recovered"] = null) =>
  createNoteSession({ note: server, recovered }, api);

beforeEach(() => {
  server = initial;
  clock = Date.parse(START);
  loseNextResponse = false;
});

describe("anotação aberta em mais de um lugar", () => {
  it("salva em sequência sem acusar conflito consigo mesma", async () => {
    const session = open();
    for (const contentMd of ["v1", "v2", "v3"]) {
      session.schedule({ contentMd });
      await session.flush();
    }
    expect(session.getState()).toBe("saved");
    expect(server.contentMd).toBe("v3");
  });

  it("não sobrescreve a outra versão até a pessoa escolher", async () => {
    const session = open();
    write({ contentMd: "outra aba" });
    session.schedule({ contentMd: "minha" });
    await session.flush();
    expect(session.hasConflict()).toBe(true);
    expect(session.getUnsaved()).toEqual({ contentMd: "minha" });
    expect(server.contentMd).toBe("outra aba");

    await session.overwrite({ title: "Nota", contentMd: "minha" });
    expect(session.hasConflict()).toBe(false);
    expect(session.getState()).toBe("saved");
    expect(server.contentMd).toBe("minha");
  });

  it("reconhece o próprio envio quando a resposta se perdeu", async () => {
    const session = open();
    loseNextResponse = true;
    session.schedule({ contentMd: "v1" });
    await session.flush();
    expect(session.getState()).toBe("error");
    session.schedule({ contentMd: "v2" });
    await session.flush();
    expect(session.hasConflict()).toBe(false);
    expect(server.contentMd).toBe("v2");
  });

  it("rascunho recuperado de uma versão antiga pede escolha em vez de sobrescrever", async () => {
    write({ contentMd: "mais nova" });
    const session = open({ patch: { contentMd: "rascunho" }, baseUpdatedAt: START });
    session.schedule({ contentMd: "rascunho" });
    await session.flush();
    expect(session.hasConflict()).toBe(true);
    expect(server.contentMd).toBe("mais nova");
  });

  it("só traz a versão mais nova quando não há nada por salvar", async () => {
    const session = open();
    expect(await session.findNewer()).toBeNull();
    write({ contentMd: "outra aba" });
    expect((await session.findNewer())?.contentMd).toBe("outra aba");
    session.schedule({ contentMd: "minha" });
    expect(await session.findNewer()).toBeNull();
    await session.discard();
  });
});
