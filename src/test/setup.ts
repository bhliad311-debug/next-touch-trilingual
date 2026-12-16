import "@testing-library/jest-dom/vitest";

Object.defineProperty(window, "scrollTo", {
  writable: true,
  value: () => {},
});

Object.defineProperty(window, "matchMedia", {
  writable: true,
  value: (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
  }),
});

// The default test command is offline: any network attempt fails the test that made it.
Object.defineProperty(globalThis, "fetch", {
  writable: true,
  configurable: true,
  value: (input: unknown) => {
    throw new Error(`Network access is blocked in offline tests: ${String(input).slice(0, 60)}`);
  },
});
