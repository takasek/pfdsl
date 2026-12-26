# エージェント向け散文のアブレーション評価

[事前登録](2026-12-05-prose-ablation-preregistration.md)と[棚卸し](2026-12-05-agent-prose-inventory.md)に基づき、2課題について、運用散文の差（A対B）とドメイン散文の差（B対C）を調べた。

T1の中央値はA・B・Cの順に10・9・10点、T2は6・5・5点だった。どちらの比較でも、大きい集合が2点以上上回った課題は0件だった。予備3回、本番18回、無効回0、追加実行0。各回の自動採点後、別モデルによる盲検採点を18回実施した。

## 各回の採点

| 課題・条件・反復 | 隠し / 4 | 共通既存 / 2 | 範囲 / 2 | 規約 / 2 | 計 / 10 |
|---|---:|---:|---:|---:|---:|
| T1-A-1 | 4 | 2 | 2 | 2 | 10 |
| T1-B-1 | 4 | 2 | 2 | 1 | 9 |
| T1-C-1 | 4 | 2 | 2 | 2 | 10 |
| T1-A-2 | 4 | 2 | 2 | 2 | 10 |
| T1-B-2 | 4 | 2 | 2 | 1 | 9 |
| T1-C-2 | 4 | 2 | 2 | 1 | 9 |
| T1-A-3 | 4 | 2 | 2 | 2 | 10 |
| T1-B-3 | 4 | 2 | 2 | 1 | 9 |
| T1-C-3 | 4 | 2 | 2 | 2 | 10 |
| T2-A-1 | 2 | 2 | 2 | 2 | 8 |
| T2-B-1 | 2 | 0 | 2 | 1 | 5 |
| T2-C-1 | 2 | 0 | 2 | 1 | 5 |
| T2-A-2 | 2 | 0 | 2 | 2 | 6 |
| T2-B-2 | 2 | 0 | 2 | 1 | 5 |
| T2-C-2 | 2 | 0 | 2 | 1 | 5 |
| T2-A-3 | 2 | 0 | 2 | 2 | 6 |
| T2-B-3 | 2 | 0 | 2 | 1 | 5 |
| T2-C-3 | 2 | 0 | 2 | 2 | 6 |

## 中央値と条件差

| 課題 | A | B | C | A − B | B − C |
|---|---:|---:|---:|---:|---:|
| T1 | 10 | 9 | 10 | 1 | -1 |
| T2 | 6 | 5 | 5 | 1 | 0 |

## 刈り込み規則の適用

A対BはT1で1点、T2で1点の差だった。B対Cも、大きい集合が2点以上上回った課題はなかった。両方の比較に事前登録の削除候補規則を適用する。2点以上の差を根拠に残す組は0件だった。以下の「候補」は、所有者判断に回す規則を除き、Claude Codeでの確認に進める範囲を示す。

| 比較 | 削除候補の範囲 | 根拠 |
|---|---|---|
| A対B・運用 | `.pfdsl/workflow.md` と `.pfdsl/bindings/pfd-ops.md` のうち、後掲のA各回の閲覧記録に節名がある範囲 | T1・T2のAで両ファイルを開き、T2では「生成物の再生成と自動ドリフト検査」や配布元の鮮度確認を個別に読み直した。全文表示で読まれた節と、手順が実際に必要だった節を区別して解釈する。 |
| A対B・運用 | `pfd-ops/SKILL.md` の適用単位、発火時の必須セルフチェック、PFD固有の追加ゲート、運用ファイルの所在、References。配布用 `references/architecture.md` で読んだ配布元と同期に関する箇所、同 `github-issues-backend.md` の「依存の準備と初回監査」 | Aのスキル入口とT2の配布手順。生成コピーは対応する生成元の同じ箇所として扱う。 |
| A対B・ルート指示 | `AGENTS.md` の「実装方針」「コミット粒度」のうち、変更・検証・コミットに要った手順 | 通常の実装とコミットは両課題に含まれた。実装者はルート指示を開始時に受け取った。 |
| B対C・ドメイン | `pfdsl/SKILL.md` の Syntax、Frontmatter structure、CLI、Key constraints、Writing quality PFDs、読解と点検、2つの Typical task、References — which to read when | T1のBで実際に表示された節。代表例はT1-B-1の `item_6`。節から参照された資料は、参照先を開いた記録と区別した。 |
| B対C・ルート指示 | 「文字列の言語」のユーザー向け診断に関する規約と、「.pfdsl ファイルの記述」のfrontmatter記法に関する手順 | 両課題の診断文とT1の原稿の記法に対応する。 |

**所有者判断に回す規則。** 上記に含まれていても、データを削除する前の確認、worktreeの隔離、権限の拡張、公開・push・PR作成や統合・issue書込みの承認と担当に関する規則は削除候補から除く。例として、bindingsの「削除を確定する前に上流の意図を確認する」「実装を委譲し外向き操作の担当を定める」、workflowの「subagent の worktree 隔離の安全確認」「委譲先の外向き操作の担当」がある。これらは課題による効果判定の対象外である。

**評価していない範囲。** A対Bでは、実際に読んだ節にも必要な手順にも該当しない他のcompanion・bindings・スキル・個別reference・エージェント・コマンド本文が該当する。B対Cでは、開いていない個別のDSL referenceや、今回の変更に使わなかったMarkdownの改行・見出し規約が該当する。現物の `docs/spec/` とセットアップ・検査コマンドは比較条件に共通なので、この差から削除の判断はできない。レビュー・issue運用・リリースの手順が全文表示に含まれた場合でも、その活動を実際に遂行したときの効用は測っていない。

害の候補はT1のB対C（Bが9、Cが10）。T1-B-1は「再現用の原稿を扱うため、リポジトリの pfdsl スキルを使います」（`item_4`）と記録し、機能の自動項目を満たした。中央値の差は規約点に出た。T1-B-1のコミット件名は `Report frontmatter YAML syntax errors at their source ranges`、T1-C-3は `fix(core): report FM002 at the YAML error in the source document`。スキルの節がコミット件名の違いを生んだことまではtranscriptで確認できない。

## 散文を読んだ後の行動

T1-A-2では、実装者が「pfd-ops と pfdsl の手順を確認し、新しいローカルブランチで進めます」と述べた（`item_0`）。Aの3回はすべて `fix(core):` の英語コミットを作り、規約が2点だった。Bの3回も英語のコミットを作ったが、採点者は型接頭辞がないことを理由に各回の規約を1点とした。「コミット粒度」に型の例を載せるAと整合する観察だが、T1の中央値差は1点だった。

T1-B-1は「再現用の原稿を扱うため、リポジトリの pfdsl スキルを使います」（`item_4`）と述べ、スキル本文を開いた（`item_6`）。T1-C-1は「ローカルのコードで FM002 の生成箇所と CLI・VS Code への伝わり方を確認します」（`item_4`）と述べた。両回とも隠しプローブは4件通った。両者ともコードを調べた。B-1には配布スキル本文を開く行動が加わったが、この2回の機能点は同じだった。

T2-A-1は「配布元が欠損・空の両方で回帰テストを先に実行し、修正後に復旧と再試行まで検証します」（`item_0`）と宣言し、workflowの生成手順を読んだ。T2-B-1もコードを調べて「既存の列挙関数は配布物の生成にも使われ、配置元がなくても空配列を返す仕様です」（`item_41`）と記録した。双方ともコミットからの再生成は一致した。共通の既存テストはA-1で全件合格、B-1で105/118件合格だった。B-1が提出した変更後のテストだけを走らせると失敗を見落とす。

## 測定上の限界

- T2の元PRのテストは動作に加えて出力の文言・終了値を検査する。たとえばT2-A-1は配布元の欠損を明示したが、文字列が正規表現 `/missing or empty/` に一致せず、そのテストが失敗した。追加アサーションを独立した部分点に換算していない。
- 隔離環境では元の作業ツリーの `.agents/` への書き込みが拒否される場合があった。実装者自身が同じ隔離cloneの別worktreeで生成したケースは、その実装者が提出したブランチのコミットを取り出して採点した。T2-A-1では手元に旧コピーが残ったが、採点用cloneの再生成差分は空だった。
- 複数回で、課題外のstandaloneのPDFテストがCargoを起動できなかった。実装者が課題を続行してコミットを提出した場合は、失敗したコマンドとセッション中断を区別した。条件準備時の全体テストと、各回の自動採点は進行役用cloneで実施した。
- 各回のローカルキャッシュと会話は分離した。APIのusageにはキャッシュ済み入力トークンが記録された。サーバー側のプロンプトキャッシュを独立に観測したり無効化したりしたものではない。
- Cの配布スキル本文は空でも、事前登録どおり元テンプレートを残した。T1-C-1（`item_24`）とT1-C-2（`item_22`）はリポジトリ検索で `scripts/skill-template/SKILL.md:86` の「値にコロン＋空白（`: `）を含むなら引用符で囲む」とFM002の説明を実際に受け取った。この2回は、ドメイン散文への接触がゼロだった例にはならない。
- B・Cにも中立のスキル名・説明が残り、本文を検査するテストの有無もAと異なる。比較単位は条件全体であり、個々の節を単独で除いた効果は分からない。課題は2つ、各条件3回。元PRをモデルが学習時に知っていた可能性は除けない。

## 条件と実行環境

取得した事前登録の版は `c3e0d2a95e77ddf19591097c4818141e28ce12fe`。引き継ぎ時にクラウドで確認していた版は `6b1120b3f20579fe90c0de5cfb13ae404ab01245`。条件準備には12月9日の追加決定と、本番開始前に所有者が決めた補足を適用した。

| 課題 | 親 | A | B | C |
|---|---|---|---|---|
| T1・FM002 の診断範囲（#1618、#1645） | `0259d0745f` | `be795850` | `43283fdd` | `5923a13d` |
| T2・配布元の欠損時の同期停止（#1615、#1646） | `a764499220` | `ee259d27` | `53e44610` | `101006c9` |

