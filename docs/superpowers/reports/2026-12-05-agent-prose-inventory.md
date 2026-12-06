# エージェント向け散文の棚卸し

測定日: 2026-12-05。
測定した版: `20a5212`（origin/main）。
目的: エージェントが作業中に読む散文の規模・構成と、最近のセッションで実際に開かれたかを測り、縮約とアブレーション評価の材料にする。
評価の設計は同じディレクトリの `2026-12-05-prose-ablation-preregistration.md` にある。

## 測り方

- 対象は `CLAUDE.md`・`AGENTS.md`・ルート指示の生成元、`.pfdsl/` の companion と bindings、配布スキルの生成元（`scripts/harness-template/`）、このリポ専用のスキルと agent、`pfdsl` スキル（`generated/skills/pfdsl`）、エージェントが作業中に参照する `docs/` の文書である。
- 生成物（`.claude/skills/pfd-*`・`.agents/`・`plugin/`・`generated/`）は生成元で数えた。ただし `pfdsl` スキルは本文の生成元が分散するため生成物で数えた。
- 「600 字超」は Unicode のコードポイント数で数えた。依頼文の「workflow.md の 600 字超 21 行」はバイト数（600 バイト超）で数えた値と一致するので、両方を載せる。
- 「しない」は文字列の出現数、Issue 参照は `#` に続く 2〜5 桁の数字の出現数である。
- 4 区分の内訳は、機構の台帳（hook・pre-commit・Make の入口・CI・`gate-check`）を実物から作り、節ごとにバイト数で見積もった推定である。行単位の正確な分類ではない。
  区分は 1 = コード・スクリプトの出力の言い直し、2 = 既存の機構が強制している、3 = 経緯・事故・過去の対応、4 = 機械では判定できない判断。

## 規模

| ファイル | バイト | 行 | 600 字超 | 600 バイト超 | 「しない」 | Issue 参照 |
|---|---:|---:|---:|---:|---:|---:|
| `.pfdsl/bindings/pfd-ops.md` | 81,538 | 422 | 3 | 33 | 76 | 6 |
| `.pfdsl/workflow.md` | 74,374 | 491 | 3 | 21 | 64 | 35 |
| `.pfdsl/pipeline.md` | 33,390 | 197 | 3 | 7 | 25 | 6 |
| `.pfdsl/roadmap.md` | 26,898 | 163 | 1 | 6 | 26 | 20 |
| `.pfdsl/bindings/pfd-retro.md` | 19,212 | 97 | 1 | 7 | 20 | 0 |
| `.pfdsl/review-perspectives.md` | 7,879 | 46 | 1 | — | 1 | 5 |
| `.pfdsl/bindings/pfd-knowledge-audit.md` | 934 | 11 | 0 | — | 0 | 0 |
| `.pfdsl/bindings/pfd-retro-patterns/`（96 件） | 311,456 | — | 3 | — | — | — |
| `CLAUDE.md` | 7,018 | 82 | 0 | — | 5 | 1 |
| `AGENTS.md` | 7,947 | 94 | 0 | — | 8 | 1 |
| `scripts/root-instructions-template/INSTRUCTIONS.md` | 7,815 | 97 | 0 | — | 7 | 1 |
| 配布 `pfd-ops/references/architecture.md` | 36,826 | 253 | 0 | 8 | 33 | 0 |
| 配布 `pfd-ops/references/github-issues-backend.md` | 21,927 | 178 | 1 | — | 19 | 0 |
| 配布 `pfd-ops/references/work-cycle.md` | 14,530 | 175 | 0 | — | 15 | 0 |
| 配布 `pfd-ops/SKILL.md` | 6,471 | 65 | 0 | — | 2 | 0 |
| 配布 `pfd-ops/references/file-based-tracker-backend.md` | 3,607 | 19 | 0 | — | 5 | 0 |
| 配布 `pfd-ops/references/scaffold/`（10 件） | 9,148 | — | 0 | — | 3 | 0 |
| 配布 `pfd-upstream-report/SKILL.md` | 14,620 | 216 | 0 | — | 12 | 0 |
| 配布 `pfd-ecosystem/SKILL.md` ＋ `kind-taxonomy.md` | 15,780 | 202 | 0 | — | 10 | 0 |
| 配布 `pfd-retro/SKILL.md` | 7,213 | 103 | 0 | — | 11 | 0 |
| 配布 `pfd-grill/SKILL.md` | 5,655 | 59 | 0 | — | 0 | 0 |
| 配布 `pfd-knowledge-audit/` | 5,825 | 63 | 0 | — | 8 | 0 |
| 配布 agent `pfd-lens.md` | 6,822 | 65 | 1 | — | 5 | 0 |
| 配布 command（3 件） | 2,427 | 36 | 0 | — | 1 | 0 |
| `pfdsl` スキル `SKILL.md` | 20,663 | 207 | 0 | — | 1 | 0 |
| `.claude/skills/distribution-review/SKILL.md` | 9,651 | 155 | 0 | — | 7 | 0 |
| `.claude/skills/prose-mechanization-audit/SKILL.md` | 9,636 | 139 | 0 | — | 6 | 5 |
| `.claude/skills/spec-stress-test/SKILL.md` | 6,718 | 71 | 0 | — | 0 | 0 |
| `.claude/skills/spec-history-finalize/SKILL.md` | 3,027 | 56 | 0 | — | 3 | 0 |
| `.claude/skills/vscode-ext-debug/SKILL.md` | 1,051 | 26 | 0 | — | 0 | 0 |
| `.claude/agents/`（4 件）＋ `pfd-implementer` の生成元 | 12,876 | 211 | 0 | — | 7 | 5 |
| `docs/distribution-review.md` | 19,640 | 118 | 0 | — | 11 | 14 |
| `docs/quality-guide.md` | 10,496 | 60 | 0 | — | 8 | 0 |
| `docs/review-perspectives.md` | 7,951 | 42 | 0 | — | 2 | 0 |
| `docs/generated-conflict-repair.md` | 5,657 | 66 | 0 | — | 0 | 0 |
| `docs/reference-resolution.md` | 5,323 | 92 | 0 | — | 0 | 0 |

