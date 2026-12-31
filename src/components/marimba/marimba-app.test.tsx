import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { PlaybackCallbacks } from "@/audio/playback";
import type { Take } from "@/domain/take";

const engine = vi.hoisted(() => ({
  strike: vi.fn(),
  strikeAt: vi.fn(),
  unlock: vi.fn(() => Promise.resolve(true)),
  resumeIfSuspended: vi.fn(),
  silence: vi.fn(),
  setVolume: vi.fn(),
  setMuted: vi.fn(),
  dispose: vi.fn(),
  currentTime: 0,
  latency: 0,
}));

vi.mock("@/audio/marimba-engine", () => ({
  MarimbaEngine: vi.fn(function MarimbaEngine() {
    return engine;
  }),
}));

const playback = vi.hoisted(() => ({
  calls: [] as { take: Take; callbacks: PlaybackCallbacks }[],
  stop: vi.fn(),
}));

vi.mock("@/audio/playback", () => ({
  startPlayback: vi.fn(
    (_engine: unknown, take: Take, callbacks: PlaybackCallbacks) => {
      playback.calls.push({ take, callbacks });
      return { stop: playback.stop };
    },
  ),
}));

const { MarimbaApp } = await import("./marimba-app");

const bar = (name: RegExp) => screen.getByRole("button", { name });
const bars = () =>
  within(
    screen.getByRole("group", { name: "Láminas de la marimba" }),
  ).getAllByRole("button");
const caption = () => document.querySelector(".take figcaption")?.textContent;
const struck = () => engine.strike.mock.calls.map(([note]) => note);