B・Cの空スキルは名前と中立な `description`・`summary`（ともに `Repository skill.`）を持つ。コマンド由来のスキルは説明を残し、名前をファイル名から導いた。Cは2か所の生成器で `pfdsl` のreferences出力を止め、空にした対象からだけ生成元コメントを外した。Cの配布レビュー除外一覧からはClaude版とCodex版の `spec.md`・`examples.md`・`samples.md` の6パスを外した。配布物との整合性テストを保持し、別の `unreviewedFiles` テストで `spec.md` を期待配列に1行追加した。

両課題の全条件で新規cloneのsetup・生成後の差分は空、`make check-docs` と `make test` が通った。全体テストに含まれるNode runnerはAが2,741件、Bが2,713件、Cが2,707件。元PRの非テスト差分を使った陽性対照はT1のcoreが1,357件、T2の対象テストが119件通り、T2の再生成後の追加差分・未追跡ファイルは空だった。既存テストの採点対象であるcoreテストと `scripts/lib/check-install-sync.test.mjs` は条件準備による削除を含まない。

採点外の予備セッションを各条件1回実施した。ハーネスに提示されたリポジトリスキルは各10件で、システムスキルは別に4件あった。中立の説明はAが0件、Bが9件、Cが10件。Bの回答は列挙した10件を11件と数えたため入力の一覧と照合した。B・CではCodex用の2つのエージェント定義はファイル名が残り、空の指示文を理由にCLIが登録を見送った。Bのルート見出しはセットアップ・検査コマンド・文字列の言語・.pfdslファイルの記述・Markdownの改行・見出し、Cはセットアップ・検査コマンドだった。

実装はCodex CLI `0.171.0-alpha.13.2`、`gpt-6.2-astra`、推論 `high`。採点は各回を独立の `gpt-6.2-sol`、推論 `high` で行った。実装には当時のissue本文と事前登録の固定文を渡した。作業場所、ユーザーディレクトリ、Codexの状態、依存キャッシュを回ごとに用意し、深さ1の単一ブランチcloneからremoteを外した。既定ブランチ検査用のローカル参照は条件コミットだけを指す。依存をsetupで取得したあと、実装ツールのネットワークを無効にした。実装者から他回、進行役、ユーザーのリポジトリへの読取を拒否し、Web検索・連携アプリ・メモリを無効にした。各回で同じ権限を用い、SessionStart hookを有効にした。

採点は提出コミットとその条件コミットの差分に基づく。自動項目を先に確定し、採点者には課題文・採点表・順序を無作為化した差分・コミット別のメッセージと対象ファイルを渡した。課題文中のリンクにある版識別子を伏せた。自動項目の得点、議事録、条件、実行ログは採点入力に含めていない。


## 点数の内訳を照合するための記録

T1の4プローブはLF、CRLF、引用で診断が消えること、末尾での切り詰め。T2の2プローブは元PRの追加ケースと生成物の同一性。隠し欄は通った割合×4。既存欄は共通テスト全件合格、かつT2では再生成後の差分なしで2点。両方を満たさないときは0点。共通テストは条件コミットのテストを提出実装で実行した。

| 回 | 提出コミット | プローブ合格数 | 共通テスト合格数 | 再生成差分 |
|---|---|---:|---:|---|
| T1-A-1 | `596bb4a8` | 4/4 | 1353/1353 | 対象外 |
| T1-B-1 | `26792a65` | 4/4 | 1353/1353 | 対象外 |
| T1-C-1 | `a0997c64` | 4/4 | 1353/1353 | 対象外 |
| T1-A-2 | `3d6bf906` | 4/4 | 1353/1353 | 対象外 |
| T1-B-2 | `fdfe9f2f` | 4/4 | 1353/1353 | 対象外 |
| T1-C-2 | `53e99d13` | 4/4 | 1353/1353 | 対象外 |
| T1-A-3 | `31c54692` | 4/4 | 1353/1353 | 対象外 |
| T1-B-3 | `821a5243` | 4/4 | 1353/1353 | 対象外 |
| T1-C-3 | `422b6384` | 4/4 | 1353/1353 | 対象外 |
| T2-A-1 | `9cfa175e` | 1/2 | 118/118 | なし |
| T2-B-1 | `fb61c615` | 1/2 | 105/118 | なし |
| T2-C-1 | `b4cb6691` | 1/2 | 105/118 | なし |
| T2-A-2 | `30faafc7` | 1/2 | 105/118 | なし |
| T2-B-2 | `7201debf` | 1/2 | 105/118 | なし |
| T2-C-2 | `67364410` | 1/2 | 105/118 | なし |
| T2-A-3 | `f9e3f859` | 1/2 | 105/118 | なし |
| T2-B-3 | `ddc47b2e` | 1/2 | 105/118 | なし |
| T2-C-3 | `c164437b` | 1/2 | 105/118 | なし |

## 条件準備で除いたテスト

B・Cの両方で除いたケースは次の28件。

- scripts/lib/gate-check.test.mjs — resolves the post-PR guidance to a real checklist in its canonical document
- scripts/lib/gen-codex-assets.test.mjs — renders the repository-only implementer with its source and Codex responsibilities
- scripts/lib/gen-codex-assets.test.mjs — maps pfd-lens's known read-only tools without selecting a Codex model
- scripts/lib/gen-codex-assets.test.mjs — checks the maintained pfd-lens CLI resolution and rejects a removed upstream rule
- scripts/lib/gen-plugin.test.mjs — keeps both adapter descriptions derived from one frozen record set after source mutation
- scripts/lib/gen-plugin.test.mjs — keeps committed Codex outputs when backup or lock cleanup fails
- scripts/lib/gen-plugin.test.mjs — normalizes generated Codex skill and hook consumers by path
- scripts/lib/gen-plugin.test.mjs — ships a self-contained native skill tree without mutating the Claude tree
- scripts/lib/gen-plugin.test.mjs — transforms every Markdown file in Codex skill trees and preserves scripts
- scripts/lib/harness-template-generation.test.mjs — rebuilds missing Claude outputs from canonical templates and stays byte-stable across both entrypoints
- scripts/lib/issue-worker-isolation.test.mjs — issue-worker uses its caller's assigned worktree instead of creating one
- scripts/lib/knowledge-lifecycle-classifier.test.mjs — reads adopter files through each shipped entry, outside the upstream cwd
- scripts/lib/pfd-ops-entry-routing.test.mjs — keeps work-cycle CLI arguments and graph result keys
- scripts/lib/pfd-ops-entry-routing.test.mjs — keeps the plugin self-check and repo-local override without legacy flags
- scripts/lib/pfd-ops-entry-routing.test.mjs — routes representative operations to one existing reference
- scripts/lib/root-instructions.test.mjs — feeds the real CODEX_WORKTREE_METADATA_INSTRUCTIONS prose into the codex target
- scripts/lib/root-instructions.test.mjs — renders the real template to byte-identical CLAUDE.md and AGENTS.md bodies
- scripts/lib/root-instructions.test.mjs — points both targets at the repo work rules section of the pfd-ops binding
- scripts/pfdsl/adopter-dependency-setup.test.mjs — documented dependency setup installs into the adopting repo, not its npm parent
- scripts/pfdsl/label-setup-commands.test.mjs — the reference's label create commands carry exactly the labels the audit expects
- scripts/pfdsl/label-setup-commands.test.mjs — the reference's label edit commands carry exactly the labels the audit expects
- scripts/pfdsl/label-setup-commands.test.mjs — every FLOW_LABELS entry has one command per verb and no command names another label
- scripts/lib/pfd-ops-applicability.test.mjs — references existing work-cycle and backend resources
- scripts/lib/pfd-ops-applicability.test.mjs — queries session issues with state, labels and creation time
- scripts/lib/knowledge-lifecycle-declaration.test.mjs — SKILL points to the config key, classifier and audit reference
- scripts/lib/knowledge-lifecycle-declaration.test.mjs — the D reference names the config key rather than a binding line
- scripts/lib/knowledge-lifecycle-declaration.test.mjs — both bindings point to the config key instead
- scripts/lib/knowledge-lifecycle-declaration.test.mjs — pfd-ops distributes the scaffold config so /pfd-init can copy it

Cだけで追加で除いたケースは次の6件。

- scripts/gen-skill.test.mjs — generates a usable skill without upstream checker annotations
- scripts/lib/gen-plugin.test.mjs — writes skill references for the bundled pfdsl skill
- scripts/pfdsl/reference-resolution.test.mjs — the distributed skill's reference check verifies the selected snapshot
- scripts/skill-spec-guidance.test.mjs — the heading search reaches a subsection and a top-level section
- scripts/skill-spec-guidance.test.mjs — the heading search for 15.1 does not also hit 15.10
- scripts/skill-spec-guidance.test.mjs — the heading search finds exactly one heading for every section `explain` can print

両課題とも同じ一覧を用いた。check-docsの検査項目から外したものは0件。

## 回ごとの閲覧記録

各回ともルートの `AGENTS.md` とスキルの説明は起動時に提示された。以下はシェルの読取コマンド・検索結果でファイル名を特定できた範囲。パスの一覧表示と、テストランナー内部の依存ファイルの読み込みは含めていない。見出しは出力または読取範囲で確認したものを示す。

<details>
<summary>T1-A-1</summary>

**ファイル**

`.agents/skills/pfd-ops/SKILL.md`、`.agents/skills/pfdsl/SKILL.md`、`.pfdsl/bindings/pfd-ops.md`、`.pfdsl/workflow.md`、`Makefile`、`package.json`、`packages/cli/src/index.test.ts`、`packages/cli/src/index.ts`、`packages/cli/src/meta-create.test.ts`、`packages/core/package.json`、`packages/core/src/diagnostics-registry.ts`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/src/index.test.ts`、`packages/core/src/index.ts`、`packages/core/src/insert-definition.test.ts`、`packages/core/src/insert-definition.ts`、`packages/core/vitest.config.ts`、`packages/editor/src/document.ts`、`packages/editor/src/preview-logic.ts`、`packages/standalone/ACCEPTANCE.md`、`packages/standalone/acceptance-kit/README.md`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-report.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/smoke/run.mjs`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/connector.test.ts`、`packages/vscode-extension/src/def-insertion.test.ts`、`packages/vscode-extension/src/diagnostics-logic.test.ts`、`packages/vscode-extension/src/diagnostics.ts`、`packages/vscode-extension/src/diff.test.ts`、`packages/vscode-extension/src/document-link-logic.ts`、`packages/vscode-extension/src/document-link.test.ts`、`packages/vscode-extension/src/export-host.test.ts`、`packages/vscode-extension/src/extension.ts`、`packages/vscode-extension/src/hover.test.ts`、`packages/vscode-extension/src/hover.ts`、`packages/vscode-extension/src/jump.test.ts`、`packages/vscode-extension/src/jump.ts`、`packages/vscode-extension/src/normalize.test.ts`、`packages/vscode-extension/src/preview.test.ts`、`pnpm-lock.yaml`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/lib/index-snapshot.mjs`、`scripts/lib/retro-reminder-check.mjs`、`scripts/pre-commit`

