# 1. What DAW teaches (v2: critique and deepening of draft 1)

Source: `github.com/eleadlau-commits/DAW`, read from a full clone (24 commits). Checked by an
independent referee against the clone; corrections from that review are folded in.

- **First:** initial commit `2c15b7a` ("Briktion", 8 Dec 2026) plus PR #1 (`0f70709`), which only edits
  `app/features/sync/config.js` (+9/−2). PR #1 changed no structure, so "the first PR" and the
  initial commit are the same design (`2e83c8d`, between them, only adds a signing key).
- **Current:** `main` at `9d83872` (PR #22, app.json 0.17.0).
- **The turn:** PR #2 (`73605cc`, "Overhaul into Ripple"), which deleted `room/layout.js`,
  `room/editor.js`, `room/read.js` and the whole `rooms/` feature, and moved `material` to data
  format 2. PRs #3 to #22 then mix large additions (#3, #5, #7, #9 and #22 each add roughly 750 to
  1,100 lines) with many removals and merges of controls.
- **Version labels:** app.json stayed at 0.2.0 from `73605cc` to `1a0b19b`. CHANGELOG.md was created
  in `fc1cc29` (v0.10.0) and labelled the earlier PRs 0.1.0 to 0.9.0 after the fact. Below, a version
  before 0.10 is that later label.

The person's own written reasons are in `DESIGN.md` (added in PR #5, `1ae07f0`), in CLAUDE.md, and in
dated notes in code (e.g. `home/blinds.js:4`). Where a "why" below is my inference and not written in
the repo, it says **(inference)**.

## 1.0 What draft 1 got wrong or missed

1. **Draft P7 ("many projections of one model, joined by morphing") mixes two things, one dropped and
   one kept.** The first CLAUDE.md had *"layout is only a view of the same items"* and *"the morph
   shows it"*; the current CLAUDE.md deletes both. In Briktion the **web** view's positions were
   authored (a card stayed where it was dropped: first `Room.js` ~line 348 calls
   `updateItem({ x, y })`; `spot()` in `layout.js` only placed cards that had no position yet), while
   the **song** view was computed from section bands (`songLayout()`), and a slider morphed between
   the two shapes. In the room, Ripple dropped the computed second shape: there is one authored
   canvas whose positions carry meaning (items store `x, y, angle`; recordings store `at`, seconds on the time
   scale; boxes store `anchor: { to, t, dx, dy }`). What was **kept** is morphing as the way every
   transition happens: DESIGN.md §4, *"Things change by morphing, not by cutting. A pane grows into
   its room."* So in the room, a second shape you had to slide into was dropped, and
   morph-as-transition stayed. Derived side views still exist and were even added (Timeline and
   Objects panels; the Library folder tree beside Home in v0.17.0), but they are optional; the
   default view already carries the state.