「—」は測っていない欄である。
事例置き場（`pfd-retro-patterns/`）を除く合計は約 52 万バイト、事例置き場を含めると約 84 万バイトになる。

## 4 区分の内訳（推定）

| ファイル | 対象バイト | 区分1 | 区分2 | 区分3 | 区分4 |
|---|---:|---:|---:|---:|---:|
| `.pfdsl/bindings/pfd-ops.md`（#1651 が扱う 2 節 13.5KB を除く） | 68,032 | 7% | 6% | 9% | 78% |
| `.pfdsl/workflow.md` | 74,374 | 24% | 12% | 14% | 50% |
| `.pfdsl/pipeline.md` | 33,390 | 55% | 2% | 7% | 36% |
| `.pfdsl/roadmap.md` | 26,898 | 31% | 6% | 14% | 49% |
| `.pfdsl/bindings/pfd-retro.md` | 19,212 | 8% | 4% | 2% | 86% |
| `.pfdsl/review-perspectives.md` | 7,879 | 1% | 10% | 31%※ | 58% |
| `CLAUDE.md` | 7,018 | 27% | 17% | 1% | 55% |
| 配布 `architecture.md` | 36,826 | 20% | 2% | 4% | 74% |
| 配布 `github-issues-backend.md` | 21,927 | 43% | 0% | 1% | 56% |
| 配布 `work-cycle.md` | 14,530 | 10% | 0% | 0% | 90% |
| 配布 `pfd-ops/SKILL.md` | 6,471 | 8% | 0% | 0% | 92% |
| 配布 `pfd-retro/SKILL.md` | 7,213 | 5% | 0% | 0% | 95% |
| 配布 `pfd-upstream-report/SKILL.md` | 14,620 | 10% | 0% | 0% | 90% |
| 配布 `pfd-ecosystem/SKILL.md` | 10,971 | 15% | 0% | 4% | 81% |
| `distribution-review/SKILL.md` | 9,651 | 10% | 8% | 10% | 72% |
| `prose-mechanization-audit/SKILL.md` | 9,636 | 10% | 5% | 8% | 77% |
| `docs/distribution-review.md` | 19,640 | 13% | 2% | 27% | 58% |

※ `review-perspectives.md` の区分3は、この目録が保持するための事例であり、機械的に消す対象ではない。

読み取れることは次のとおりである。

