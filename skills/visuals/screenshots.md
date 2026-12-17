# Screenshots

Three shapes: a plain crop, a crop with rings on the point, and a pin on an image you
already have. Each ends as an `<img>` inside the frame from SKILL.md step 3.

## Open the page at 2x

The default session is 1x, which blurs once the frame scales the crop. Open a named session
with a 2x config, in the app's default theme (`playwright-cli -s=shots set-color-scheme
light` when it follows the system):

```bash
printf '{ "browser": { "contextOptions": { "deviceScaleFactor": 2, "viewport": { "width": 1280, "height": 900 } } } }\n' > /tmp/shots.config.json
playwright-cli -s=shots open --config=/tmp/shots.config.json <url>
playwright-cli -s=shots --raw eval "() => location.href"
```

The `eval` must print the URL you opened. When it prints a sign-in page, sign the session in
the way the app documents (a saved login state loads with `playwright-cli -s=shots
state-load <file>`), then open the URL again. Then drive the app to the state the claim is
about; call the Skill tool with `playwright-cli` for the commands. For a before/after pair,
follow [A change pair](#a-change-pair).

A change's before and after are shots of the real app: when it is not running, start its
dev server. A finding or an explainer about a state the app can't reach may use a page of
HTML with mock data in the job folder, served, since `playwright-cli` refuses `file:` URLs:

```bash
cd /tmp/visuals/<slug> && python3 -m http.server 8765   # run in the background
playwright-cli -s=shots open --config=/tmp/shots.config.json http://localhost:8765/mock.html
```

## A change pair

Before and after are two shots of one scene: same viewport, scroll, selection, hover and data,
with only the branch different. Drive both with one script.

1. **Shoot the whole viewport** on each side, before then after, with the same steps.
2. **Measure** what changed: `bash <skill-dir>/change-box.sh before.png after.png` prints one
   box per changed region, in pixels and percent. Exit 3 means over 10% of the pixels differ:
   the scroll, selection or data moved. Match them and shoot again until the boxes hold only
   the change. Exit 1 means the shots match: the after state is not reached yet.
   With several boxes it also prints the one box that holds them all: start the crop from it.
   Over 8 boxes means the change moved other content, such as a widened column: show that move,
   or crop to the cause. A blinking text caret is a change too, so blur the focused field first.
3. **Crop for context**: one crop box, the same on both sides, that holds every changed box
   plus the screen's own landmark (the dialog title, the page header, the panel name), so a
   stranger names the screen from the image. Crop edges fall between elements, never through
   a row or a word. `magick <side>.png -crop WxH+X+Y +repage <side>-crop.png`.
4. **Zoom** only when a changed box shows under about 12px tall at the frame's width (948px
   for a stacked pair, half that for `.pair`). Crop that box with 40px of margin from the same
   full shot, at full resolution, into a `.zoom` under the context crop, on both sides:

   ```html
   <div class="zoom"><img src="after-chip.png" style="width:320px" alt=""><span>Assumed zero chip</span></div>
   ```

   A zoom magnifies: `render.js` fails one shown under 1.5x the context's scale.

The change itself is the evidence, so it stays in plain view: no dim, no ring on it. Point at it
with a thin hand-drawn arrow from blank space, on both sides, at the box `change-box.sh` printed
(in the image's own pixels). `render.js` draws the arrow, stops its tip a few pixels short of the
box, and keeps its label inside the image:

```html
<div class="point"><img src="after.png" alt="..."><i data-box="1443 833 120 44" data-from="right">Overdue</i></div>
```

`data-from` (`left`, `right`, `top`, `bottom`) picks the side the arrow comes from; leave it out
and the arrow comes from the side with the most room. The label is one to three words, or empty
for a bare arrow. `render.js` fails a label that covers its box or leaves the image, and a box
over 35% of the image. Prefer a wide crop with arrows to a tight crop with rings.

## Crop

Outside a change pair, crop to the smallest region that holds the claim and names it: the
record's row with its column headers, the panel with its title. When that crop holds only
the claim, shoot it plain:

```bash
playwright-cli -s=shots screenshot "<selector>" --hires --filename=/tmp/visuals/<slug>/shot.png
```

## Ring

For a finding or an explainer, when the claim sits in a larger view the reader needs, ring it
with [`highlight.js`](highlight.js) from this skill's folder. It rings the element, darkens the
rest, and hangs a label under the ring's bottom-right corner, or over it at the bottom of
the viewport. Set `BEFORE` to `true` for a ring in pink:

```bash
sed -e 's/LABEL/Declined, now waits for payment/' -e 's/BEFORE/false/' -e 's/EMPTY//' -e 's/ADD/false/' <skill-dir>/highlight.js > /tmp/highlight.js
playwright-cli -s=shots eval "$(cat /tmp/highlight.js)" "<selector>"
playwright-cli -s=shots screenshot "#shot-region" --hires --filename=/tmp/visuals/<slug>/shot.png
```

Ring every part of the claim. When a click in one place changes another, ring the figure
clicked and the row it selects. Ring the first part with `ADD` set to `false`, which clears
older rings, and each further part with `ADD` set to `true`. The rings share one dim, and
the region grows to hold them all, so take the screenshot once, after the last ring.

When the claim is that something no longer appears, ring an empty slot where it was. Set
`EMPTY` to a few words for it ("Not created") and point `<selector>` at the element now in
its place.

`<selector>` is a snapshot ref (`e12`, or `f1e57` inside an iframe) or a selector that
matches one element (`table tr:nth-child(3)`). An element in a same-origin iframe rings
like any other. The region is the rings and their labels plus 16px. Raise `pad` in the script
for more context. Run it again after any navigation or re-render, since the marks go with
the old DOM.

## Pin: an image you already have

Only for an image the user sent, which goes back with the point ringed; your own shots take
a change pair or a ring from the DOM. Put it in a `.pin` and place a
`<b>` ring on each part of the claim, with `--x --y --w --h` in percent of the image. The label hangs under the ring;
`class="up"` hangs it above, `class="right"` beside it:

```html
<h1>Only ABC-120 is still awaiting payment</h1>
<div class="panel"><div class="pin"><img src="orders.png" alt="Orders page">
  <b class="right" style="--x:53%;--y:66.3%;--w:12.5%;--h:8.6%"><span>The only one not paid</span></b>
