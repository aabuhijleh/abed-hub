# 🧰 abed-hub

Agent skills, and the command line tools they drive.

Each one closes a gap where agents keep failing: getting a screenshot into a PR, getting a
file out of a Slack thread. The tool does the work. The skill teaches an agent when and how
to reach for it.

## 🚀 [abed-hub](https://www.npmjs.com/package/@aabuhijleh/abed-hub)

One CLI installs the rest of this and keeps it current. Needs [bun](https://bun.sh).

```bash
bun add -g @aabuhijleh/abed-hub

abed-hub setup     # pick components, install what is missing
abed-hub doctor    # what is behind, missing, or broken. Changes nothing
abed-hub update    # upgrade whatever doctor found
abed-hub config    # where every config file is, and what is in it
```

## 🧭 Or set them up by hand

| Skill | Use it for | Also needs |
| --- | --- | --- |
| [gh-attach](#-gh-attach) | Put a screenshot into a PR or issue. | The GitHub CLI 2.99+, signed in, and a browser |
| [visuals](#-gh-attach) | Draw the image that proves a claim: a ringed screenshot, a diagram, or a chart. | gh-attach, and the `playwright-cli` skill |
| [gh-stack](#-gh-stack) | Break a change into PRs that build on each other. | The GitHub CLI, signed in, one extension, and jq |
| [courier](#-courier) | Move files in and out of Jira issues and Slack threads. | An Atlassian token and a Slack app |
| [temp-html](#-reports) | Write a report to read in the browser. | The `playwright-cli` skill and a browser |
| [questionnaire-artifact](#-reports) | Collect answers from a team on a Claude Artifact page, then read them back. | temp-html, and Claude with the Artifact tools |

Set up one. Come back for the others when you need them.

## 📎 [gh-attach](https://www.npmjs.com/package/@aabuhijleh/gh-attach)

Screenshots a page to a PNG sized for GitHub, and teaches an agent to attach it. Two skills
split the work. `visuals` draws one image per claim, such as "Checkout errors tripled
after the 14:02 deploy". The image is a screenshot ringed on the point, a diagram (flow,
sequence, box, tree, timeline), or a chart (stat card, bars, columns, pie, line with an
event marker, matrix, funnel, record diff). It suits a PR's before and after, or an
answer, a Slack or Jira post, or a doc. For a PR, the default image is a screenshot of the
real app, before and after. The render fails when a label or bar runs off the panel. It
also fails when the frame holds more than 25 words outside the headline. The agent then
reads each image back and redraws it until the image alone proves the claim. Text, logs
and terminal output stay text in the PR body.
`gh-attach` puts the result in the PR description under `## Evidence`.

```bash
gh-attach shot ./page.html ./out.png --width 948
```

```
wrote ./out.png (1896x898 px, 2x of 948css)
```

Uploading is `gh`'s job since 2.99.0, so one command publishes the shot:

```bash
gh pr edit 12 --attach "./out.png#Login error state"
```

The `gh-attach` skill carries what `gh` accepts, which file types fail before anything
uploads, how appending to a description differs from replacing it, and how to put an image
under `## Evidence` in a description that already exists.

### Setup

1. **Install the tool.** The [GitHub CLI](https://cli.github.com) must be 2.99 or later and
   signed in, since that is where `--attach` landed.

   ```bash
   bun add -g @aabuhijleh/gh-attach
   ```

2. **Add a browser.** This is what `gh-attach shot` renders pages with. The second line is
   only needed if no chromium build is on the machine yet.

   ```bash
   bun add -g @playwright/cli
   playwright-cli install-browser chromium
   ```

3. **Add the skills.** `playwright-cli` drives the running app to the state worth showing.
   `pr` writes the PR body the image goes into.

   ```bash
   bunx skills add aabuhijleh/abed-hub -s gh-attach -g
   bunx skills add aabuhijleh/abed-hub -s visuals -g
   bunx skills add microsoft/playwright-cli -s playwright-cli -g
   bunx skills add mattpocock/skills -s pr -g
   ```

No credentials of its own.

## 🥞 gh-stack

Teaches an agent to drive [`gh stack`](https://gh.io/stacks), GitHub's extension for chains
of pull requests where each one builds on the one below.

Ask for it in plain words.

```
open this as a PR on top of my other one
```

```bash
gh stack init refactor/native-gh-attach feat/gh-stack-skill
gh stack submit --auto --open
```

```
is this PR's stack up to date?
```

The skill ships `status.sh`, which looks a PR or a stack up on GitHub and prints the stack
from the bottom up. It takes a PR or stack number, a `#551`, a PR or stack URL, or a branch. For each PR it shows the merge state, how many commits it is behind its base
and behind trunk, and its required and optional checks. It ends by naming each PR that
needs `gh stack sync` and why, or by saying the stack is up to date. It finds the stack
even when this checkout has never tracked it, which `gh stack view` cannot do.

After a sync pushes, the agent shows the report right away. If checks are still running,
it starts `watch.sh` in the background, which reruns the report every 30 seconds. Once
every check has finished, the agent posts the final report as a new message.

Asked to approve the stack, the agent runs `approve.sh`. It approves every open PR you
did not write and have not approved yet, all in one GitHub call, and skips drafts.

`--help` covers the flags. The skill covers what `--help` leaves out: which commands open a
full-screen TUI and hang an agent, that `submit --auto` opens drafts, how to resolve a
rebase conflict, and what each of the ten exit codes means. It also argues against
stacking, which is usually the right call.

### Setup

1. **Install the extension.** Needs the [GitHub CLI](https://cli.github.com), signed in,
   and [jq](https://jqlang.org) for the status report.

   ```bash
   gh extension install github/gh-stack
   ```

2. **Add the skill.**

   ```bash
   bunx skills add aabuhijleh/abed-hub -s gh-stack -g
   ```

Stacked pull requests are generally available on github.com. A repo where they are off
makes every `gh stack` command exit 9.

## 📬 [courier](https://www.npmjs.com/package/@aabuhijleh/courier)

`courier jira` and `courier slack` reach the parts of Jira and Slack the Atlassian and Slack MCPs cannot:
attachment bytes in both directions, deleting a Slack post, writing a Jira description with
checkboxes or embedded images.

```bash
courier slack thread https://acme.slack.com/archives/C0123456789/p1700000000000000
```

```
◇  Fetched 3 message(s)

   Ada Lovelace · 2026-08-26T09:34:14.000Z
   the nightly export failed again
     • F0123456789 · error.log (text/plain, 4.2 KB)
```

Files come down, then go up somewhere else.

```bash
courier slack pull <slack-permalink> --out ./evidence
courier jira attach ABC-123 ./evidence/*
```

```
◇  Downloaded 2 file(s) to ./evidence
◇  Uploaded 2 attachments to ABC-123
```

### Setup

1. **Install the tools.** One package, one `courier` bin.

   ```bash
   bun add -g @aabuhijleh/courier
   ```

2. **Set up credentials.** Each command prints the steps for creating the token in your
   browser, then saves what you paste in. `courier slack setup` lists the bot scopes to add first,
   and checks the token against Slack before saving it.

   ```bash
   courier jira setup     # an Atlassian API token
   courier slack setup    # a Slack app and its bot token
   ```

3. **Add the skill.**

   ```bash
   bunx skills add aabuhijleh/abed-hub -s courier -g
   ```

One thing to know: the Slack bot only sees channels it has been invited to, and cannot read
human DMs. Run `/invite @<bot>` where you need it.

## 📰 Reports

Two skills for pages that people read in a browser. Both use the same neobrutalist style.

`temp-html` writes a report as one HTML file. The file has a reading rail with a progress
meter and a contents list, and images that open in a lightbox. Each point gets a visual: a
table, a flow, a number, or a screenshot. The agent then opens the page with
`playwright-cli` at desktop and phone width, and fixes overflow, broken images, and a rail
that does not match the sections.

```
write up what you found as a temp html
```

`questionnaire-artifact` puts the decisions the agent cannot make on a Claude Artifact page.
Each question has a recommended answer and its reason. Each person who opens the shared page
answers under their Claude account. The agent then reads the answers back, names the
questions where people disagree, and asks you to decide each one. You start it by name only.

```
/questionnaire-artifact the open questions on the export redesign
```

### Setup

1. **Add the skills.** The questionnaire also needs Claude with the Artifact and
   ArtifactData tools.

   ```bash
   bunx skills add aabuhijleh/abed-hub -s temp-html -g
   bunx skills add aabuhijleh/abed-hub -s questionnaire-artifact -g
   ```

2. **Add a browser, for the check.** The [gh-attach](#-gh-attach) setup installs
   `playwright-cli`, chromium, and the `playwright-cli` skill.

No credentials of its own.

## 🔐 Configuration

Every tool keeps its state in one place, `$XDG_CONFIG_HOME/abed-hub/` when that is set and
`~/.config/abed-hub/` otherwise. These files hold API tokens, so the directory is 0700 and
each file is 0600.

```
~/.config/abed-hub/
├── abed-hub/config.json  which components setup installed
└── courier/config.json   jira and slack sections: base URL, email, API token, bot token
```

Read them back with the tokens masked. `abed-hub config` walks every file at once, and
each tool prints its own. `--reveal` on any of them prints a token in full.

```bash
abed-hub config
courier jira config
courier slack config
```

Let the setup commands write these, since a token passed on a command line lands in your
shell history. `abed-hub setup` never touches them, so reinstalling keeps your credentials
and deleting the directory is a clean reset.

## 🧹 Uninstall

```bash
bun remove -g @aabuhijleh/abed-hub @aabuhijleh/gh-attach @aabuhijleh/courier @playwright/cli
bunx skills remove abed-hub gh-attach visuals gh-stack courier temp-html questionnaire-artifact playwright-cli pr -g -y
gh extension remove github/gh-stack
```

Skill names are positional. The `-s gh-attach,courier` form prints "No matching skills
found" and removes nothing.

Other toolsets can depend on `@playwright/cli` and the `playwright-cli` and `pr` skills. If
one does, take those names out of the first two lines.

abed-hub no longer installs `deslop`, or the Cursor `unslop` skill that came before it. A
machine set up earlier still has those copies in `~/.agents/skills`, and abed-hub leaves them
there. Remove them with `bunx skills remove deslop unslop -g`.

The `visuals` skill was called `screenshots` until the rename, and abed-hub leaves the old
copy in place too. Remove it with `bunx skills remove screenshots -g`.

Chromium and your tokens stay. Chromium is shared with every other playwright install on the
machine, and the tokens save you a browser trip next time. Delete either by hand.

Releasing, the checks, and the rest of the maintainer side live in
[CONTRIBUTING.md](CONTRIBUTING.md).