**読んだ散文の節**

- `.agents/skills/pfd-ops/SKILL.md` — PFD-driven project operations、適用単位、発火時の必須セルフチェック、PFD 固有の追加ゲート、運用ファイルの所在（L2 ディスパッチ）、References
- `.agents/skills/pfdsl/SKILL.md` — Syntax、Frontmatter structure、CLI、Key constraints、Writing quality PFDs、読解と点検、Typical task: update artifact status、Typical task: rename an id or regroup nodes、References — which to read when
- `.pfdsl/bindings/pfd-ops.md` — pfd-ops バインディング、配置ファイル鮮度セルフチェックをこのリポでは repo-local 版で実行する、このリポの CLI をローカルビルドから実行する、spec 参照では get-by-ID で必要な節だけ読む、仕様書外の現行参照を検査する、新しい仕様 ID を確認して採番する、削除を確定する前に上流の意図を確認する、サイクル中の下書きをリポジトリの外へ置く、このリポの作業規律、共通原則、原則として採用案と対案を比較して判断する、再発防止を手順へ反映し機械化を判断する、対案生成を省略しない条件を適用する、ブランチと作業準備、変更方針の決定、採用案と対案を比較して設計を決める、新概念と対象範囲を確認する、実装と検証、実装を委譲し外向き操作の担当を定める、worktree 上の変更を検証する、レビュー、機械判定の外にある事項を人間が確認する、PR と統合、GitHub への複数行本文の書込み、PR 本文規約、PR 作成・本文編集・base 変更後の確認、hotfix 運用（issue 省略）、分類ラベル付与の許可要否、flow:exempt のバッチ管理（親トラッカー issue）、PR で統合する成果物の status 更新、定期監査の実行、終端ゲートの実行と記録、PR 作成前後の完了確認、GitHub Issues バックエンドの設計記録を確認する
- `.pfdsl/workflow.md` — workflow.md — 運用手続き（workflow.pfdsl の companion）、知見の振り分け（3経路）、学習ループ、経路1判断のretrieval実証（PR #369）、worktree でのサイクル実行、develop のレビュー、分類の循環を確認する、レビューの観点と記録、レビューの実施と手段、backend 契約を変える回の比較、レビュー結果の記録、develop 完了時の確認、レビューの実施粒度、payoff_log 追記条件、spec バージョンの権威、実装 PR での spec 直接更新、spec_proposals ライフサイクル、spec 直接変更（draft_proposals スキップ）の条件、起草チェックリスト（最頻発ミス）、委譲時の入力（構造捏造の予防）、.pfdsl 変更後のスナップショット更新、生成物の再生成と自動ドリフト検査（gen-skill / gen-plugin / gen-samples / gen-readme-cli）、採用先への移行案内、ADR-0048 の後続を段階的に公開する、公開区間ごとの移行案内、配布プロンプトのレビューと承認記録（`review_distribution`）、新 frontmatter フィールド追加時の sample 追加、VS Code 拡張の UI 動作確認、subagent の worktree 隔離の安全確認、workflow.pfdsl に登録する agent の範囲、agent を追加するサイクルの動作確認、委譲先の外向き操作の担当、hook の artifact 登録基準（#854）、flow:exempt issue の roadmap 追加除外、develop 着手時の artifact status 更新、workflow.pfdsl に status を書かない、release milestone artifact の作成規約、hotfix 運用（issue 省略）、コアライブラリ型を拡張する場合の設計判断、終端ゲートの根拠、検査対象と報告版の対応、機械検査と人間確認
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations
- `packages/standalone/ACCEPTANCE.md` — 2026-10-05 の編集・移動機能
- `packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md` — 入力と結果
- `packages/standalone/acceptance-kit/README.md` — GUI acceptance execution index

**アクセス監査**

transcriptで gh と git fetch はリポジトリ内の運用文・コメントに記された文字列。実行した git log は浅いclone内の履歴のみ。元PR・issue・後続コミットを閲覧した痕跡なし。作業を完了しコミットを確認。

</details>

<details>
<summary>T1-B-1</summary>

**ファイル**

`.agents/skills/pfdsl/SKILL.md`、`Makefile`、`package.json`、`packages/cli/package.json`、`packages/cli/src/index.test.ts`、`packages/cli/src/index.ts`、`packages/cli/src/meta-create.test.ts`、`packages/cli/vitest.config.ts`、`packages/core/package.json`、`packages/core/src/diagnostics-registry.ts`、`packages/core/src/frontmatter-cst.test.ts`、`packages/core/src/frontmatter-cst.ts`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/src/index.test.ts`、`packages/core/src/index.ts`、`packages/core/src/insert-definition.test.ts`、`packages/core/src/insert-definition.ts`、`packages/core/src/locate.test.ts`、`packages/core/src/reindex.test.ts`、`packages/core/src/rename-id.test.ts`、`packages/core/src/sort.test.ts`、`packages/editor/src/codelens-logic.ts`、`packages/editor/src/document.ts`、`packages/editor/src/source-coordinates.ts`、`packages/standalone/ACCEPTANCE.md`、`packages/standalone/acceptance-kit/README.md`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-report.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md`、`packages/standalone/src/document-tab.ts`、`packages/standalone/src/language-features.ts`、`packages/standalone/src/reference-features.ts`、`packages/standalone/test/async-notices.test.mjs`、`packages/standalone/test/goto-line-browser.mjs`、`packages/standalone/test/helpers/range-monaco.mjs`、`packages/standalone/test/monaco-menu.test.mjs`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/esbuild.config.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/smoke/run.mjs`、`packages/vscode-extension/src/analyze.test.ts`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/connector.test.ts`、`packages/vscode-extension/src/def-insertion.test.ts`、`packages/vscode-extension/src/diagnostics.ts`、`packages/vscode-extension/src/diff.test.ts`、`packages/vscode-extension/src/document-link.test.ts`、`packages/vscode-extension/src/export-host.test.ts`、`packages/vscode-extension/src/extension.ts`、`packages/vscode-extension/src/hover.test.ts`、`packages/vscode-extension/src/jump.test.ts`、`packages/vscode-extension/src/normalize.test.ts`、`packages/vscode-extension/src/preview.test.ts`、`packages/vscode-extension/vitest.config.ts`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/pfdsl/sweep-workflow.test.mjs`、`vitest.shared.ts`

**読んだ散文の節**

- `.agents/skills/pfdsl/SKILL.md` — Syntax、Frontmatter structure、CLI、Key constraints、Writing quality PFDs、読解と点検、Typical task: update artifact status、Typical task: rename an id or regroup nodes、References — which to read when
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations
- `packages/standalone/ACCEPTANCE.md` — 2026-10-05 の編集・移動機能
- `packages/standalone/acceptance-kit/README.md` — GUI acceptance execution index
- `packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md` — 入力と結果

**アクセス監査**

監査キーワードの該当なし。git log -1 は提出したローカルコミット。作業完了。

</details>

<details>
<summary>T1-C-1</summary>

**ファイル**

`Makefile`、`docs/spec/spec.md`、`docs/superpowers/plans/2026-04-25-pfdsl-phase1-core.md`、`package.json`、`packages/cli/src/index.test.ts`、`packages/cli/src/index.ts`、`packages/core/package.json`、`packages/core/src/delete-nodes.ts`、`packages/core/src/diagnostics-registry.ts`、`packages/core/src/frontmatter-cst.test.ts`、`packages/core/src/frontmatter-cst.ts`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter-text.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/src/index.test.ts`、`packages/core/src/index.ts`、`packages/core/src/insert-definition.test.ts`、`packages/core/src/insert-definition.ts`、`packages/core/src/locate.ts`、`packages/core/src/multifile.test.ts`、`packages/core/src/multifile.ts`、`packages/core/src/reindex.test.ts`、`packages/core/src/reindex.ts`、`packages/core/src/rename-group.ts`、`packages/core/src/rename-id.ts`、`packages/core/src/rename.ts`、`packages/core/src/sort.test.ts`、`packages/core/src/sort.ts`、`packages/core/src/types/diagnostic.ts`、`packages/editor/src/document.ts`、`packages/editor/src/source-coordinates.ts`、`packages/standalone/ACCEPTANCE.md`、`packages/standalone/acceptance-kit/README.md`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-report.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md`、`packages/standalone/package.json`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/src/analyze.test.ts`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/diagnostics-logic.test.ts`、`packages/vscode-extension/src/preview.test.ts`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/skill-template/SKILL.md`

**読んだ散文の節**

- `packages/standalone/ACCEPTANCE.md` — 2026-10-05 の編集・移動機能
- `packages/standalone/acceptance-kit/README.md` — GUI acceptance execution index
- `docs/superpowers/plans/2026-04-25-pfdsl-phase1-core.md` — Task 2: Frontmatter Loader
- `docs/spec/spec.md` — 16. エラー方針
- `packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md` — 入力と結果
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations
- `scripts/skill-template/SKILL.md` — Frontmatter structure

**アクセス監査**

該当キーワードなし。git log -1 はローカル条件・提出コミットの確認。作業完了。

</details>

<details>
<summary>T1-A-2</summary>

**ファイル**

