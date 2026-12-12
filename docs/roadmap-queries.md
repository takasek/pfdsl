# Reading roadmap readiness

A process can drop out of `status ready` because work **started**.
It appears in `status blocked` only if it has unmet primary inputs.
Check the particular output you need before proposing work.

## What does one goal still need?

Start with one roadmap and an artifact ID. No previous version is needed.
For example, run these queries from the repository root to resume work on the VS Code extension release.

```sh
r=.pfdsl/roadmap.pfdsl
pfdsl graph describe "$r" ext_editing_release --json
pfdsl status ready "$r" --json
pfdsl status blocked "$r" --json
```

1. Check that `kind` is `artifact`. Read `meta.status` on the **goal itself**, then on each artifact you visit. Stop at `done`. Report `wip` as in progress, `waiting` as an external wait and `suspended` as a deliberate pause. Keep these visible even if the producer is ready for another output.
2. Follow the artifact's primary predecessor to its producer. If there is none, record the declared status and check `meta.location` and `meta.criteria` for evidence outside this graph. The absence of a producer says nothing about whether work has begun.
3. For a `todo` artifact, a matching producer in `ready` is a candidate for that output. For a blocked producer, run `graph describe` on **each** ID in its `blockedBy` and repeat from step 1. Record the alternating artifact and process IDs and the `edgeLines`. Keep dependencies traced behind work in progress, a wait or a pause separate from suggestions to start now.

Use only primary edges for prerequisites. Feedback (`>>?`) can appear in `graph describe`.
With `type: roadmap`, every artifact on an edge needs a status (V035).
Only when `type` is omitted (W006) does the CLI treat an unset input as satisfied and an unset output as eligible. Report these statuses as unrecorded.

If the model uses `baseRef`, `ref` or an external snapshot, supply [the matching reference context](reference-resolution.md) to `graph describe` and `meta get` with `--reference-context context.json`.
With only the diagram, use `graph neighbors` for the primary predecessor, `graph locate` for source lines and `meta get "$r" ID status,criteria` for the declared state. Read the raw location in the source and leave the referenced evidence unverified.