</div></div>
```

`magick identify orders.png` gives the pixel size. Divide the target's box by it for the
percentages. The first render is usually a few percent off, so nudge and render again.

## In the frame

```html
<div class="panel">
  <div class="side after"><img class="shot" src="after.png" alt="ABC-120 shows Awaiting payment"></div>
</div>
```

For a change, one `.side before` and one `.side after`, each with its `.tag`, the context
crop and any `.zoom`. Use `class="panel pair"` for two crops narrower than they are wide.

## The product's icons

When an image names a UI state the product marks with an icon (a tick, a status badge, a
"?"), it draws that icon wherever it names the state, so the reader matches the image to
the screen.

1. Find the component that draws the state: search the UI code for the state's label,
   `aria-label` or tooltip.
2. Copy the icon. For an icon library, take the path data from the installed package
   (lucide-react: `dist/esm/icons/<name>.mjs`, under `node_modules` or the bun cache) into
   an `<svg viewBox="0 0 24 24">`. A glyph the component draws as text stays text.
3. Copy its colour into `--c`: follow the class (`text-success`) to its variable in the
   app's theme CSS. Add `pill` when the component draws a bordered badge.

```html
<span class="icon" style="--c:oklch(0.55 0.16 163)"><svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg></span>
<span class="icon pill" style="--c:oklch(0.58 0.22 27)"><svg viewBox="0 0 24 24"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>25.0</span>
<span class="icon pill" style="--c:oklch(0.52 0.13 65)">?</span>
```

`.icon svg` draws lucide's 2px round stroke. A filled icon set takes
`style="fill:currentColor;stroke:none"` on the `svg`. When the product has no icon for the
state, or its source is out of reach, use the nearest emoji (✅ ❌ ❓ ⚠️). Mermaid and
Vega-Lite labels take the emoji too, since they can't hold the `svg`.

## playwright-cli traps

- A screenshot of a page that never loaded saves `about:blank` and exits 0. The URL check
  above catches it.
- The marks are `position: fixed`, so the region has to fit in the viewport. For a taller
  element or rings far apart, `playwright-cli -s=shots resize 1280 1600` and ring them all
  again.
- `playwright-cli -s=shots close` when done, and stop the `http.server`. A session left
  open keeps the browser running.