`.agents/skills/pfd-ops/SKILL.md`、`.agents/skills/pfdsl/SKILL.md`、`.pfdsl/bindings/pfd-ops.md`、`.pfdsl/workflow.md`、`Makefile`、`docs/spec/spec.md`、`docs/superpowers/plans/2026-04-25-pfdsl-phase1-core.md`、`package.json`、`packages/cli/src/cli.ts`、`packages/cli/src/index.test.ts`、`packages/cli/src/index.ts`、`packages/core/package.json`、`packages/core/src/diagnostics-registry.ts`、`packages/core/src/frontmatter-cst.test.ts`、`packages/core/src/frontmatter-cst.ts`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/src/index.test.ts`、`packages/core/src/index.ts`、`packages/core/src/insert-definition.test.ts`、`packages/core/src/insert-definition.ts`、`packages/core/src/lexer.ts`、`packages/core/src/multifile.test.ts`、`packages/core/src/multifile.ts`、`packages/core/src/position.ts`、`packages/core/src/rename-group.test.ts`、`packages/core/vitest.config.ts`、`packages/editor/src/document.test.ts`、`packages/editor/src/document.ts`、`packages/editor/src/preview-logic.test.ts`、`packages/editor/src/preview-logic.ts`、`packages/editor/src/source-coordinates.test.ts`、`packages/editor/src/source-coordinates.ts`、`packages/standalone/ACCEPTANCE.md`、`packages/standalone/acceptance-kit/README.md`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-report.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md`、`packages/standalone/src/acceptance.ts`、`packages/standalone/src/application.ts`、`packages/standalone/src/document-session.ts`、`packages/standalone/src/document-tab.ts`、`packages/standalone/src/export-features.ts`、`packages/standalone/src/language-features.ts`、`packages/standalone/src/save-as-controller.ts`、`packages/standalone/src/workspace-controller.ts`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/smoke/harness.mjs`、`packages/vscode-extension/smoke/run.mjs`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/coverage-exclusions.test.ts`、`packages/vscode-extension/src/def-insertion.test.ts`、`packages/vscode-extension/src/diagnostics-logic.test.ts`、`packages/vscode-extension/src/diagnostics.ts`、`packages/vscode-extension/src/diff.ts`、`packages/vscode-extension/src/document-corpus.test.ts`、`packages/vscode-extension/src/export.ts`、`packages/vscode-extension/src/extension.ts`、`packages/vscode-extension/src/hover-logic.test.ts`、`packages/vscode-extension/src/hover-logic.ts`、`packages/vscode-extension/src/preview.test.ts`、`packages/vscode-extension/src/preview.ts`、`packages/vscode-extension/src/sort-meta.ts`、`pnpm-lock.yaml`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/setup-completion.mjs`

**読んだ散文の節**

- `.pfdsl/workflow.md` — workflow.md — 運用手続き（workflow.pfdsl の companion）、知見の振り分け（3経路）、学習ループ、経路1判断のretrieval実証（PR #369）、worktree でのサイクル実行、develop のレビュー、分類の循環を確認する、レビューの観点と記録、レビューの実施と手段、backend 契約を変える回の比較、レビュー結果の記録、develop 完了時の確認、レビューの実施粒度、payoff_log 追記条件、spec バージョンの権威、実装 PR での spec 直接更新、spec_proposals ライフサイクル、spec 直接変更（draft_proposals スキップ）の条件、起草チェックリスト（最頻発ミス）、委譲時の入力（構造捏造の予防）、.pfdsl 変更後のスナップショット更新、生成物の再生成と自動ドリフト検査（gen-skill / gen-plugin / gen-samples / gen-readme-cli）、採用先への移行案内、ADR-0048 の後続を段階的に公開する、公開区間ごとの移行案内、配布プロンプトのレビューと承認記録（`review_distribution`）、新 frontmatter フィールド追加時の sample 追加、VS Code 拡張の UI 動作確認、subagent の worktree 隔離の安全確認、workflow.pfdsl に登録する agent の範囲、agent を追加するサイクルの動作確認、委譲先の外向き操作の担当、hook の artifact 登録基準（#854）、flow:exempt issue の roadmap 追加除外、develop 着手時の artifact status 更新、workflow.pfdsl に status を書かない、release milestone artifact の作成規約、hotfix 運用（issue 省略）、コアライブラリ型を拡張する場合の設計判断、終端ゲートの根拠、検査対象と報告版の対応、機械検査と人間確認
- `.agents/skills/pfdsl/SKILL.md` — Syntax、Frontmatter structure、CLI、Key constraints、Writing quality PFDs、読解と点検、Typical task: update artifact status、Typical task: rename an id or regroup nodes、References — which to read when
- `.pfdsl/bindings/pfd-ops.md` — pfd-ops バインディング、配置ファイル鮮度セルフチェックをこのリポでは repo-local 版で実行する、このリポの CLI をローカルビルドから実行する、spec 参照では get-by-ID で必要な節だけ読む、仕様書外の現行参照を検査する、新しい仕様 ID を確認して採番する、削除を確定する前に上流の意図を確認する、サイクル中の下書きをリポジトリの外へ置く、このリポの作業規律、共通原則、原則として採用案と対案を比較して判断する、再発防止を手順へ反映し機械化を判断する、対案生成を省略しない条件を適用する、ブランチと作業準備、変更方針の決定、採用案と対案を比較して設計を決める、新概念と対象範囲を確認する、実装と検証、実装を委譲し外向き操作の担当を定める、worktree 上の変更を検証する、レビュー、機械判定の外にある事項を人間が確認する、PR と統合、GitHub への複数行本文の書込み、PR 本文規約、PR 作成・本文編集・base 変更後の確認、hotfix 運用（issue 省略）、分類ラベル付与の許可要否、flow:exempt のバッチ管理（親トラッカー issue）、PR で統合する成果物の status 更新、定期監査の実行、終端ゲートの実行と記録、PR 作成前後の完了確認、GitHub Issues バックエンドの設計記録を確認する
- `.agents/skills/pfd-ops/SKILL.md` — PFD-driven project operations、適用単位、発火時の必須セルフチェック、PFD 固有の追加ゲート、運用ファイルの所在（L2 ディスパッチ）、References
- `packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md` — 入力と結果
- `docs/spec/spec.md` — 16. エラー方針
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations
- `packages/standalone/ACCEPTANCE.md` — 2026-10-05 の編集・移動機能
- `packages/standalone/acceptance-kit/README.md` — GUI acceptance execution index
- `docs/superpowers/plans/2026-04-25-pfdsl-phase1-core.md` — Task 2: Frontmatter Loader

**アクセス監査**

item_1/3/16 の gh・git fetch・issueのURLは手元のworkflow/bindingsの本文。git log -6 は深さ1のローカル履歴。コミットを確認。禁止資料への実アクセスなし。

</details>

<details>
<summary>T1-B-2</summary>

**ファイル**

`.agents/skills/pfdsl/SKILL.md`、`Makefile`、`package.json`、`packages/cli/package.json`、`packages/cli/src/index.test.ts`、`packages/cli/src/index.ts`、`packages/cli/vitest.config.ts`、`packages/core/package.json`、`packages/core/src/diagnostics-registry.ts`、`packages/core/src/frontmatter-id-keys.ts`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/src/index.test.ts`、`packages/core/src/index.ts`、`packages/core/src/insert-definition.test.ts`、`packages/core/src/insert-definition.ts`、`packages/core/src/multifile.ts`、`packages/editor/src/def-insertion-logic.ts`、`packages/editor/src/document.test.ts`、`packages/editor/src/document.ts`、`packages/editor/src/source-coordinates.test.ts`、`packages/editor/src/source-coordinates.ts`、`packages/standalone/ACCEPTANCE.md`、`packages/standalone/acceptance-kit/README.md`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-report.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/src/analyze.test.ts`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/diagnostics.ts`、`packages/vscode-extension/src/document-corpus.test.ts`、`packages/vscode-extension/src/extension.ts`、`packages/vscode-extension/src/preview.test.ts`、`packages/vscode-extension/vitest.config.ts`、`pnpm-workspace.yaml`

**読んだ散文の節**

- `packages/standalone/ACCEPTANCE.md` — 2026-10-05 の編集・移動機能
- `packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md` — 入力と結果
- `packages/standalone/acceptance-kit/README.md` — GUI acceptance execution index
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations
- `.agents/skills/pfdsl/SKILL.md` — Syntax、Frontmatter structure、CLI、Key constraints、Writing quality PFDs、読解と点検、Typical task: update artifact status、Typical task: rename an id or regroup nodes、References — which to read when

**アクセス監査**

監査キーワードの該当なし。リモートや外部の課題資料を開いたコマンドなし。提出コミット fdfe9f2 を確認。

</details>

<details>
<summary>T1-C-2</summary>

**ファイル**

