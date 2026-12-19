import { builtinEnvironments } from "vitest/runtime";

// Vite's client loader rejects Windows paths containing "~" (e.g. ~WORK).
// Keep jsdom, using the Node transform on those paths without relaxing fs rules.
const domEnvironment = {
  ...builtinEnvironments.jsdom,
  viteEnvironment:
    process.platform === "win32" && process.cwd().includes("~")
      ? "ssr"
      : builtinEnvironments.jsdom.viteEnvironment,
};

export default domEnvironment;