2. **Missed: sections changed from containers to marks on the axis.** First model: an item belongs to a
   section through its `section` field, and the song view draws sections as bands. Current model:
   sections are `markers: [{ id, t, name }]` on the time scale, and an item's section is read from
   where it sits, `sectionAt(room, t)` (`model.js:463`). Likewise "in the song" is now derived from
   position: `inSong()` (`model.js` ~565) is true for a memo if `at != null` (it sits on the time
   scale) and for words if `anchorTime(world, item)` is not null (they hang on the song's time). `fates()`
   derives song / feeding / loose / bin from that plus lineage. Membership became geometry.
   **(inference)** Briktion also drew membership (as bands), so the gain is not "picture vs hidden
   field"; it is that the one default view is the one that carries the state, with no mode switch.
3. **Draft change 4 (fate glow) was partly reverted.** v0.14.0 (`11a4507`): *"The misty glow behind
   room items is off by default"*; `Room.js:45` `this.glow = this.storage.get('glow', false)`. The fate
   bar on the room's left strip stayed. An always-on intensity channel on every object lost to one
   summary bar plus an optional overlay. Draft P3 must carry that limit.
4. **Grow was not replaced by versions; the two were separated.** `versions.js` holds both Versions
   (A, B, C, one starred "in use") and History ("grow something from it"). Same identity with
   different content is a version or take on one object; a new idea derived from an old one is a new
   object with a lineage link `{ from, to, kind: 'grew' }`.
5. **Missed: stable places, and the repo says so.** v0.14.0 put Add a song first and songs newest
   first; the next PR, v0.14.1 (`703ff02`), reverted it: *"songs stand in the order they were made…
   The row no longer reshuffles when you work on a song."* v0.15.0 (Edit Home): *"The order is
   kept."* For panels the same rule is stated in DESIGN.md §5: *"Where everything is, is
   remembered"* (saved as `workbench`).
6. **Missed: convergence on "one", and the stated rule behind it.** DESIGN.md §1: *"Add something only
   when it carries information. Take something away when it stops doing that"*, *"One label per idea,
   said once"*, and the record grooves *"were removed for this reason"*. `home/blinds.js:4`: *"E,
   2026-12-09: turning them made swiping slower and added nothing."* Skins were added in PR #3
   (`b9a9c1c`) and later removed (`home/README.md`: *"there is one look"*). Then one panel per job
   (0.6.0), one place for each thing (0.8.0), one rail style (0.11.0), one type system (0.12.0), one
   play rule (0.14.0), "one pane, one shift" for the logo.
7. **Missed: editors work like editors.** DESIGN.md §5: rooms *"follow the layout of professional desktop
   editors, such as Adobe's apps"*: tool rail left, a top bar for the song only, panels one per job in
   tab groups, workspaces, dense aligned fields; *"Keyboard shortcuts and cursor behaviour stay as
   they are."* Familiar conventions are borrowed so the person's existing pattern memory transfers.
   PR #8 (`8c68404`) removed the selection's controls from the top bar; v0.11.0 (`8de8a6a`) replaced
   the rotate tool with a turn handle on the selection, exact angles only in Transform.
8. **Missed: the tool's own history is visible.** CLAUDE.md rule 7 (added in `fc1cc29`): each merged
   change bumps app.json and logs to CHANGELOG.md *and* `home/changes.js`, shown in the app from the
   version mark.
9. **Missed: other apps join by a file contract, not shared code.** `lite` (`fe246d8`) hands a room to
   the separate Ripple-DAW repo as `ripple/2` JSON (`roomfile.text(id)`). The older formats
   (`briktion/1`, `briktion/2`, `ripple/2`) open alongside the current `ripple/3`; `mend` converts
   data format 1.
10. **Missed: process and product were separated.** Briktion's `read.js` showed "the song as a
    finished sheet" (sections in order, lyrics large); PR #2 deleted it. v0.17.0 added the
    **listening** layer of `.ripple` v3 (finished audio drafts in order, with covers) beside the
    **writing** layer. **(inference)** Both are "the product without the process", though one is a
    lyric sheet and the other audio; the repo does not link them.
11a. **Missed: an inbox.** The room `unsorted` always exists (`material/README.md`), stands first on
    Home, and takes quick capture from Home: material that belongs to no song yet has a home instead
    of forcing a choice.
11. **Performance is part of the visual argument.** PR #6 (`de1338b`) dropped reflections and per-frame
    CSS variables: *"drag went from 30 to 60 fps"*. **(inference)** Stuttering motion breaks object
    constancy.

Draft 1 stays right on: one spine with visible threads (P1), alternatives side by side with one starred
(P2), silhouettes with a log-scale length (P4), one place per question (P5), passes as layers (P6;
comments are absent from `2c15b7a`: `git grep -i comment 2c15b7a -- app` is empty), simplest mark
(P9), deletable modules (P10).

## 1.1 The principles, with mechanism and evidence

**D1. The place is the meaning: a spine, and threads to it.** One time scale stands in the canvas;
sections are marks on it; recordings sit on it; words hang on moments of it or of a recording by a pin
and a drawn thread, kept in the anchor's own turned frame (`geometry.js`, tested). **(inference)**
Alignment on a shared axis and a drawn line are read at a glance; unhung things are visibly loose.

**D2. The default view carries the state.** Section, "in the song" and fate are all derived from
position plus lineage (`sectionAt`, `inSong`, `fates`). There is no mode to switch into to see them.

**D3. One object, many alternatives; derivation makes a new object.** Takes stacked and versions A, B,
C on one box, one starred; Grow makes a new item with a lineage link.

**D4. A summary channel, not decoration on everything.** Fate bar kept; per-item glow off by default. (`room/README.md` still describes the glow as always on; the code,
`Room.js:45`, is authoritative and has it off by default.)

**D5. Stable places.** Songs in making order, never reshuffled (`order`, v0.14.1, v0.15.0); the
front pane and panel layouts remembered (`front`, `workbench`).

**D6. Every whole has an honest silhouette.** This idea was already in Briktion: each card on the
Songs tab had a small map of its material and a fate bar (first `rooms/README.md`). What changed is the
form: a row of panes in stable order, one pulled out at a time. A Home pane shows its title, a length line on a log
scale with a play mark for the draft, the room's canvas in `miniature(id)`, and the song's colour.
The length rule, `blinds.js:19` (`s` = the draft's seconds):

```fn
"share"(s) = cases(min(1, frac(ln(max(10, s) / 10), ln 60)), s gt 0; 0, "otherwise")
"line"(s) = 0.06 + 0.68 cdot "share"(s)
```

10 s gives share 0 and 600 s gives 1; the line starts 20% down the pane and ends by 94%. The comment
there gives the reason: it *"spreads out the 1 to 6 minutes most songs last, while a short sketch
still shows."*

**D7. One place per question, one of each kind, familiar layout.** One panel per job; one label per
idea; one look, one type system, one play rule; professional-editor conventions.

**D8. Judgement in layers, apart from material.** Comments are canvas objects in hideable layers, each
threaded to what it is about.

**D9. Nothing is lost; guide, don't gate; material outlives method.** From the first commit: bin not
delete, lineage passed through on delete, stages that only suggest (`stageOf`: *"Advisory only: it
suggests, never gates"*), the method is data. Added: undo per room, and *"anchoring must never lose a
box"* (deleting what it hangs on re-hangs it), and the always-present `unsorted` room, an inbox so
that capture never forces a choice of song.

**D10. Structure carried by the parts.** Albums and collections live on the songs (`room.album`,
`room.album.collection`); *"an album ends when its last song leaves."*

**D11. Process and product in one file, as two layers.** `.ripple` v3: writing and listening.

**D12. Modules you can delete, joined by named interfaces and file contracts.** Folio: one feature, one
folder; services, slots and events only; a test removes each feature in turn. Folio changed by +55/−10
lines in 9 files over 3 commits (`73605cc`, `fc1cc29`, `703ff02`), honouring its rule 10 ("change
folio/ only for something every app needs"). Other apps join through a versioned file format.

**D13. The tool's own history is visible.** Version mark, changes.js and CHANGELOG. (Rule 7 also asks for `v<version>` tags;
the repo so far has only CI's `build-N` tags.)

## 1.2 Transfer to a universal formalising machine

Each row reuses a principle for the same job. Rows marked **extension** go beyond DAW and say why.

| DAW | Formalising machine | Principle |
|---|---|---|
| The time scale, with sections as marks on it | **The source statement as a line of text** (the spine), with its clauses as marks on it | D1 |
| A lyric box hung on a moment, with a thread | **Each formal fragment hung on the exact span of words it formalises**, with a thread | D1, D2 |
| Fate of each item, derived (song / feeding / loose / bin) | **Fate of each fragment, derived the same way**: in the formalisation (hung on the statement), feeding (not hung, but a fragment grown from it is), loose (not yet hung), bin (kept aside; DAW also has a real Delete, which passes lineage through) | D2, D9 |
| – | **Extension: a coverage view of the spine** (which words have a fragment hung on them). DAW has no fate for the time scale itself; this is added because a formalisation, unlike a song, must account for every word of its source. It is derived from the anchors, so it adds no stored state | D2 |
| Versions A, B, C on one box, one starred | **Several encodings as versions of one fragment** (e.g. a set-theoretic and a type-theoretic encoding, or Lean core and Lean with Mathlib), one starred; never a refusal. (In files 3 and 4 a *route* is a logic; readings through different logics differ in meaning, so they belong to the next row.) | D3 |
| – | **Extension: readings of an ambiguous span, stacked on the span, apart from the encodings of a fragment.** DAW treats takes and versions as one job (`versions.js`: "a recording's stacked takes, or a box's lyric versions"), differing only by media. The split is added because the goal must keep ambiguity in the source apart from choice of encoding | D3, goal |
| Grow + lineage tree (History) | **Each derivation step is a new fragment with a lineage link**, walkable as a tree | D3 |
| – | **Extension: a reason on each lineage link.** DAW links carry no reason. Added because the goal explicitly requires showing why each judgment is made; it is the one field DAW lacks for this job | goal |
| Comment layers | **Referee passes and human doubts as hideable layers** on fragments | D8 |
| – | **Extension: machine checker results as layers too.** DAW layers hold only human judgement; checks are added as layers because they are also judgement about the material, kept apart from it and hideable | D8, goal |
| One panel per job, editor conventions | Properties (what this term is), Versions (encodings), History (lineage), Anchors (which words), Checks (layer results), in a familiar editor layout | D7 |
| Home pane: length line, canvas miniature, colour | Each statement as a pane: a miniature of its spine with fragments hung, a line showing its coverage (a statement has no meaningful length; how much of it is formalised is its honest single number), and its own colour tinting its room (DESIGN.md §3: the only colours are the item's own and the kinds') | D6 |
| Method as data; material outlives method | **Working method as data** (stages that suggest); switching method never loses fragments | D9 |
| `lite` handoff, versioned formats | **Each formal target (Lean, FOL, a domain ontology) joins by a versioned file contract** (export); changing target never loses material | D12, D9 |
| – | **Extension: provers send results back** into the Checks layer. `lite` is one-way; the return path is added because checking is part of the goal | D12, D8, goal |
| Unsorted room, first on Home | **An inbox for statements and fragments not yet attached to anything** | D9 |
| `.ripple` writing + listening | **One file: the process layer and the product layer** (the final formal statement) | D11 |
| Glow off by default | No status colour painted on every symbol; one summary bar, overlays on demand | D4 |
| No reshuffle | Fragments keep their place when edited | D5 |

What the repo argues against adding: alternative looks or skins, a status channel on every object,
automatic re-layout of authored positions, a default view that hides the state behind a mode switch
(derived side views are fine, as Timeline and Library show), and any second store beside the anchors
that already say what is formalised.