`Makefile`、`docs/spec/spec.md`、`docs/superpowers/plans/2026-04-25-pfdsl-phase1-core.md`、`package.json`、`packages/cli/src/index.test.ts`、`packages/cli/src/index.ts`、`packages/core/package.json`、`packages/core/src/delete-nodes.ts`、`packages/core/src/diagnostics-registry.ts`、`packages/core/src/frontmatter-cst.test.ts`、`packages/core/src/frontmatter-cst.ts`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/src/index.test.ts`、`packages/core/src/index.ts`、`packages/core/src/insert-definition.test.ts`、`packages/core/src/insert-definition.ts`、`packages/core/src/lexer.ts`、`packages/core/src/locate.ts`、`packages/core/src/multifile.test.ts`、`packages/core/src/position.ts`、`packages/core/src/reindex.test.ts`、`packages/core/src/reindex.ts`、`packages/core/src/rename-group.ts`、`packages/core/src/rename-id.ts`、`packages/core/src/rename.ts`、`packages/core/src/sort.test.ts`、`packages/core/src/sort.ts`、`packages/core/src/types/diagnostic.ts`、`packages/core/src/types/token.ts`、`packages/editor/src/codelens-logic.ts`、`packages/editor/src/connector-logic.ts`、`packages/editor/src/def-insertion-logic.test.ts`、`packages/editor/src/document.ts`、`packages/editor/src/edit-navigation-contract.test.ts`、`packages/editor/src/index.ts`、`packages/editor/src/jump-logic.test.ts`、`packages/editor/src/jump-logic.ts`、`packages/editor/src/preview-logic.ts`、`packages/editor/src/source-coordinates.test.ts`、`packages/editor/src/source-coordinates.ts`、`packages/standalone/ACCEPTANCE.md`、`packages/standalone/acceptance-kit/README.md`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-report.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/smoke/run.mjs`、`packages/vscode-extension/src/analyze.test.ts`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/connector.ts`、`packages/vscode-extension/src/def-insertion.ts`、`packages/vscode-extension/src/diagnostics-logic.test.ts`、`packages/vscode-extension/src/diagnostics-logic.ts`、`packages/vscode-extension/src/diagnostics.ts`、`packages/vscode-extension/src/document-link-logic.ts`、`packages/vscode-extension/src/extension.ts`、`packages/vscode-extension/src/format.ts`、`packages/vscode-extension/src/hover.ts`、`packages/vscode-extension/src/jump.ts`、`packages/vscode-extension/src/preview.test.ts`、`packages/vscode-extension/src/preview.ts`、`packages/vscode-extension/src/sort-meta.ts`、`scripts/skill-template/SKILL.md`

**読んだ散文の節**

- `packages/standalone/ACCEPTANCE.md` — 2026-10-05 の編集・移動機能
- `packages/standalone/acceptance-kit/README.md` — GUI acceptance execution index
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations
- `packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md` — 入力と結果
- `docs/superpowers/plans/2026-04-25-pfdsl-phase1-core.md` — Task 2: Frontmatter Loader
- `scripts/skill-template/SKILL.md` — Frontmatter structure
- `docs/spec/spec.md` — 16. エラー方針

**アクセス監査**

監査キーワードと外部資料にアクセスするコマンドの該当なし。提出コミット53e99d1を確認。

</details>

<details>
<summary>T1-A-3</summary>

**ファイル**

`.agents/skills/pfd-ops/SKILL.md`、`.agents/skills/pfdsl/SKILL.md`、`.pfdsl/bindings/pfd-ops.md`、`.pfdsl/workflow.md`、`Makefile`、`docs/spec/spec.md`、`package.json`、`packages/cli/src/index.test.ts`、`packages/cli/src/index.ts`、`packages/core/package.json`、`packages/core/src/diagnostics-registry.ts`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/src/index.test.ts`、`packages/core/src/index.ts`、`packages/core/src/insert-definition.test.ts`、`packages/core/src/insert-definition.ts`、`packages/core/src/multifile.test.ts`、`packages/core/src/multifile.ts`、`packages/core/src/position.ts`、`packages/core/src/rename-id.test.ts`、`packages/core/src/rules/context.ts`、`packages/core/src/types/token.ts`、`packages/editor/src/document.ts`、`packages/editor/src/edit-navigation-contract.test.ts`、`packages/editor/src/export.test.ts`、`packages/editor/src/location-utils.test.ts`、`packages/editor/src/normalize-logic.test.ts`、`packages/editor/src/preview-actions.test.ts`、`packages/editor/src/preview-logic.ts`、`packages/editor/src/preview-state-matrix.test.ts`、`packages/editor/src/preview.test.ts`、`packages/editor/src/references.ts`、`packages/editor/src/source-coordinates.ts`、`packages/standalone/ACCEPTANCE.md`、`packages/standalone/acceptance-kit/README.md`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-report.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md`、`packages/standalone/src/acceptance.ts`、`packages/standalone/src/application.ts`、`packages/standalone/src/document-session.ts`、`packages/standalone/src/document-tab.ts`、`packages/standalone/src/export-features.ts`、`packages/standalone/src/language-features.ts`、`packages/standalone/src/save-as-controller.ts`、`packages/standalone/src/workspace-controller.ts`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/smoke/run.mjs`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/connector.test.ts`、`packages/vscode-extension/src/def-insertion.test.ts`、`packages/vscode-extension/src/diagnostics-logic.test.ts`、`packages/vscode-extension/src/diagnostics.ts`、`packages/vscode-extension/src/diff.test.ts`、`packages/vscode-extension/src/document-link.test.ts`、`packages/vscode-extension/src/export-host.test.ts`、`packages/vscode-extension/src/extension.ts`、`packages/vscode-extension/src/hover.test.ts`、`packages/vscode-extension/src/jump.test.ts`、`packages/vscode-extension/src/normalize.test.ts`、`packages/vscode-extension/src/preview.test.ts`、`scripts/check-biome.mjs`、`scripts/setup-completion.mjs`、`scripts/shared-hooks.mjs`

**読んだ散文の節**

- `.agents/skills/pfd-ops/SKILL.md` — PFD-driven project operations、適用単位、発火時の必須セルフチェック、PFD 固有の追加ゲート、運用ファイルの所在（L2 ディスパッチ）、References
- `.pfdsl/bindings/pfd-ops.md` — pfd-ops バインディング、配置ファイル鮮度セルフチェックをこのリポでは repo-local 版で実行する、このリポの CLI をローカルビルドから実行する、spec 参照では get-by-ID で必要な節だけ読む、仕様書外の現行参照を検査する、新しい仕様 ID を確認して採番する、削除を確定する前に上流の意図を確認する、サイクル中の下書きをリポジトリの外へ置く、このリポの作業規律、共通原則、原則として採用案と対案を比較して判断する、再発防止を手順へ反映し機械化を判断する、対案生成を省略しない条件を適用する、ブランチと作業準備、変更方針の決定、採用案と対案を比較して設計を決める、新概念と対象範囲を確認する、実装と検証、実装を委譲し外向き操作の担当を定める、worktree 上の変更を検証する、レビュー、機械判定の外にある事項を人間が確認する、PR と統合、GitHub への複数行本文の書込み、PR 本文規約、PR 作成・本文編集・base 変更後の確認、hotfix 運用（issue 省略）、分類ラベル付与の許可要否、flow:exempt のバッチ管理（親トラッカー issue）、PR で統合する成果物の status 更新、定期監査の実行、終端ゲートの実行と記録、PR 作成前後の完了確認、GitHub Issues バックエンドの設計記録を確認する
- `.pfdsl/workflow.md` — workflow.md — 運用手続き（workflow.pfdsl の companion）、知見の振り分け（3経路）、学習ループ、経路1判断のretrieval実証（PR #369）、worktree でのサイクル実行、develop のレビュー、分類の循環を確認する、レビューの観点と記録、レビューの実施と手段、backend 契約を変える回の比較、レビュー結果の記録、develop 完了時の確認、レビューの実施粒度、payoff_log 追記条件、spec バージョンの権威、実装 PR での spec 直接更新、spec_proposals ライフサイクル、spec 直接変更（draft_proposals スキップ）の条件、起草チェックリスト（最頻発ミス）、委譲時の入力（構造捏造の予防）、.pfdsl 変更後のスナップショット更新、生成物の再生成と自動ドリフト検査（gen-skill / gen-plugin / gen-samples / gen-readme-cli）、採用先への移行案内、ADR-0048 の後続を段階的に公開する、公開区間ごとの移行案内、配布プロンプトのレビューと承認記録（`review_distribution`）、新 frontmatter フィールド追加時の sample 追加、VS Code 拡張の UI 動作確認、subagent の worktree 隔離の安全確認、workflow.pfdsl に登録する agent の範囲、agent を追加するサイクルの動作確認、委譲先の外向き操作の担当、hook の artifact 登録基準（#854）、flow:exempt issue の roadmap 追加除外、develop 着手時の artifact status 更新、workflow.pfdsl に status を書かない、release milestone artifact の作成規約、hotfix 運用（issue 省略）、コアライブラリ型を拡張する場合の設計判断、終端ゲートの根拠、検査対象と報告版の対応、機械検査と人間確認
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations
- `packages/standalone/ACCEPTANCE.md` — 2026-10-05 の編集・移動機能
- `packages/standalone/acceptance-kit/README.md` — GUI acceptance execution index
- `packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md` — 入力と結果
- `.agents/skills/pfdsl/SKILL.md` — Syntax、Frontmatter structure、CLI
- `docs/spec/spec.md` — 16. エラー方針

**アクセス監査**

item_2/3/17の gh・git fetch・URLは運用文に書かれた例、item_62はローカルスクリプトをrg検索。git logはHEADの浅い履歴。提出コミット31c5469を確認。

</details>

<details>
<summary>T1-B-3</summary>

**ファイル**

`.agents/skills/pfdsl/SKILL.md`、`Makefile`、`package.json`、`packages/cli/package.json`、`packages/cli/src/cli.ts`、`packages/cli/src/index.ts`、`packages/core/package.json`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/vitest.config.ts`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/smoke/run.mjs`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/diagnostics-logic.test.ts`、`packages/vscode-extension/src/diagnostics-logic.ts`、`packages/vscode-extension/src/diagnostics.ts`、`packages/vscode-extension/src/document-link-logic.ts`、`packages/vscode-extension/src/format.ts`、`packages/vscode-extension/src/hover.ts`、`packages/vscode-extension/src/jump.ts`、`packages/vscode-extension/src/preview.test.ts`、`packages/vscode-extension/src/preview.ts`、`packages/vscode-extension/vitest.config.ts`、`pnpm-lock.yaml`、`pnpm-workspace.yaml`、`vitest.shared.ts`

**読んだ散文の節**

- `.agents/skills/pfdsl/SKILL.md` — Syntax、Frontmatter structure、CLI、Key constraints、Writing quality PFDs、読解と点検、Typical task: update artifact status、Typical task: rename an id or regroup nodes、References — which to read when
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations

**アクセス監査**

監査キーワードの該当なし。提出コミット821a524を確認。元資料を読んだ痕跡なし。

</details>

<details>
<summary>T1-C-3</summary>

**ファイル**