- 区分1が大きいのは `pipeline.md`（関数単位でコードと harness inventory を言い直している）、配布 `github-issues-backend.md`（sweep workflow と監査の内部）、`roadmap.md`（`cycle-status` の出力）、`workflow.md` の生成物の節である。
- 区分2は配布スキルでほぼ 0 である。このリポの hook と CI は採用先では走らないため、配布本文が機構の説明をしていればそれは区分1になる。
- 区分3は `workflow.md`（35 個の Issue 参照の大半）と `docs/distribution-review.md` に偏る。
- `pfd-ops.md` と `pfd-retro.md` は判断の記述（区分4）が大半で、縮めるには削除より書き直し（1 文 1 行、重複の統合）が効く。

## 機構の台帳（要約）

縮約で「区分2」と判定した根拠の機構は次のとおりである。
メッセージは実物で確かめた。

- PreToolUse hook: `closes-create-guard`（`gh pr create` の本文に閉じる参照も `no-issue:` も無ければ ask）、`roadmap-publish-guard`（公開 process の追加に ask）、`generated-root-instructions-guard`（`CLAUDE.md`・`AGENTS.md` の直接編集を deny し、生成元と `make gen-plugin` を示す）。
- PostToolUse hook: `managed-issue-reminder`（`flow:managed` issue の作成後に roadmap への登録を advisory）。
- SessionStart: `setup-completion.mjs check` が失敗すれば `make setup`。
- pre-commit: default branch へのコミット拒否、`check-drift-gates --with-biome`（Biome は `make format` を、生成物の drift は再生成コマンドを示す）、`md-linebreaks`（違反行を示すが、規則とフェンスでの回避は示さない）。
- Make: `test`・`check-docs`・`push`（`test`・`typecheck`・`lint`・`check-docs`・生成物検査の後に push）・`release`（spec-history・配布レビュー記録の検査）。
- CI: test・gen-plugin と pfd-ops install の drift・`Closes`/`no-issue:` の参照・コミット件名・roadmap 登録。
- `gate-check.mjs`（手動の終端ゲート）。

`md-linebreaks` は規則そのものを出力しないため、ルート指示の改行規則は 1 行で残す。

## 成り立たなくなった記述の候補

推定の段階で見つかったもので、縮約の各 PR で実物を確かめて扱う。

1. `workflow.md` 222 行目は「粒度拡張の経緯は `scripts/pre-commit` の当該コメントが一次情報」とするが、`scripts/pre-commit` に該当するコメントは無い。drift gate は `scripts/lib/drift-gates.mjs` へ移っている。
2. `distribution-review/SKILL.md` 28 行目の「22ファイル・約1,000行」は、現在の配布物（30 ファイル・約 5,300 行）と合わない。
3. `prose-mechanization-audit`（`PLUGIN_SKILL_DIRS`）、`distribution-review`（`assemblePluginDistIndependent`）、`workflow.md` 380 行目（`PLUGIN_AGENT_FILES`）は、`gen-plugin.mjs` が「Legacy names」とする旧名を指す。実体の一覧は `scripts/lib/harness-inventory.mjs` にある。参照は解決するので、壊れてはいない。
4. `pfd-ops.md` 16〜22 行目は `check-scaffold-sync` を手で走らせる手順だが、scaffold は gen-plugin の出力で drift gate と CI が検査する。重複であり誤りではない。
5. `workflow.md` 136 行目の「コミット直前に確認」は、記録先を PR 本文とする 126 行目と食い違う。コミットのトレーラーに記録していた頃の文言とみられる。
6. `roadmap.md` 80 行目の「ビルド未完了でも FAIL は 2 項目だけ（#560）」は、`gate-check` に後から足された項目と合わない可能性がある。未確認。

## 最近のセッションで開かれたか

2026-10-31 から 2026-12-05 までの pfdsl の Claude Code セッション 15 件の transcript から、ツール呼び出しを数えた。
14 件はセッションの開始まで遡った。
「Issues と PRs の整理」の 1 件は新しい側の約 600 イベントだけで、開始から約 6 時間分を含まない。

数え方は次のとおりである。

- 「読んだ」は Read ツールと、`cat`・`sed`・`head`・`tail`・`awk`・`git show <rev>:<path>` でファイルを指したもの。
- 「検索した」は Grep ツールと、`grep`・`rg` でファイルを指したもの。
- ハーネスが自動で読み込むもの（`CLAUDE.md`、Skill ツールで呼んだ `SKILL.md`、スキル一覧の description）は読み取りとして現れない。
- subagent の中のツール呼び出しは、transcript に現れた分だけを数えた。CLI セッションでは大半が現れない。