function pointer(
  type: "pointerDown" | "pointerMove" | "pointerUp" | "pointerCancel",
  target: Element,
  init: Partial<PointerEventInit> = {},
) {
  fireEvent[type](target, {
    pointerId: 1,
    pointerType: "touch",
    button: 0,
    buttons: 1,
    clientX: 10,
    clientY: 10,
    ...init,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  playback.calls = [];
  window.history.replaceState(null, "", "/");
});

afterEach(() => {
  Reflect.deleteProperty(document, "elementFromPoint");
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
  Reflect.deleteProperty(window, "matchMedia");
  Reflect.deleteProperty(navigator, "share");
});

describe("playing", () => {
  test("eight labelled bars, from Do4 to Do5, with their keys", () => {
    render(<MarimbaApp />);
    expect(bars()).toHaveLength(8);
    expect(bar(/^Do 4, tecla A$/)?.getAttribute("aria-keyshortcuts")).toBe("A");
    expect(bar(/^Do 5, tecla K$/)).toBeTruthy();
    expect(screen.getByText(/acá va apareciendo tu ritmo/)).toBeTruthy();
  });

  test("a key sounds once while held, and is recorded", () => {
    render(<MarimbaApp />);
    fireEvent.keyDown(window, { key: "a" });
    fireEvent.keyDown(window, { key: "a", repeat: true });
    fireEvent.keyDown(window, { key: "A" });
    fireEvent.keyUp(window, { key: "a" });
    fireEvent.keyDown(window, { key: "g" });
    expect(struck()).toEqual([0, 4]);
    expect(caption()).toContain("2 de 16 golpes");
  });

  test("modifiers, other keys and typing in a field play nothing", () => {
    render(
      <>
        <input aria-label="Nombre" />
        <MarimbaApp />
      </>,
    );
    fireEvent.keyDown(window, { key: "a", ctrlKey: true });
    fireEvent.keyDown(window, { key: "l" });
    fireEvent.keyDown(screen.getByLabelText("Nombre"), { key: "s" });
    expect(engine.strike).not.toHaveBeenCalled();
    fireEvent.keyDown(window, { key: "d" });
    fireEvent(window, new Event("blur"));
    fireEvent.keyDown(window, { key: "d" });
    expect(struck()).toEqual([2, 2]);
  });

  test("after 17 hits the timeline keeps the last 16", () => {
    render(<MarimbaApp />);
    for (const key of "asdfghjkasdfghjka") {
      fireEvent.keyDown(window, { key });
      fireEvent.keyUp(window, { key });
    }
    expect(engine.strike).toHaveBeenCalledTimes(17);
    expect(caption()).toContain("16 de 16 golpes");
    expect(document.querySelectorAll(".take-dot")).toHaveLength(16);
  });

  test("a touch strikes the bar under it and a slide strikes every bar it crosses", () => {
    render(<MarimbaApp />);
    const area = screen.getByRole("group", { name: "Láminas de la marimba" });
    const all = bars();
    let under: Element | null = all[1] ?? null;
    document.elementFromPoint = vi.fn(() => under);

    pointer("pointerDown", all[1] as Element);
    pointer("pointerMove", area);
    under = all[4] ?? null;
    pointer("pointerMove", area);
    under = area;
    pointer("pointerMove", area);
    under = all[3] ?? null;
    pointer("pointerMove", area);
    pointer("pointerUp", area);
    pointer("pointerMove", area);
    expect(struck()).toEqual([1, 2, 3, 4, 3]);
  });

  test("two fingers sound two notes at once", () => {
    render(<MarimbaApp />);
    const all = bars();
    pointer("pointerDown", all[0] as Element, { pointerId: 1 });
    pointer("pointerDown", all[5] as Element, { pointerId: 2 });
    expect(struck()).toEqual([0, 5]);
    expect(caption()).toContain("2 de 16 golpes");
  });

  test("the mouse plays while pressed, and only with the main button", () => {
    render(<MarimbaApp />);
    const area = screen.getByRole("group", { name: "Láminas de la marimba" });
    const all = bars();
    document.elementFromPoint = vi.fn(() => all[6] ?? null);
    const mouse = { pointerType: "mouse" };
    pointer("pointerDown", all[2] as Element, { ...mouse, button: 2 });
    pointer("pointerDown", all[2] as Element, mouse);
    pointer("pointerMove", area, { ...mouse, buttons: 0 });
    pointer("pointerMove", area, mouse);
    expect(struck()).toEqual([2]);
    pointer("pointerDown", area, mouse);
    pointer("pointerCancel", area, mouse);
    fireEvent.contextMenu(area);
    expect(struck()).toEqual([2]);
  });

  test("losing the pointer capture ends the gesture only when the area loses it", () => {
    render(<MarimbaApp />);
    const area = screen.getByRole("group", { name: "Láminas de la marimba" });
    const all = bars();
    document.elementFromPoint = vi.fn(() => all[3] ?? null);
    pointer("pointerDown", all[0] as Element);
    fireEvent.lostPointerCapture(all[0] as Element, { pointerId: 1 });
    pointer("pointerMove", area);
    fireEvent.lostPointerCapture(area, { pointerId: 1 });
    document.elementFromPoint = vi.fn(() => all[5] ?? null);
    pointer("pointerMove", area);
    expect(struck()).toEqual([0, 1, 2, 3]);
  });

  test("arrow keys move between bars and Enter strikes the focused one", async () => {
    const user = userEvent.setup();
    render(<MarimbaApp />);
    const all = bars();
    expect(all.map((element) => element.tabIndex)).toEqual([
      0, -1, -1, -1, -1, -1, -1, -1,
    ]);
    act(() => all[0]?.focus());
    await user.keyboard("{ArrowRight}{ArrowRight}");
    expect(document.activeElement).toBe(all[2]);
    expect(all[2]?.tabIndex).toBe(0);
    await user.keyboard("{End}");
    expect(document.activeElement).toBe(all[7]);
    await user.keyboard("{ArrowRight}{Home}{ArrowLeft}{Enter}");
    expect(document.activeElement).toBe(all[0]);
    expect(struck()).toEqual([0]);
    await user.keyboard("{Escape}");
    fireEvent.click(all[1] as Element, { detail: 1 });
    expect(struck()).toEqual([0]);
  });

  test("a hit lights the bar, wobbles it and sends a wave", () => {
    const finish: (() => void)[] = [];
    const animate = vi.fn(function animate(this: HTMLElement) {
      const animation = { onfinish: null as (() => void) | null };
      queueMicrotask(() => {
        if (animation.onfinish) finish.push(animation.onfinish);
      });
      return animation;
    });
    Object.defineProperty(HTMLElement.prototype, "animate", {
      value: animate,
      configurable: true,
    });
    render(<MarimbaApp />);
    pointer("pointerDown", bars()[3] as Element, { clientX: 20, clientY: 30 });
    expect(animate).toHaveBeenCalledTimes(4);
    expect(document.querySelectorAll(".marimba-ripple")).toHaveLength(1);
    return Promise.resolve().then(() => {
      for (const done of finish) done();
      expect(document.querySelectorAll(".marimba-ripple")).toHaveLength(0);
    });
  });

  test("with reduced motion a hit only lights up", () => {
    const animate = vi.fn(() => ({ onfinish: null }));
    Object.defineProperty(HTMLElement.prototype, "animate", {
      value: animate,
      configurable: true,
    });
    Object.defineProperty(window, "matchMedia", {
      value: () => ({ matches: true }),
      configurable: true,
    });
    render(<MarimbaApp />);
    fireEvent.keyDown(window, { key: "k" });
    expect(animate).toHaveBeenCalledTimes(2);
    expect(document.querySelector(".marimba-ripple")).toBeNull();
  });
});

describe("memory", () => {
  function playThree() {
    for (const key of "adg") fireEvent.keyDown(window, { key });
  }

  test("Repetir replays a snapshot, lights the steps and does not record", async () => {
    const user = userEvent.setup();
    render(<MarimbaApp />);
    const stop = screen.getByRole("button", { name: "Detener" });
    expect(
      (screen.getByRole("button", { name: "Repetir" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    playThree();
    await user.click(screen.getByRole("button", { name: "Repetir" }));
    expect(playback.calls).toHaveLength(1);
    expect(playback.calls[0]?.take.map((step) => step.note)).toEqual([0, 2, 4]);
    expect((stop as HTMLButtonElement).disabled).toBe(false);

    act(() => playback.calls[0]?.callbacks.onStep(1, 2));
    expect(
      document.querySelectorAll(".take-dot")[1]?.hasAttribute("data-active"),
    ).toBe(true);
    act(() => playback.calls[0]?.callbacks.onEnd());
    expect((stop as HTMLButtonElement).disabled).toBe(true);
    expect(engine.strike).toHaveBeenCalledTimes(3);
    expect(caption()).toContain("3 de 16 golpes");
  });

  test("Detener stops the replay, and replaying again restarts it", async () => {
    const user = userEvent.setup();
    render(<MarimbaApp />);
    playThree();
    await user.click(screen.getByRole("button", { name: "Repetir" }));
    await user.click(screen.getByRole("button", { name: "Repetir" }));
    expect(playback.stop).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole("button", { name: "Detener" }));
    expect(playback.stop).toHaveBeenCalledTimes(2);
  });

  test("Borrar empties the memory", async () => {
    const user = userEvent.setup();
    render(<MarimbaApp />);
    playThree();
    await user.click(screen.getByRole("button", { name: "Borrar" }));
    expect(caption()).toContain("0 de 16 golpes");
    expect(
      (screen.getByRole("button", { name: "Borrar" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });

  test("volume and mute reach the engine", async () => {
    const user = userEvent.setup();
    render(<MarimbaApp />);
    const slider = screen.getByRole("slider", { name: "Volumen" });
    await user.click(screen.getByRole("button", { name: "Silenciar" }));
    expect(engine.setMuted).toHaveBeenLastCalledWith(true);
    expect((slider as HTMLInputElement).value).toBe("0");
    fireEvent.change(slider, { target: { value: "40" } });
    expect(engine.setVolume).toHaveBeenLastCalledWith(0.4);
    expect(engine.setMuted).toHaveBeenLastCalledWith(false);
    fireEvent.change(slider, { target: { value: "0" } });
    expect(screen.getByRole("button", { name: "Silenciar" })).toBeTruthy();
  });

  test("gestures resume audio and leaving the page releases it", () => {
    const { unmount } = render(<MarimbaApp />);
    fireEvent.pointerUp(window);
    expect(engine.resumeIfSuspended).toHaveBeenCalled();
    unmount();
    expect(engine.dispose).toHaveBeenCalled();
  });
});

describe("sharing", () => {
  test("the WhatsApp link carries the message and the take", () => {
    render(<MarimbaApp />);
    const whatsapp = document.querySelector("a.share-whatsapp");
    expect(whatsapp?.getAttribute("aria-disabled")).toBe("true");
    expect(whatsapp?.hasAttribute("href")).toBe(false);
    fireEvent.keyDown(window, { key: "a" });
    const href = screen
      .getByRole("link", { name: /WhatsApp/ })
      .getAttribute("href");
    expect(href).toMatch(/^https:\/\/wa\.me\/\?text=/);
    const text = decodeURIComponent(href?.split("text=")[1] ?? "");
    expect(text).toContain("Te mando un ritmo");
    expect(text).toContain(`${window.location.origin}/#r=a`);
  });

  test("Copiar enlace copies the address of the take", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    render(<MarimbaApp />);
    fireEvent.keyDown(window, { key: "s" });
    await user.click(screen.getByRole("button", { name: "Copiar enlace" }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/#r=s`);
  });

  test("the system share sheet is offered where it exists", async () => {
    const user = userEvent.setup();
    const share = vi.fn(() => Promise.resolve());
    Object.defineProperty(navigator, "share", {
      value: share,
      configurable: true,
    });
    render(<MarimbaApp />);
    fireEvent.keyDown(window, { key: "h" });
    await user.click(screen.getByRole("button", { name: "Compartir" }));
    expect(share).toHaveBeenCalledWith(
      expect.objectContaining({ url: `${window.location.origin}/#r=h` }),
    );
  });

  test("a received take can be heard, and playing starts the answer", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/#r=as25d25");
    render(<MarimbaApp />);
    expect(screen.getByText(/Te mandaron un ritmo de 3 golpes/)).toBeTruthy();
    expect(screen.getByText("Ritmo recibido")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Escuchar" }));
    expect(playback.calls[0]?.take).toHaveLength(3);
    expect(engine.strike).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: "k" });
    fireEvent.keyDown(window, { key: "j" });
    expect(window.location.hash).toBe("");
    expect(screen.getByText("Tu ritmo")).toBeTruthy();
    expect(caption()).toContain("2 de 16 golpes");
  });

  test("clearing a received take leaves an empty marimba", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/#r=a");
    render(<MarimbaApp />);
    await user.click(screen.getByRole("button", { name: "Borrar" }));
    expect(window.location.hash).toBe("");
    expect(caption()).toContain("0 de 16 golpes");
  });

  test("a broken link warns without breaking the instrument", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/#r=zz%3Cscript%3E");
    render(<MarimbaApp />);
    expect(screen.getByText("Ese enlace no trae un ritmo válido")).toBeTruthy();
    fireEvent.keyDown(window, { key: "a" });
    expect(struck()).toEqual([0]);
    expect(screen.queryByText("Ese enlace no trae un ritmo válido")).toBeNull();

    window.history.replaceState(null, "", "/#r=!!");
    act(() => {
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    await user.click(screen.getByRole("button", { name: "Cerrar aviso" }));
    expect(screen.queryByText("Ese enlace no trae un ritmo válido")).toBeNull();
  });
});
