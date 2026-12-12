# What can start while the book cover is missing?

The manuscript is ready, but the cover hasn't arrived.
The editor can approve the corrected text, including the title, from the manuscript alone.
The printer needs one PDF with the approved text in its final layout and the supplied cover.

**Predict first.** What can you hand to the typesetter today?
What will still have to wait?

## A. Send everything together

![The manuscript is done, but the combined proofreading and typesetting step also needs the missing cover.](together.svg)

```pfdsl
[cover, manuscript] >> proofread_and_typeset -> print_pdf
```

Boxes are things you receive or produce (artifacts). Ovals are the work (processes).
Read `>>` as “is needed by” and `->` as “produces”.
The brackets mean the process needs both inputs.
In these plans, a process is ready when all its inputs are `done` and its output is `todo`.
Here the cover is still `waiting`, so even proofreading has to wait.

## B. Hand off the checked text

![Proofreading takes only the manuscript. Typesetting takes both the checked text and the cover.](handoff.svg)

```pfdsl
manuscript >> proofread -> checked_text
[cover, checked_text] >> typeset -> print_pdf
```

Follow the arrow from `cover`. It now goes to `typeset`.
The editor can approve and hand over `checked_text` today because a different cover would leave that approval unchanged.

**Try changing one rule.** The editor must now match the title to the cover before approving the text.
Can you still hand off `checked_text` today?

<details>
<summary>Check your reasoning</summary>

You can look for typos, but you cannot mark the text as approved.
The title could change. Proofreading now needs both inputs, so its line becomes `[cover, manuscript] >> proofread -> checked_text`.
Typesetting still needs the cover too.

</details>

## Check your predictions

With the [CLI installed](../../README.md#cli), save copies of [together.pfdsl](together.pfdsl) and [handoff.pfdsl](handoff.pfdsl) in an empty folder.
Use the full files. They set `manuscript` to `done`, `cover` to `waiting` and all outputs to `todo`.
Run these commands there with the original rule. Both plans pass `check`. Which one has a ready process?

```sh
pfdsl check together.pfdsl
pfdsl status ready together.pfdsl --no-counts
pfdsl status blocked together.pfdsl
pfdsl check handoff.pfdsl
pfdsl status ready handoff.pfdsl --no-counts
pfdsl status blocked handoff.pfdsl
```

Predict the next results, then repeat the commands above after each step.
These updates edit your copies in place.

1. The editor approves the text in B. Run `pfdsl meta set handoff.pfdsl checked_text status done`. A has no separate text to hand off.
2. The cover arrives. Run `pfdsl meta set together.pfdsl cover status done` and `pfdsl meta set handoff.pfdsl cover status done`.

| When | Plan | `ready` | `blocked` and missing inputs |
| --- | --- | --- | --- |
| Start | A | None | `proofread_and_typeset` needs `cover` |
| Start | B | `proofread` | `typeset` needs `cover` and `checked_text` |
| Text approved in B | A | None | `proofread_and_typeset` needs `cover` |
| Text approved in B | B | None | `typeset` needs `cover` |
| Cover arrives | A | `proofread_and_typeset` | None |
| Cover arrives | B | `typeset` | None |

Once `checked_text` is done, `proofread` drops out of both lists.
When the cover arrives, the PDF is still `todo` in both plans.

To see how the boxes change at each step, regenerate and open both SVGs.

```sh
pfdsl render together.pfdsl --format svg > together.svg
pfdsl render handoff.pfdsl --format svg > handoff.svg
```