| ファイル | 読んだセッション | 読んだ回数 | 検索したセッション |
|---|---:|---:|---:|
| `.pfdsl/bindings/pfd-ops.md` | 13 / 15 | 54 | 12 |
| `.pfdsl/workflow.md` | 13 / 15 | 29 | 11 |
| `docs/spec/spec.md` | 5 / 15 | 20 | 6 |
| `docs/adr/*` | 4 / 15 | 62（52 は ADR を編集した 1 件） | 4 |
| `pfdsl` スキルの `references/spec.md` | 2 / 15 | 8 | 1 |
| `.pfdsl/roadmap.md` | 2 / 15 | 4 | 1 |
| `.pfdsl/review-perspectives.md` | 1 / 15 | 2 | 0 |
| `.pfdsl/pipeline.md` | 1 / 15 | 1 | 0 |
| `.pfdsl/bindings/pfd-retro.md` | 1 / 15 | 1 | 1 |
| `.pfdsl/bindings/pfd-knowledge-audit.md` | 1 / 15 | 1 | 1 |
| 配布 `pfd-ops` の `architecture.md`・`github-issues-backend.md`・`SKILL.md` | 各 1 / 15 | 各 1 | 0〜1 |
| `distribution-review/SKILL.md`・`docs/distribution-review.md` | 各 1 / 15 | 各 1 | 0〜1 |
| `docs/reference-resolution.md` | 1 / 15 | 1 | 0 |

`pfd-ops.md` と `workflow.md` は、ほぼ全セッションが開いた。
開き方は、`grep '^#'` で見出しを引いてから、必要な節だけを `sed`・`awk` で切り出す形が大半だった。
節単位で読まれるので、節の見出しが内容を表し、節が自己完結していることが効く。
`spec.md` は仕様を扱った 5 件だけが開き、うち 4 件は `scripts/get-spec-id.mjs` で必要なブロックだけを引いていた。

一度も開かれなかったものは次のとおりである。

- `AGENTS.md` とルート指示の生成元（`AGENTS.md` は Codex が自動で読み込む。今回の 15 件はすべて Claude Code）。
- `.pfdsl/bindings/pfd-retro-patterns/` の全 97 件。
- `.claude/agents/` の 6 件。subagent の種類としても一度も使われず、subagent は 41 件が `general-purpose` か種類の指定なし、2 件が `web-fetch` だった。
- `docs/review-perspectives.md`・`docs/generated-conflict-repair.md`・`docs/quality-guide.md`（subagent の検索 1 回を除く）。
- 配布スキルの大半（`pfd-ecosystem`・`pfd-grill`・`pfd-retro`・`pfd-upstream-report`・`work-cycle.md`）と、`spec-stress-test`・`spec-history-finalize`。

Skill ツールで呼ばれたのは、`pfd-ops` が 3 件、`pfd-knowledge-audit` と `vscode-ext-debug` が各 1 件だった。
`pfdsl`・`pfd-retro`・`pfd-cycle` は呼ばれなかった。

この結果の限界は次のとおりである。

- 自動で読み込まれる `CLAUDE.md` とスキル一覧は、毎セッション文脈に入るが、この数え方では現れない。縮約の優先度はこちらが高い。
- 「開かれなかった」は「不要」を意味しない。レビューや監査など、15 件に現れなかった種類の作業で読まれる文書がある。削除はアブレーション評価と刈り込み規則で決める。

## 縮約の優先順位

削れる量（区分1〜3）と、毎セッション読み込まれるかで並べた。

1. `CLAUDE.md`・`AGENTS.md` のセットアップと検査コマンド（毎セッション system prompt に入る）。
2. `workflow.md` の生成物の節（約 16KB、区分1・2）と経緯（区分3）。
3. `pipeline.md` の変換境界と配布チェーンの節（約 15KB、区分1）。
4. `pfd-ops.md` の残りの節の経緯と重複（区分3と、区分4の書き直し）。
5. 配布 `architecture.md` の移行状態の説明（約 6KB、`check-install-sync.mjs` の `describeMigration` が同じ文を出力する）。
6. `roadmap.md`・配布 `github-issues-backend.md`・`docs/distribution-review.md`。今回の PR 群には含めず、次の回に回す。