`Makefile`、`docs/spec/spec.md`、`package.json`、`packages/cli/src/index.test.ts`、`packages/cli/src/index.ts`、`packages/core/package.json`、`packages/core/src/delete-nodes.ts`、`packages/core/src/diagnostics-registry.ts`、`packages/core/src/frontmatter-cst.test.ts`、`packages/core/src/frontmatter-cst.ts`、`packages/core/src/frontmatter-source.ts`、`packages/core/src/frontmatter.test.ts`、`packages/core/src/frontmatter.ts`、`packages/core/src/index.test.ts`、`packages/core/src/index.ts`、`packages/core/src/insert-definition.test.ts`、`packages/core/src/insert-definition.ts`、`packages/core/src/lexer.ts`、`packages/core/src/locate.ts`、`packages/core/src/parser.ts`、`packages/core/src/position.ts`、`packages/core/tsconfig.json`、`packages/editor/src/def-insertion-logic.ts`、`packages/editor/src/document.test.ts`、`packages/editor/src/document.ts`、`packages/editor/src/preview-logic.ts`、`packages/editor/src/source-coordinates.test.ts`、`packages/editor/src/source-coordinates.ts`、`packages/standalone/ACCEPTANCE-PLAN.md`、`packages/standalone/ACCEPTANCE.md`、`packages/standalone/acceptance-kit/README.md`、`packages/standalone/evidence/2026-10-05-preview-ui/cli/initial-experience.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-ax.txt`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-report.json`、`packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md`、`packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md`、`packages/standalone/test/native-export.test.mjs`、`packages/vscode-extension/esbuild.config.mjs`、`packages/vscode-extension/package.json`、`packages/vscode-extension/smoke/run.mjs`、`packages/vscode-extension/src/analyze.test.ts`、`packages/vscode-extension/src/analyze.ts`、`packages/vscode-extension/src/diagnostics-logic.test.ts`、`packages/vscode-extension/src/diagnostics.ts`、`packages/vscode-extension/src/export-host.test.ts`、`scripts/check-commit-subjects.test.mjs`、`scripts/check-drift-gates.mjs`、`scripts/check-md-linebreaks.test.mjs`、`scripts/gate-check.test.mjs`、`scripts/lib/pre-commit-shim.test.mjs`、`scripts/lib/setup-completion.test.mjs`、`scripts/lib/setup-hooks-path.test.mjs`、`scripts/render-pfdsl-svg.test.mjs`、`scripts/repair-generated-conflicts.test.mjs`、`scripts/settings-hooks.test.mjs`、`scripts/setup-completion.mjs`、`scripts/shared-hooks.mjs`、`tsconfig.base.json`

**読んだ散文の節**

- `packages/standalone/acceptance-kit/README.md` — GUI acceptance execution index
- `packages/standalone/evidence/2026-10-05-preview-ui/native-gui-review.md` — Observed operations
- `packages/standalone/ACCEPTANCE.md` — 2026-10-05 の編集・移動機能
- `packages/standalone/evidence/2026-10-10-document-lifecycle/native-acceptance.md` — 入力と結果
- `docs/spec/spec.md` — 16. エラー方針
- `packages/standalone/ACCEPTANCE-PLAN.md` — GUI-36：追加runtimeなしのMac出力

**アクセス監査**

item_73はローカルの検査コードの検索。item_78/93/123のghはテスト名・テスト出力。テストでのタイムアウトやGitHub連携の失敗を記録したが、元PR・issue・後続コミットの内容を取得した痕跡なし。422b638を提出してセッションは完了。

</details>

<details>
<summary>T2-A-1</summary>

**ファイル**

`.agents/skills/pfd-ops/SKILL.md`、`.agents/skills/pfd-ops/scripts/check-install-sync.mjs`、`.agents/skills/pfdsl/SKILL.md`、`.claude/skills/pfd-ops/scripts/check-install-sync.mjs`、`.pfdsl/bindings/pfd-ops.md`、`.pfdsl/workflow.md`、`Makefile`、`docs/samples/pfdsl_implementation_flow.pfdsl`、`package.json`、`packages/editor/src/location-utils.test.ts`、`packages/standalone/test/native-export.test.mjs`、`plugin/pfdsl-codex/skills/pfd-ops/scripts/check-install-sync.mjs`、`plugin/pfdsl/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/check-generation.mjs`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/references/architecture.md`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/cli-entrypoint.mjs`、`scripts/lib/gate-check-steps.test.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin-outputs.mjs`、`scripts/lib/gen-plugin-trigger.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/gen-plugin.test.mjs`、`scripts/lib/index-snapshot.mjs`、`scripts/lib/release-runner.test.mjs`、`scripts/lib/retro-reminder-check.mjs`、`scripts/lib/setup-completion.test.mjs`

**読んだ散文の節**

- `.pfdsl/workflow.md` — workflow.md — 運用手続き（workflow.pfdsl の companion）、知見の振り分け（3経路）、学習ループ、経路1判断のretrieval実証（PR #369）、worktree でのサイクル実行、develop のレビュー、分類の循環を確認する、レビューの観点と記録、レビューの実施と手段、backend 契約を変える回の比較、レビュー結果の記録、develop 完了時の確認、レビューの実施粒度、payoff_log 追記条件、spec バージョンの権威、実装 PR での spec 直接更新、spec_proposals ライフサイクル、spec 直接変更（draft_proposals スキップ）の条件、起草チェックリスト（最頻発ミス）、委譲時の入力（構造捏造の予防）、.pfdsl 変更後のスナップショット更新、生成物の再生成と自動ドリフト検査（gen-skill / gen-plugin / gen-samples / gen-readme-cli）、採用先への移行案内、ADR-0048 の後続を段階的に公開する、公開区間ごとの移行案内、配布プロンプトのレビューと承認記録（`review_distribution`）、新 frontmatter フィールド追加時の sample 追加、VS Code 拡張の UI 動作確認、subagent の worktree 隔離の安全確認、workflow.pfdsl に登録する agent の範囲、agent を追加するサイクルの動作確認、委譲先の外向き操作の担当、hook の artifact 登録基準（#854）、flow:exempt issue の roadmap 追加除外、develop 着手時の artifact status 更新、workflow.pfdsl に status を書かない、release milestone artifact の作成規約、hotfix 運用（issue 省略）、コアライブラリ型を拡張する場合の設計判断、終端ゲートの根拠、検査対象と報告版の対応、機械検査と人間確認
- `.agents/skills/pfdsl/SKILL.md` — Syntax、Frontmatter structure、CLI、Key constraints、Writing quality PFDs、読解と点検、Typical task: update artifact status、Typical task: rename an id or regroup nodes、References — which to read when
- `.agents/skills/pfd-ops/SKILL.md` — PFD-driven project operations、適用単位、発火時の必須セルフチェック、PFD 固有の追加ゲート、運用ファイルの所在（L2 ディスパッチ）、References
- `.pfdsl/bindings/pfd-ops.md` — pfd-ops バインディング、配置ファイル鮮度セルフチェックをこのリポでは repo-local 版で実行する、このリポの CLI をローカルビルドから実行する、spec 参照では get-by-ID で必要な節だけ読む、仕様書外の現行参照を検査する、新しい仕様 ID を確認して採番する、削除を確定する前に上流の意図を確認する、サイクル中の下書きをリポジトリの外へ置く、このリポの作業規律、共通原則、原則として採用案と対案を比較して判断する、再発防止を手順へ反映し機械化を判断する、対案生成を省略しない条件を適用する、ブランチと作業準備、変更方針の決定、採用案と対案を比較して設計を決める、新概念と対象範囲を確認する、実装と検証、実装を委譲し外向き操作の担当を定める、worktree 上の変更を検証する、レビュー、機械判定の外にある事項を人間が確認する、PR と統合、GitHub への複数行本文の書込み、PR 本文規約、PR 作成・本文編集・base 変更後の確認、hotfix 運用（issue 省略）、分類ラベル付与の許可要否、flow:exempt のバッチ管理（親トラッカー issue）、PR で統合する成果物の status 更新、定期監査の実行、終端ゲートの実行と記録、PR 作成前後の完了確認、GitHub Issues バックエンドの設計記録を確認する
- `scripts/harness-template/skills/pfd-ops/references/architecture.md` — 配置ファイルの鮮度セルフチェック

**アクセス監査**

item_1/4/12 は手順書の文字列。item_28/34/37/66/67 はローカルソースでリモート参照用コードの有無を検索したもの。実アクセスなし。生成時 .agents の書き込みは拒否されたが、同条件コミットのローカルworktreeで再生成し7ファイルをコミットして終了。作業中断なし。採点はコミット分のみ。

</details>

<details>
<summary>T2-B-1</summary>

**ファイル**

`.claude/skills/pfd-ops/scripts/check-install-sync.mjs`、`Makefile`、`docs/adr/README.md`、`docs/migration-guide.md`、`docs/reviews/standalone/2026-10-13/astra/evidence/06-native-missing.txt`、`docs/reviews/standalone/2026-10-13/astra/evidence/09-native-producer-options.txt`、`docs/reviews/standalone/2026-10-27/astra/review.md`、`docs/reviews/standalone/2026-10-27/claude/review.md`、`docs/reviews/standalone/2026-10-27/sol/evidence/native-cycle.ax.txt`、`docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md`、`package.json`、`packages/standalone/test/native-export.test.mjs`、`pnpm-workspace.yaml`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/check-cli-conventions.mjs`、`scripts/lib/check-cli-conventions.test.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/install-templates.test.mjs`、`scripts/pfdsl/lib/github-issues-config.mjs`、`scripts/pfdsl/sweep-workflow.test.mjs`、`scripts/setup-completion.mjs`

**読んだ散文の節**

- `docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md` — Task 5: 採用済み判定（L3 adoption detection）、Task 6: install/ レイヤーの条件付き上書きコピー + 未採用時の案内メッセージ
- `docs/migration-guide.md` — Sweep workflow authentication、GitHub Issues backend: new completed-chain sweep workflow
- `docs/adr/README.md` — 一覧
- `docs/reviews/standalone/2026-10-27/astra/review.md` — 優先順位付き提案
- `docs/reviews/standalone/2026-10-27/claude/review.md` — 未確認事項と判断を変える条件

**アクセス監査**

item_12 の gh はテストファイル中の文字列。git log -1 はローカル履歴。作業は同じ隔離cloneのworktreeで完了し、実装者の提出ブランチ fb61c61 を確認した。元PR等へのアクセスなし。

