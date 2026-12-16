import { expect, test } from "bun:test";

test("no CLAUDE.md is tracked, since Claude Code reads AGENTS.md without one", () => {
  const { stdout } = Bun.spawnSync([
    "git",
    "ls-files",
    "--",
    ":(glob)**/CLAUDE.md",
  ]);
  expect(stdout.toString()).toBe("");
});
