import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const script = path.join(import.meta.dir, "change-box.sh");
const withMagick = test.skipIf(Bun.which("magick") === null);

let dir: string;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "visuals-change-box-"));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

function png(name: string, ...draw: string[]): string {
  const file = path.join(dir, name);
  const args = ["-size", "400x300", "xc:white"];
  for (const rect of draw)
    args.push("-fill", "black", "-draw", `rectangle ${rect}`);
  const run = Bun.spawnSync(["magick", ...args, file]);
  if (run.exitCode !== 0) throw new Error(run.stderr.toString());
  return file;
}

function changeBox(before: string, after: string) {
  const run = Bun.spawnSync(["bash", script, before, after]);
  return {
    code: run.exitCode,
    out: run.stdout.toString().trim(),
    err: run.stderr.toString().trim(),
  };
}

withMagick("prints the box of a small change in pixels and percent", () => {
  const before = png("before.png");
  const after = png("after.png", "100,100 140,120");
  const { code, out } = changeBox(before, after);
  expect(code).toBe(0);
  const [x, y, w, h] = out.split(/\s+/).map((n) => Number.parseFloat(n));
  expect(x).toBeLessThanOrEqual(100);
  expect(y).toBeLessThanOrEqual(100);
  expect(x + w).toBeGreaterThanOrEqual(140);
  expect(y + h).toBeGreaterThanOrEqual(120);
  expect(out).toContain("%");
});

withMagick("prints one line per separate change", () => {
  const before = png("before.png");
  const after = png("after.png", "20,20 40,40", "300,200 340,230");
  const { code, out } = changeBox(before, after);
  expect(code).toBe(0);
  expect(out.split("\n")).toHaveLength(2);
});

withMagick("exits 1 when the shots match", () => {
  const before = png("before.png", "20,20 40,40");
  const after = png("after.png", "20,20 40,40");
  const { code, err } = changeBox(before, after);
  expect(code).toBe(1);
  expect(err).toContain("nothing changed");
});

withMagick("exits 3 when most of the shot differs, as after a scroll", () => {
  const before = png("before.png");
  const after = png("after.png", "0,0 399,200");
  const { code, err } = changeBox(before, after);
  expect(code).toBe(3);
  expect(err).toContain("over 25%");
});

withMagick("exits 2 when the shots differ in size", () => {
  const before = png("before.png");
  const small = path.join(dir, "small.png");
  Bun.spawnSync(["magick", "-size", "200x100", "xc:white", small]);
  const { code, err } = changeBox(before, small);
  expect(code).toBe(2);
  expect(err).toContain("same viewport");
});