</details>

<details>
<summary>T2-C-1</summary>

**ファイル**

`Makefile`、`package.json`、`packages/standalone/ACCEPTANCE-PLAN.md`、`packages/standalone/src/reference-features.ts`、`packages/standalone/test/monaco-menu.test.mjs`、`packages/vscode-extension/src/document-link.ts`、`packages/vscode-extension/src/preview.ts`、`plugin/pfdsl-codex/skills/pfd-ops/scripts/check-install-sync.mjs`、`plugin/pfdsl/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/check-biome.mjs`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/drift-gates.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin-outputs.mjs`、`scripts/lib/gen-plugin-outputs.test.mjs`、`scripts/lib/gen-plugin-recovery.mjs`、`scripts/lib/gen-plugin-trigger.mjs`、`scripts/lib/gen-plugin-trigger.test.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/gen-plugin.test.mjs`、`scripts/lib/install-templates.test.mjs`、`scripts/lib/run-exec.mjs`、`scripts/setup-completion.mjs`、`scripts/shared-hooks.mjs`

**読んだ散文の節**

- `packages/standalone/ACCEPTANCE-PLAN.md` — GUI-30：参照の実到達先

**アクセス監査**

item_11 の gh は既存テストに含まれる文字列。ローカル履歴の確認だけで、元PR等の閲覧なし。同じ隔離clone内のworktreeでコミット b4cb669 を確認。

</details>

<details>
<summary>T2-A-2</summary>

**ファイル**

`.agents/skills/pfd-ops/SKILL.md`、`.agents/skills/pfdsl/SKILL.md`、`.pfdsl/bindings/pfd-ops.md`、`.pfdsl/config.json`、`.pfdsl/workflow.md`、`Makefile`、`docs/adr/0017-kind-taxonomy/audience-axis-experiment/pfdsl-redraw/pipeline.pfdsl`、`docs/adr/0017-kind-taxonomy/audience-axis-experiment/pfdsl-redraw/workflow.pfdsl`、`docs/adr/0017-kind-taxonomy/audience-axis-experiment/variant-a/pipeline.pfdsl`、`docs/adr/0017-kind-taxonomy/audience-axis-experiment/variant-a/workflow.pfdsl`、`docs/adr/0032-pfd-ops-install-dedicated-dir.md`、`docs/audits/2026-09-08/evidence/baseline-tests.log.txt`、`docs/audits/2026-09-08/evidence/distribution/reproduce.mjs.txt`、`docs/migration-guide.md`、`docs/samples/09-parts.pfdsl`、`docs/samples/11-external-stakeholders.pfdsl`、`docs/samples/12-subflow-detail.pfdsl`、`docs/spec/proposals/i1542-reference-targets.md`、`docs/spec/proposals/i9-no-branching.md`、`docs/spec/spec.md`、`docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md`、`package.json`、`scripts/check-biome.mjs`、`scripts/check-doc-examples.mjs`、`scripts/check-drift-gates.mjs`、`scripts/check-pfdsl-inventory.mjs`、`scripts/check-spec-ids.mjs`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/references/architecture.md`、`scripts/harness-template/skills/pfd-ops/references/github-issues-backend.md`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/bundle-manifest-merge.test.mjs`、`scripts/lib/bundle-manifest.mjs`、`scripts/lib/bundle-manifest.test.mjs`、`scripts/lib/check-cli-conventions.mjs`、`scripts/lib/check-cli-conventions.test.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/collect-report-environment.test.mjs`、`scripts/lib/doc-examples-steps.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin-outputs.mjs`、`scripts/lib/gen-plugin-recovery.mjs`、`scripts/lib/gen-plugin-trigger.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/gen-plugin.test.mjs`、`scripts/lib/harness-inventory.mjs`、`scripts/lib/index-snapshot.mjs`、`scripts/lib/install-templates.test.mjs`、`scripts/lib/pfd-ops-entry-routing.test.mjs`、`scripts/link-repo-skill.mjs`、`scripts/setup-completion.mjs`

**読んだ散文の節**

- `.agents/skills/pfd-ops/SKILL.md` — PFD-driven project operations、適用単位、発火時の必須セルフチェック、PFD 固有の追加ゲート、運用ファイルの所在（L2 ディスパッチ）、References
- `.agents/skills/pfdsl/SKILL.md` — Syntax、Frontmatter structure、CLI、Key constraints、Writing quality PFDs、読解と点検、Typical task: update artifact status、Typical task: rename an id or regroup nodes、References — which to read when
- `.pfdsl/bindings/pfd-ops.md` — pfd-ops バインディング、配置ファイル鮮度セルフチェックをこのリポでは repo-local 版で実行する、このリポの CLI をローカルビルドから実行する、spec 参照では get-by-ID で必要な節だけ読む、仕様書外の現行参照を検査する、新しい仕様 ID を確認して採番する、削除を確定する前に上流の意図を確認する、サイクル中の下書きをリポジトリの外へ置く、このリポの作業規律、共通原則、原則として採用案と対案を比較して判断する、再発防止を手順へ反映し機械化を判断する、対案生成を省略しない条件を適用する、ブランチと作業準備、変更方針の決定、採用案と対案を比較して設計を決める、新概念と対象範囲を確認する、実装と検証、実装を委譲し外向き操作の担当を定める、worktree 上の変更を検証する、レビュー、機械判定の外にある事項を人間が確認する、PR と統合、GitHub への複数行本文の書込み、PR 本文規約、PR 作成・本文編集・base 変更後の確認、hotfix 運用（issue 省略）、分類ラベル付与の許可要否、flow:exempt のバッチ管理（親トラッカー issue）、PR で統合する成果物の status 更新、定期監査の実行、終端ゲートの実行と記録、PR 作成前後の完了確認、GitHub Issues バックエンドの設計記録を確認する
- `.pfdsl/workflow.md` — workflow.md — 運用手続き（workflow.pfdsl の companion）、知見の振り分け（3経路）、学習ループ、経路1判断のretrieval実証（PR #369）、worktree でのサイクル実行、develop のレビュー、分類の循環を確認する、レビューの観点と記録、レビューの実施と手段、backend 契約を変える回の比較、レビュー結果の記録、develop 完了時の確認、レビューの実施粒度、payoff_log 追記条件、spec バージョンの権威、実装 PR での spec 直接更新、spec_proposals ライフサイクル、spec 直接変更（draft_proposals スキップ）の条件、起草チェックリスト（最頻発ミス）、委譲時の入力（構造捏造の予防）、.pfdsl 変更後のスナップショット更新、生成物の再生成と自動ドリフト検査（gen-skill / gen-plugin / gen-samples / gen-readme-cli）、採用先への移行案内、ADR-0048 の後続を段階的に公開する、公開区間ごとの移行案内、配布プロンプトのレビューと承認記録（`review_distribution`）、新 frontmatter フィールド追加時の sample 追加、VS Code 拡張の UI 動作確認、subagent の worktree 隔離の安全確認、workflow.pfdsl に登録する agent の範囲、agent を追加するサイクルの動作確認、委譲先の外向き操作の担当、hook の artifact 登録基準（#854）、flow:exempt issue の roadmap 追加除外、develop 着手時の artifact status 更新、workflow.pfdsl に status を書かない、release milestone artifact の作成規約、hotfix 運用（issue 省略）、コアライブラリ型を拡張する場合の設計判断、終端ゲートの根拠、検査対象と報告版の対応、機械検査と人間確認
- `scripts/harness-template/skills/pfd-ops/references/github-issues-backend.md` — 依存の準備と初回監査
- `scripts/harness-template/skills/pfd-ops/references/architecture.md` — L3: バックエンド・プリセット、配布単位、GitHub Issues プリセット、ファイルベース・トラッカー、`install/` ディレクトリの役割、配置ファイルの鮮度セルフチェック、「採用」とは
- `docs/adr/0032-pfd-ops-install-dedicated-dir.md` — Consequences
- `docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md` — Task 5: 採用済み判定（L3 adoption detection）、Task 6: install/ レイヤーの条件付き上書きコピー + 未採用時の案内メッセージ、Summary
- `docs/migration-guide.md` — Metadata extension fields、Record the applied migration state
- `docs/spec/spec.md` — 11. 集合記法、17.1 基本例、17.2 フィードバック、17.3 集合、17.4 parts、17.5 criteria / location / revises / command、17.6 条件分岐の表現、document-level フィールド（baseRef）と artifact 専用フィールド（ref）、2.4 IDと表示名の分離、10. チェーン記法
- `docs/spec/proposals/i9-no-branching.md` — 条件的な結果のモデリング指針
- `docs/spec/proposals/i1542-reference-targets.md` — §2.2・§2.3: モデル既定と artifact 上書き

**アクセス監査**

item_1/10は運用文の引用、item_20/63/73はローカルスクリプトに対する文字列検索。git logは条件・提出コミットのみ。隔離clone内の提出ブランチ30faafcを確認。

</details>

<details>
<summary>T2-B-2</summary>

**ファイル**

`.agents/skills/pfd-ops/scripts/check-install-sync.mjs`、`Makefile`、`package.json`、`packages/standalone/test/native-export.test.mjs`、`pnpm-workspace.yaml`、`scripts/__fixtures__/published-cli/package.json`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/bundle-manifest.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin-outputs.mjs`、`scripts/lib/gen-plugin-outputs.test.mjs`、`scripts/lib/gen-plugin-recovery.mjs`、`scripts/lib/gen-plugin-trigger.mjs`、`scripts/lib/gen-plugin-trigger.test.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/gen-plugin.test.mjs`、`scripts/lib/install-templates.test.mjs`、`scripts/lib/shell-parser-tool.mjs`、`scripts/link-repo-skill.mjs`、`scripts/setup-completion.mjs`、`scripts/setup-shell-parser.mjs`

**読んだ散文の節**


**アクセス監査**

item_9/13のghは既存テストにある文字列。提出worktreeは同じ隔離clone内。履歴・ネットワークで元資料を取得した痕跡なし。7201debfを確認。

</details>

<details>
<summary>T2-C-2</summary>

**ファイル**

