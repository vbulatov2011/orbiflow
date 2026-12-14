# Splitting a paused branch's browser checks

The browser checks were split by area on Mon 14 Dec 2026 (main 8b3a8af). The old `tools/check.mjs`, with 220
sections in one file, became an entry, a harness, helpers, one file for each section in `tools/check/<area>/`, and a
registry. A branch made before that, which edits the old `tools/check.mjs`, cannot be rebased onto main as it is. The
paused Draw, maps, Drum, Klein and phone-notes branches are such branches.

It is split again with `tools/check-split.mjs`, the program that made main's split, and proven with its `--verify`
mode. `--verify` checks that the split keeps every top-level statement of the branch's own old file whole, once and in
order, with only the allowed rewrites. This page gives the commands, in order.

Run them in the branch's own worktree, with its work committed. Write out each id the commands print (HEAD0, FORK, N,
OLD, SPLIT): no `$(...)` goes in a command. `<scratch>` is a folder of the branch's own, outside the worktree.

**Never run the branch's own `tools/check.mjs` before the first rebase.** It predates `--list-json`, takes the flag for
an option, and starts the whole browser run.

## 0. Before anything

```sh
git fetch origin
git diff --quiet 8b3a8af origin/main -- tools/check.mjs tools/check   # exit 0: main's split is still the one made from 5aa81b8 (else stop and ask: the last step would undo main's changes there)
git status --porcelain                                                # prints nothing: the work is committed (the way back below resets the tree)
git rev-parse --short HEAD                                            # HEAD0: the branch as it stands (the way back returns here)
git merge-base 5aa81b8 HEAD                                           # FORK: where it left main
git rev-list --count FORK..HEAD0                                      # N: the branch's own commits (the way back must find every one)
```

## 1. The first rebase, onto the split's parent

```sh
git rebase 5aa81b8                                                    # a stop in tools/check.mjs: keep main's lines and the branch's (below)
git rev-parse --short HEAD                                            # OLD: the branch's own tools/check.mjs, unsplit, on the split's parent
```

At a stop of this rebase in `tools/check.mjs`, keep main's lines and the branch's. Where both sides added sections at
one place, keep main's side, a blank line, then the branch's. Never resolve `tools/check.mjs` with `-X theirs`, `-X
ours`, `--theirs` or `--ours`: each takes one side of the hunk whole. Resolve other files as in any rebase.

## 2. (a) The branch's own change of the checks: the same lines before and after the rebase

```sh
git diff -U0 --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ FORK HEAD0 -- tools/check.mjs | grep -E '^[-+]' | grep -vxE '(--- a/|\+\+\+ b/)tools/check\.mjs' | LC_ALL=C sort > <scratch>/own.txt
git diff -U0 --no-color --no-ext-diff --src-prefix=a/ --dst-prefix=b/ 5aa81b8 OLD -- tools/check.mjs | grep -E '^[-+]' | grep -vxE '(--- a/|\+\+\+ b/)tools/check\.mjs' | LC_ALL=C sort > <scratch>/rebased.txt
cmp <scratch>/own.txt <scratch>/rebased.txt                           # the same bytes: every line the branch adds and takes out, and no line of main's taken out
```

Where they differ, the resolution lost lines. `diff <scratch>/own.txt <scratch>/rebased.txt` says which:

- **A `> -` line** is a line of main's that the resolution took out. On draw-layer, resolving with `-X theirs` took
  out 284, a section of main's whole. Go back (below).
- **A `< +` line** is one of the branch's that the rebased change does not add. Either the resolution dropped the
  branch's own work (on draw-layer, `-X ours` dropped 736: its five Draw sections), or the diff paired it with a like
  line of what was lost (a `}`, a blank line). Many of them, or one that is code of the branch's own, means its work
  was dropped. Go back.
- **A `> +` line** is one that neither side had.

**Where both sides changed the same line,** a person's resolution makes the branch's change again on main's line. Then
`< -`, `< +`, `> -` and `> +` lines can all appear on purpose. Read each one, as `git range-diff FORK..HEAD0
5aa81b8..OLD` shows them commit by commit. Each must be the branch's change made again on main's line: the branch's
`+`, made on the line main has now in place of the line the branch had. Anything else, go back.

### The way back

(a) runs after the rebase has ended, so `git rebase --abort` answers `fatal: no rebase in progress` and changes
nothing. Take the branch back to HEAD0, check that its own commits are all there, and rebase again:

```sh
git reset --hard HEAD0                                                # the branch as it stood before the rebase (step 0's id)
git rev-parse --short HEAD                                            # must print HEAD0
git rev-list --count FORK..HEAD                                       # must print N: every commit of the branch's own is there
git status --porcelain                                                # prints nothing
git rebase 5aa81b8                                                    # again, keeping main's lines and the branch's in tools/check.mjs
git rev-parse --short HEAD                                            # the new OLD
```

**If the count is not N, the id given to the reset was not the branch's head.** FORK, the other id step 0 prints, is
the easy one to take by mistake, and a reset to it leaves none of the branch's commits on it. The branch's reflog still
has its head: `git reflog <branch>` lists it as the entry before the first `rebase (start)`. Reset to that id, and check
again that the head is HEAD0 and the count is N.