At [revision 431fb143](https://github.com/takasek/pfdsl/blob/431fb1436430f726784819a14c8eda8441cdccd0/.pfdsl/roadmap.pfdsl#L205-L210), two `blockedBy` entries on this path lead to the next two lookups.
To replay all five queries later, replace the first assignment with `snapshot=$(mktemp) && git show 431fb143:.pfdsl/roadmap.pfdsl > "$snapshot" && r=$snapshot`.

```sh
pfdsl graph describe "$r" gui_vscode_acceptance --json
pfdsl graph describe "$r" gui_vscode_candidate --json
```

```text
gui_vscode_candidate (todo) → accept_gui_vscode → gui_vscode_acceptance (todo)
                            → publish_ext_editing → ext_editing_release (todo)
```

Neither process can start. The only unmet input to `publish_ext_editing` is `gui_vscode_acceptance`.
The path ends at the pinned candidate. Check [#1445](https://github.com/takasek/pfdsl/issues/1445) for candidate preparation and version evidence.
The only ready process, `accept_mac_candidate`, belongs to a different branch.
Try `graph describe` on `standalone_release` and then `gui_mac_acceptance` instead. Here that candidate **is** relevant through `gui_mac_acceptance → publish_standalone → standalone_release`.

### Check the output, even halfway along a path

Save this as `proofs.pfdsl`.

```pfdsl
---
type: roadmap
artifact:
  a: {status: done}
  g: {status: done, criteria: First proof approved}
  h: {status: todo, criteria: Second proof approved}
  release: {status: todo, criteria: First edition published}
---
a >> P -> [g, h]
g >> Q -> release
h >>? P
```

```sh
pfdsl graph depends-on proofs.pfdsl g
pfdsl status ready proofs.pfdsl --json
pfdsl status blocked proofs.pfdsl --json
pfdsl meta get proofs.pfdsl a,g,h status
```

`P` is upstream of `g` and ready, yet only `h` needs it. For `release`, start `Q`.
Change only `g` to `suspended` and repeat. Now `Q` is blocked by `g`, and `P` is still ready only for `h`.
The same distinction holds for `wip` and `waiting`. With `g` set to `todo`, `P` can supply both proofs.

**Cost of finding the evidence.** In the extension example, `graph depends-on` returned seven IDs without the goal or their connecting edges. Matching them to one ready row, four blocked rows and a batch `meta get` still required checking the edges to establish the path and its endpoint.
Three artifact descriptions plus the same two status queries give the path, source lines and evidence link directly. This avoids matching a flat list of IDs to separate metadata and edges. The number of CLI calls can still grow with depth. On a wide graph, batch `meta get` can be cheaper than one description per artifact.
For this question the existing queries suffice.

## What changed between two roadmaps?

No goal is required. Compare the same file at two revisions. For example, with the repository history available, use the first parent of the merge and the merge itself.

```sh
rev=ddf1f0da
work=$(mktemp -d)
old="$work/before.pfdsl"
new="$work/after.pfdsl"
git show "$rev^1:.pfdsl/roadmap.pfdsl" > "$old"
git show "$rev:.pfdsl/roadmap.pfdsl" > "$new"
```

Start with `pfdsl diff "$old" "$new" --json`. Check the affected processes on **both** sides of every changed artifact, including its consumers.
Compare primary input IDs, their statuses, unmet inputs, output IDs and statuses, then membership in `ready`. Record all differences even if readiness stays the same.
Use `meta get` on each version to check what the changed IDs mean. Use the original trees for relative locations, since these temporary copies preserve only the diagrams.

For repeated comparisons, this optional shell example uses jq (tested with 1.7.1) to group the CLI results by process. It reads readiness and unmet inputs directly from the CLI.
Run it on two stable files so the queries for each version see the same contents.

```sh
pfdsl diff "$old" "$new" --json &&
for file in "$old" "$new"; do
  pfdsl graph edges "$file" --json || break
  pfdsl status list "$file" --status done,todo,wip,waiting,suspended --json || break
  pfdsl status ready "$file" --json || break
  pfdsl status blocked "$file" --json || break
done | jq -s '
def snapshot:
  . as [$graph, $list, $start, $stop]
  | INDEX($list.items[]; .id) as $status
  | INDEX($start.ready[]; .id) as $ready
  | INDEX($stop.blocked[]; .id) as $blocked
  | def ends($kind):
      map(select(.kind == $kind)
          | {key: .artifact, value: $status[.artifact].status}) | from_entries;
    $graph.edges | map(select(.kind != "feedback")) | group_by(.process)
  | map(.[0].process as $p | {key: $p, value: {
      inputs: ends("input"), unmet: ($blocked[$p].blockedBy // [] | sort),
      outputs: ends("output"), ready: ($ready | has($p))
    }}) | from_entries;
if length != 8 or any(.[]; .ok != true) then error("incomplete queries") else . end
| (.[:4] | snapshot) as $old | (.[4:] | snapshot) as $new
| ($old + $new | keys[]) as $p
| select($old[$p] != $new[$p])
| {process: $p, before: $old[$p], after: $new[$p]}
'
```

The first report is the structural diff. The following objects show only changed process rows.
A null side means the process has no primary edges on that side. A null status means the field was unset.
Feedback changes and edits to labels, descriptions or criteria alone appear in the structural diff but leave the rows unchanged.

### Reproduce the decisions

Repeat with each `rev` below. These rows distinguish the graph evidence from the planning decisions recorded in the linked pull requests.

| Revision and process | Required inputs and unmet set | Outputs | Ready | Context from the PR |
| --- | --- | --- | --- | --- |
| [#1587](https://github.com/takasek/pfdsl/pull/1587) `a83295b0` · `apply_github_adapter_design` | `adapter_plugin_split_design` stays done, none unmet | `optional_github_adapter` todo → wip | yes → no | Implementation started. Live verification remained open. |
| [#1650](https://github.com/takasek/pfdsl/pull/1650) `8714cadb` · `accept_gui_vscode` | `gui_vscode_candidate` done → todo, now unmet | `gui_vscode_acceptance` stays todo | yes → no | The old build lacked UI changes. A new candidate was needed. |
| [#1690](https://github.com/takasek/pfdsl/pull/1690) `ddf1f0da` · `switch_wiki_roadmap_source` | `artifact_reference_adoption_version` wip → done, `wiki_roadmap_ready_for_cutover` stays wip. Two unmet → one. | `wiki_roadmap_integration` stays todo | no → no | Live reference checks passed. Cutover still awaited preparation. |

None of these three processes gained or lost a required input.
In #1690 a second row shows the adoption version's producer finishing with no change in readiness. Its input was already satisfied.
For the #1690 pair, inspect the adoption version in context.

```sh
for file in "$old" "$new"; do
  pfdsl meta get "$file" artifact_reference_adoption_version status,criteria,location
done
```

For each controlled comparison, start from the original [proofs example](#check-the-output-even-halfway-along-a-path) with `g` done and `release` todo.
Use that file as the old version and change only the indicated line in a fresh copy for the new version.

- Replace `g >> Q` with `[a, g] >> Q`. The new required input `a` is already done. `Q` stays ready with no unmet inputs. Reverse the files to see a removal.
- Change the status of `release` from `todo` to `wip`, `done`, `waiting` or `suspended`. In each case `Q` leaves ready without acquiring an unmet input. The output distinguishes starting, finishing, waiting and pausing.
- Remove `h >>? P`. Only the feedback diff changes.

### Check identity before inferring progress

Compare `0aea08b9` with its first parent. Both `hover_local_graph` and `preview_focus_cue` stayed `wip`.
Compare their `label,description,criteria` with `meta get` on each side. The work moved from the hover graph to Connections and its navigation cues.
At `56c69624` the two IDs disappeared. The [transfer record](../packages/standalone/ACCEPTANCE-MAPPING.md#初回移管と後続集約の変更記録) establishes that the requirements continued under `preview_editing_usability`.
Without such evidence, report correspondence as **unknown**. An unchanged ID cannot establish identical scope, and deletion cannot establish completion or cancellation.

**Cost of finding the evidence.** The baseline used `diff` plus `status ready`, `status blocked` and a batch `meta get` on each side. Across both versions, the ready and blocked lists contained 25 entries for #1587, 22 for #1650 and 10 for #1690. Those lists omit processes with satisfied inputs and only inactive outputs.
The example uses nine CLI calls instead of seven before any follow-up on meaning. It reduces the process rows to inspect to 1, 1 and 2 while retaining the structural diff.
These counts measure lookup volume. They do not measure reading time or user error rates.
Grouping helps with repeated reviews. The existing JSON supports this without a new CLI operation or a second implementation of readiness. For a single small change, manual comparison avoids the jq dependency.
