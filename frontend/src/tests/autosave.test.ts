import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAutosave } from "../lib/autosave";

type Patch = { title?: string; body?: string };

function deferred() {
  let resolve!: () => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup(save: (patch: Patch) => Promise<void>, canRetry = () => true) {
  const onPending = vi.fn();
  const session = createAutosave<Patch>({ save, canRetry, onPending, delay: 100, retryDelays: [500] });
  const unsubscribe = session.subscribe(() => {});
  return { session, onPending, unsubscribe };
}

describe("autosave", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it("junta edições seguidas em um único envio", async () => {
    const save = vi.fn(async () => {});
    const { session, onPending } = setup(save);
    session.schedule({ title: "A" });
    session.schedule({ body: "texto" });
    session.schedule({ title: "AB" });
    expect(session.getState()).toBe("saving");

    await vi.advanceTimersByTimeAsync(100);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ title: "AB", body: "texto" });
    expect(session.getState()).toBe("saved");
    expect(onPending).toHaveBeenLastCalledWith(null);
  });

  it("nunca envia duas versões ao mesmo tempo e termina com a mais nova", async () => {
    const first = deferred();
    const sent: Patch[] = [];
    const save = vi.fn((patch: Patch) => {
      sent.push(patch);
      return sent.length === 1 ? first.promise : Promise.resolve();
    });
    const { session } = setup(save);
    session.schedule({ body: "v1" });
    await vi.advanceTimersByTimeAsync(100);
    session.schedule({ body: "v2" });
    const flushed = session.flush();
    expect(sent).toEqual([{ body: "v1" }]);

    first.resolve();
    await flushed;
    expect(sent).toEqual([{ body: "v1" }, { body: "v2" }]);
    expect(session.getState()).toBe("saved");
    expect(session.getUnsaved()).toBeNull();
  });

  it("guarda o texto quando falha e tenta de novo sozinho", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("rede")).mockResolvedValue(undefined);
    const { session } = setup(save);
    session.schedule({ body: "importante" });
    await vi.advanceTimersByTimeAsync(100);
    expect(session.getState()).toBe("error");
    expect(session.getUnsaved()).toEqual({ body: "importante" });

    await vi.advanceTimersByTimeAsync(500);
    expect(save).toHaveBeenCalledTimes(2);
    expect(session.getState()).toBe("saved");
  });

  it("não insiste sozinho em erro definitivo, mas aceita nova tentativa manual", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("400")).mockResolvedValue(undefined);
    const { session } = setup(save, () => false);
    session.schedule({ body: "x" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(save).toHaveBeenCalledTimes(1);

    await session.flush();
    expect(save).toHaveBeenCalledTimes(2);
    expect(session.getState()).toBe("saved");
  });

  it("junta a edição que falhou com a que veio depois", async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error("rede")).mockResolvedValue(undefined);
    const { session } = setup(save);
    session.schedule({ title: "T", body: "v1" });
    await vi.advanceTimersByTimeAsync(100);
    session.schedule({ body: "v2" });
    await vi.advanceTimersByTimeAsync(100);
    expect(save).toHaveBeenLastCalledWith({ title: "T", body: "v2" });
  });

  it("descartar cancela o que estava pendente", async () => {
    const save = vi.fn(async () => {});
    const { session, onPending } = setup(save);
    session.schedule({ body: "x" });
    await session.discard();
    session.schedule({ body: "y" });
    await vi.advanceTimersByTimeAsync(60_000);
    expect(save).not.toHaveBeenCalled();
    expect(onPending).toHaveBeenLastCalledWith(null);
  });
});