Then (a) again, with the new OLD, until `cmp` says the same.

## 3. (b) The split, held to OLD

```sh
grep -n -- "'--list-json'" tools/check.mjs                            # must print the option's line: a tools/check.mjs that does not know it starts the whole run
node tools/check.mjs --list-json > <scratch>/list-before.json
git checkout origin/main -- tools/check-split.mjs tools/lib/test-graph.mjs
node tools/check-split.mjs --all                                      # names each section the map does not know; writes nothing
node tools/check-split.mjs --all --place <id>=<area> --place <id>=<area>   # MUST exit 0: a split that stops half way exits 1
node tools/check-split.mjs --verify OLD:tools/check.mjs               # must end "check-split --verify: PASS" (exit 0); its second line must name the registry
node tools/check.mjs --list-json > <scratch>/list-after.json
cmp <scratch>/list-before.json <scratch>/list-after.json              # the same bytes
git add tools/check.mjs tools/check tools/check-split.mjs tools/lib/test-graph.mjs
git commit                                                            # the split commit: Checks: (a)'s cmp, the --verify line, the listings' cmp
git rev-parse --short HEAD                                            # SPLIT
git diff --name-status 8b3a8af SPLIT -- tools/check.mjs tools/check > <scratch>/status-split.txt
git rebase origin/main
```

**`--all` must exit 0, and `--verify`'s second line must name the registry** ("the split: tools/check.mjs, the
harness, the registry, …"). A split that stops part way, at an area it cannot
place, passes `--verify`, because each stage of a split is a valid split, and its listing is the same bytes. But its
second line says "no registry", and it is not done: its last areas still stand in the entry. If `--all --place` exits 1, read what it names, give that section
its `--place`, and run it again.

At each stop of the last rebase:

- **at one of the branch's own commits** (before the split commit), if `tools/check.mjs` is in conflict:
  `git checkout --ours tools/check.mjs`, then `git add tools/check.mjs`. That is main's entry; the split commit brings
  the branch's own.
- **at the split commit**: `git restore --source=REBASE_HEAD --staged --worktree -- tools/check.mjs tools/check`. This
  takes the branch's split whole. A file of main's that the branch's split does not have, such as the old file of a
  section it renamed, goes.
- **any other file** (src/, REQUESTS.md, QUEUE.md, tests) is the branch's work meeting main's: resolve it as in any
  rebase. Main's split rewrote `test/served-build.test.js`, so a branch's edit of its old form is made again on main's
  form, or dropped where main's already covers it.
- then `git rebase --continue`.

## 4. (c) The end, held to OLD and set beside main

```sh
node tools/check-split.mjs --verify OLD:tools/check.mjs               # PASS again, the registry named: the meeting with main kept every byte
node tools/check.mjs --list-json > <scratch>/list-final.json
cmp <scratch>/list-before.json <scratch>/list-final.json              # the same bytes
git diff --name-status origin/main HEAD -- tools/check.mjs tools/check > <scratch>/status-main.txt
cmp <scratch>/status-split.txt <scratch>/status-main.txt              # the same: the checks' files the branch changes on main are the ones its split changed
cat <scratch>/status-main.txt                                         # read: each D a section the branch removed or renamed on purpose (its new file an A), each M a file it changed, each A its own
```

Before the branch lands, run the whole unit suite. `test/served-build.test.js` holds what `--verify` does not: that the
harness imports no module of `src/`.

## When `--verify` fails

It names the file and the line. The kinds of fault:

- a statement missing, doubled, out of order or out of its region;
- a comment changed;
- a name not imported, or one of the split's own imported under another name;
- a file of sections out of the registry's order, or loaded by nothing;
- a helper nothing loads;
- the registry imported by a file, or loaded elsewhere than where the entry awaits it;
- a setter whose parameter has the name it sets.

Mend the split (run `--all` again on a fresh rebase), never the old file.

One case comes from the branch's own change: "a helper nothing loads" where the branch removed the last section that
used a name the head imports from `src/`.

What `--verify` does not promise:

- that a file stands in its area's folder (the folder is the owner's `--place`);
- the order in which the helpers' statements run beside the entry's;
- that the harness imports no module of `src/` (the unit suite holds that).

## Where this was proven

These steps were rehearsed on the six paused branches, each in a scratch clone.

- **draw-layer** was rebased twice, wrongly on purpose:
  - With `-X theirs`, (a) differed by 284 of main's lines; with `-X ours`, by the branch's 736. Both times the way
    back returned it to its head, with every commit of its own.
  - Rebased again keeping both sides: (a) the same, `--verify` PASS, 342 of 342 statements, and the listing the same
    bytes before and after its meeting with main.
- **The other five** (phone-notes, draw-print, maps-drum, maps-land2, klein-prints) split, and `--verify` passed, with
  their listings unchanged.

The lane's records (the reviews and fixes of `tests-split` and `tests-split-verify`) are in the campaign's working
folder.