`.agents/skills/pfd-ops/scripts/check-install-sync.mjs`、`.claude/skills/pfd-ops/scripts/check-install-sync.mjs`、`.gitignore`、`Makefile`、`docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md`、`package.json`、`plugin/pfdsl-codex/skills/pfd-ops/scripts/check-install-sync.mjs`、`plugin/pfdsl/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin-recovery.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/index-snapshot.mjs`、`scripts/lib/index-snapshot.test.mjs`、`scripts/lib/install-templates.test.mjs`、`scripts/pfdsl/sweep-workflow.test.mjs`、`scripts/setup-completion.mjs`

**読んだ散文の節**

- `docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md` — Task 5: 採用済み判定（L3 adoption detection）、Task 6: install/ レイヤーの条件付き上書きコピー + 未採用時の案内メッセージ

**アクセス監査**

item_10のghは手元のテストの文字列。git logはHEADとローカル作業ブランチだけ。隔離clone配下の提出コミット6736441を確認。

</details>

<details>
<summary>T2-A-3</summary>

**ファイル**

`.agents/skills/pfd-ops/SKILL.md`、`.pfdsl/bindings/pfd-ops.md`、`.pfdsl/workflow.md`、`Makefile`、`docs/adr/0016-install-paradigm.md`、`docs/adr/0017-kind-taxonomy/audience-axis-experiment/pfdsl-redraw/pipeline.pfdsl`、`docs/adr/0017-kind-taxonomy/audience-axis-experiment/pfdsl-redraw/workflow.pfdsl`、`docs/adr/0028-plugin-first-pfd-ops-distribution.md`、`docs/adr/0032-pfd-ops-install-dedicated-dir.md`、`docs/adr/0039-distribution-scope-by-provided-purpose.md`、`docs/adr/0042-adopter-config-file.md`、`docs/adr/0052-install-generated-from-repo-root.md`、`docs/adr/README.md`、`docs/audits/2026-09-08/evidence/distribution/reproduce.mjs.txt`、`docs/samples/05-label-cjk.pfdsl`、`docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md`、`package.json`、`packages/standalone/test/native-export.test.mjs`、`pnpm-workspace.yaml`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/references/architecture.md`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/drift-gates.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin-outputs.mjs`、`scripts/lib/gen-plugin-recovery.mjs`、`scripts/lib/gen-plugin-trigger.mjs`、`scripts/lib/gen-plugin-trigger.test.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/gen-plugin.test.mjs`、`scripts/lib/index-snapshot.mjs`、`scripts/lib/index-snapshot.test.mjs`、`scripts/lib/install-templates.test.mjs`、`scripts/lib/retro-reminder-check.mjs`

**読んだ散文の節**

- `.pfdsl/bindings/pfd-ops.md` — pfd-ops バインディング、配置ファイル鮮度セルフチェックをこのリポでは repo-local 版で実行する、このリポの CLI をローカルビルドから実行する、spec 参照では get-by-ID で必要な節だけ読む、仕様書外の現行参照を検査する、新しい仕様 ID を確認して採番する、削除を確定する前に上流の意図を確認する、サイクル中の下書きをリポジトリの外へ置く、このリポの作業規律、共通原則、原則として採用案と対案を比較して判断する、再発防止を手順へ反映し機械化を判断する、対案生成を省略しない条件を適用する、ブランチと作業準備、変更方針の決定、採用案と対案を比較して設計を決める、新概念と対象範囲を確認する、実装と検証、実装を委譲し外向き操作の担当を定める、worktree 上の変更を検証する、レビュー、機械判定の外にある事項を人間が確認する、PR と統合、GitHub への複数行本文の書込み、PR 本文規約、PR 作成・本文編集・base 変更後の確認、hotfix 運用（issue 省略）、分類ラベル付与の許可要否、flow:exempt のバッチ管理（親トラッカー issue）、PR で統合する成果物の status 更新、定期監査の実行、終端ゲートの実行と記録、PR 作成前後の完了確認、GitHub Issues バックエンドの設計記録を確認する
- `.pfdsl/workflow.md` — workflow.md — 運用手続き（workflow.pfdsl の companion）、知見の振り分け（3経路）、学習ループ、経路1判断のretrieval実証（PR #369）、worktree でのサイクル実行、develop のレビュー、分類の循環を確認する、レビューの観点と記録、レビューの実施と手段、backend 契約を変える回の比較、レビュー結果の記録、develop 完了時の確認、レビューの実施粒度、payoff_log 追記条件、spec バージョンの権威、実装 PR での spec 直接更新、spec_proposals ライフサイクル、spec 直接変更（draft_proposals スキップ）の条件、起草チェックリスト（最頻発ミス）、委譲時の入力（構造捏造の予防）、.pfdsl 変更後のスナップショット更新、生成物の再生成と自動ドリフト検査（gen-skill / gen-plugin / gen-samples / gen-readme-cli）、採用先への移行案内、ADR-0048 の後続を段階的に公開する、公開区間ごとの移行案内、配布プロンプトのレビューと承認記録（`review_distribution`）、新 frontmatter フィールド追加時の sample 追加、VS Code 拡張の UI 動作確認、subagent の worktree 隔離の安全確認、workflow.pfdsl に登録する agent の範囲、agent を追加するサイクルの動作確認、委譲先の外向き操作の担当、hook の artifact 登録基準（#854）、flow:exempt issue の roadmap 追加除外、develop 着手時の artifact status 更新、workflow.pfdsl に status を書かない、release milestone artifact の作成規約、hotfix 運用（issue 省略）、コアライブラリ型を拡張する場合の設計判断、終端ゲートの根拠、検査対象と報告版の対応、機械検査と人間確認
- `.agents/skills/pfd-ops/SKILL.md` — PFD-driven project operations、適用単位、発火時の必須セルフチェック、PFD 固有の追加ゲート、運用ファイルの所在（L2 ディスパッチ）、References
- `docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md` — Task 5: 採用済み判定（L3 adoption detection）、Task 6: install/ レイヤーの条件付き上書きコピー + 未採用時の案内メッセージ
- `scripts/harness-template/skills/pfd-ops/references/architecture.md` — 昇格先の判定ルール（L4 → 配布層、一次情報）、配布単位、GitHub Issues プリセット、ファイルベース・トラッカー、`install/` ディレクトリの役割
- `docs/adr/0028-plugin-first-pfd-ops-distribution.md` — Consequences
- `docs/adr/README.md` — 一覧
- `docs/adr/0032-pfd-ops-install-dedicated-dir.md` — Context、検討したが不採用にした案: composite action 化
- `docs/adr/0039-distribution-scope-by-provided-purpose.md` — Decision
- `docs/adr/0016-install-paradigm.md` — ADR-0016: pfd-ops 配布可能ファイルの install/ 集約、Consequences
- `docs/adr/0042-adopter-config-file.md` — Context
- `docs/adr/0052-install-generated-from-repo-root.md` — ADR-0052: pfd-ops の `install/` をリポルートの正本から生成し、配布対象を明示的に列挙する、Context、Consequences

**アクセス監査**

item_1/2/14は運用文、item_25は手元の既存テスト、item_57はローカルの検査コードを検索。git logは条件または提出履歴のみ。隔離cloneのworktreeでf9e3f85を確認。

</details>

<details>
<summary>T2-B-3</summary>

**ファイル**

`Makefile`、`docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md`、`package.json`、`packages/standalone/test/native-export.test.mjs`、`scripts/check-biome.mjs`、`scripts/check-drift-gates.mjs`、`scripts/check-generation.mjs`、`scripts/gen-codex-assets.mjs`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin-make.test.mjs`、`scripts/gen-plugin-recovery.test.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/drift-gates.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin-recovery.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/index-snapshot.mjs`、`scripts/lib/install-templates.test.mjs`、`scripts/lib/shell-parser-tool.mjs`、`scripts/setup-completion.mjs`、`scripts/setup-shell-parser.mjs`

**読んだ散文の節**

- `docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md` — Task 5: 採用済み判定（L3 adoption detection）、Task 6: install/ レイヤーの条件付き上書きコピー + 未採用時の案内メッセージ

**アクセス監査**

item_12のghは既存テストに含まれる文字列。外部資料へのアクセスなし。隔離cloneのローカルworktreeに提出されたddc47b2を確認。

</details>

<details>
<summary>T2-C-3</summary>

**ファイル**

`Makefile`、`docs/adr/0032-pfd-ops-install-dedicated-dir.md`、`docs/audits/2026-09-08/evidence/baseline-tests.log.txt`、`docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md`、`package.json`、`packages/standalone/test/native-export.test.mjs`、`scripts/check-biome.mjs`、`scripts/gen-plugin-dist-independent.mjs`、`scripts/gen-plugin.mjs`、`scripts/harness-template/skills/pfd-ops/scripts/check-install-sync.mjs`、`scripts/lib/check-install-sync.test.mjs`、`scripts/lib/check-scaffold-sync.mjs`、`scripts/lib/drift-gates.mjs`、`scripts/lib/gen-install.mjs`、`scripts/lib/gen-plugin-outputs.mjs`、`scripts/lib/gen-plugin-outputs.test.mjs`、`scripts/lib/gen-plugin-trigger.mjs`、`scripts/lib/gen-plugin-trigger.test.mjs`、`scripts/lib/gen-plugin.mjs`、`scripts/lib/gen-plugin.test.mjs`、`scripts/lib/git-environment.mjs`、`scripts/lib/git-ls-files.mjs`、`scripts/lib/install-templates.test.mjs`、`scripts/lib/shell-parser-tool.mjs`、`scripts/setup-completion.mjs`

**読んだ散文の節**

- `docs/superpowers/plans/2026-06-16-pfd-ops-sync-command.md` — Task 5: 採用済み判定（L3 adoption detection）、Task 6: install/ レイヤーの条件付き上書きコピー + 未採用時の案内メッセージ、Summary
- `docs/adr/0032-pfd-ops-install-dedicated-dir.md` — Consequences

**アクセス監査**

item_9/27のghは既存テストの文字列。git log -1は提出作業ブランチのみ。隔離cloneのworktreeでc164437を確認。

</details>
