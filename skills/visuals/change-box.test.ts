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
  expect(err).toContain("of the pixels differ");
});

withMagick("passes an outline drawn around a large element", () => {
  const before = png("before.png");
  const after = path.join(dir, "outline.png");
  Bun.spawnSync([
    "magick",
    "-size",
    "400x300",
    "xc:white",
    "-fill",
    "none",
    "-stroke",
    "black",
    "-draw",
    "rectangle 10,10 390,290",
    after,
  ]);
  const { code, out } = changeBox(before, after);
  expect(code).toBe(0);
  expect(out).not.toBe("");
});

withMagick("exits 2 when the shots differ in size", () => {
  const before = png("before.png");
  const small = path.join(dir, "small.png");
  Bun.spawnSync(["magick", "-size", "200x100", "xc:white", small]);
  const { code, err } = changeBox(before, small);
  expect(code).toBe(2);
  expect(err).toContain("same viewport");
});

withMagick("names the box that holds every changed region", () => {
  const before = png("before.png");
  const after = png("after.png", "20,20 40,40", "300,200 340,230");
  const { err } = changeBox(before, after);
  const box = /fit in: (\d+) (\d+) (\d+) (\d+)/.exec(err)?.slice(1).map(Number);
  expect(box).toBeDefined();
  const [x, y, w, h] = box as number[];
  expect(x).toBeLessThanOrEqual(20);
  expect(y).toBeLessThanOrEqual(20);
  expect(x + w).toBeGreaterThanOrEqual(340);
  expect(y + h).toBeGreaterThanOrEqual(230);
});

withMagick(
  "warns when many small regions moved, as after a column widened",
  () => {
    const cells = (shift: number) =>
      Array.from({ length: 12 }, (_, i) => {
        const x = 10 + (i % 4) * 95 + shift;
        const y = 10 + Math.floor(i / 4) * 95;
        return `${x},${y} ${x + 20},${y + 10}`;
      });
    const before = png("before.png", ...cells(0));
    const after = png("after.png", ...cells(4));
    const { code, err } = changeBox(before, after);
    expect(code).toBe(0);
    expect(err).toContain("moved other content");
  },
);

withMagick("ignores a transparent background", () => {
  const before = path.join(dir, "clear.png");
  Bun.spawnSync(["magick", "-size", "400x300", "xc:none", before]);
  const after = png("after.png");
  expect(changeBox(before, after).code).toBe(1);
});

test("names ImageMagick 7 when magick is missing", () => {
  const run = Bun.spawnSync(["/bin/bash", script, "a.png", "b.png"], {
    env: { PATH: "/usr/bin:/bin" },
  });
  expect(run.exitCode).toBe(2);
  expect(run.stderr.toString()).toContain("ImageMagick 7");
});
