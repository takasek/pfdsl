# pipeline.md — 変換境界の補足（pipeline.pfdsl の companion）

`pipeline.pfdsl` のグラフが運べない、変換境界に関する補足をここに置く。
pfd-ops skill の L2 ディスパッチがこのファイルを参照する。
各 process の入出力・挙動は図の description と `location` が指す実装が一次情報であり、ここでは言い直さない。

この図は「システムが動くとき、データは何に変換されるか。変換の境界はどこか」だけに答える。
収録範囲は**判断を含まない決定的変換**である（ADR-0035）。
判断・承認・裁量が変換の一部であるものは workflow.pfdsl 側に置き、実行主体が人か LLM か機械かは判定に使わない。

互いにエッジで繋がらない3本のチェーンを持つ。

- **b層**: .pfdsl ドキュメント変換（source → 構文木 → 正準化グラフ → 各出力）
- **生成**: 一次ソース → リポ内生成物（スキル・install/・plugin・描画物）
- **配布・公開**: plugin → 採用リポ／ユーザー環境、タグ → npm・Marketplace

`group` は成果物の存在様式（住処）で切り、層識別は `tags` で表す（両者は独立の軸）。
ファイルを分割する場合の線は「読み手が完全に別」の境界で、b層（読み手は CLI ユーザー・VSCode 拡張ユーザー）と生成・配布（読み手はメンテナ・採用リポ）の間に入る。
現時点では分割していない。

## Linux native の検証用ビルドと受渡し

`.github/workflows/desktop.yml` の `linux-native` job と後続の runtime job は、d 層の開発用ビルドを対象 Linux 環境の検証担当へ Actions artifact として渡す。
この経路は npm・Marketplace・macOS 配布の release request や公開タグを消費・生成しない。
図は d 層ホストのビルド・受入を変換ノードとしてモデル化していないため、この境界を本節で明示する。

検証担当は同梱の source commit と hash を照合し、対象 Linux の実行依存を確認してから GUI 操作・native corpus の受入を行う。
展開・起動と corpus の準備の手順は `packages/standalone/README.md` に従い、corpus の fingerprint は外側 AppImage でなく内側 native executable に合わせる。
同梱の `ldd`・GLES 検査の成功から、対象 desktop の依存解決・起動・実操作の成功を推定しない。
CI の unit・compile 成功と対象 desktop の実操作結果は別に記録する。

## a-g 層との対応

- **a（言語仕様）**: `docs/spec/spec.md`。
  図に現れない。
  validate が適用する V/W ルールの根拠だが、実装へ反映されるのは設計時であり、実行時に読まれる入力ではないため。
- **b（処理系）**: `tags: [b]` の process 群。
  実体は各 process の `location` が指す。
- **c（PFD読み書き分析skill）**: `pfdsl_skill`。
  b のホストとしては図外（次節）だが、`gen_skill` の生成物かつ `gen_plugin` の同梱素材としては図に現れる。
- **d（編集ホスト）**: `packages/vscode-extension/` と `packages/standalone/`（共通の文書処理・preview DOM は private な `packages/editor/`）。
  b のホストであり、データを供給も保管もしないため図に現れない（次節）。
- **e（a,bの配布）**: `push_cli_release_tag` / `publish_cli`、`push_libraries_release_tag` / `publish_libraries`、`package_vscode_release` / `verify_vsix` / `upload_vsix`。
  release request 以降の変換に判断は入らないためこの図に置く（ADR-0035）。
- **f（PFD運用フレームワーク）**: この図に現れるのは `gen_install` が生成する GitHub Issues 版の採用テンプレート `ops_install_templates`（`tags: [f2]`）だけである。
  手書きの規約本文 `ops_skill_general` / `ops_skill_l3` は workflow.pfdsl が持ち、内容と retro フィードバックの一次情報もそちらにある。
  ファイルベース・トラッカー版は実配置を要しないため採用テンプレートを持たない。
- **g（fの配布）**: `tags: [g]` の process 群。
  生成でもある process は `gen` タグも併せ持つ。

## ホスト（c/d）とbの関係

**ホストはグラフに現れない。**
c/d は b層パイプラインを起動・実行する側であって、変換に投入されるデータでも変換結果でもない。
`>>` 入力にすると「b が c/d に依存する」向きに逆転する（実際は c/d が b を呼ぶ側で、b は c/d の存在を知らない）。
tag で表すと is-a（層識別）と is-called-by（呼び出し関係）が同じ名前空間に混在して誤読を招く。
呼び出し経路の情報は各 process の description（「双方が呼ぶ」等）とこの節で運ぶ。

- b の process は CLI・VSCode 拡張の双方から呼ばれる。
  例外は `export_metadata` で、CLI サブコマンドが無く GUI ホストの export だけが呼ぶ。
- 人間の読み手は artifact 側の `externalStakeholders` で表す。
- 拡張の preview / hover / codelens / jump / document-link 等の UI 専用機能は、出力がエディタ内の一時表示のみで保存・再利用されないため artifact 化しない。

## 変換境界の定義

各 process の境界は図の description と `location` が一次情報である。
図だけでは読み取りにくいモデル化の判断を次に置く。

- `parse`・`normalize` は CLI サブコマンドとして露出しない内部境界である。
  グラフの閲覧は `graph` コマンド群が担う（ADR-0030）。
- `format`・`sort_meta`・`set_meta`・`reindex_meta` はソーステキストを独立に再 parse する別経路であり、`parsed_doc` を入力に取らない。
- `diff_graphs` の比較対象文書は、`parse_comparison`・`normalize_comparison` を独立に通る。
- `gen_skill` は `toolchain` をデータ入力として受ける。
  CLI help と CLI package version を SKILL.md に埋め込むため、それらだけが変わっても生成内容が変わるからである。
  生成内容を変えない実行前提のビルドは入力エッジにしない（`render_previews` の description 参照）。
- repo-root の `.claude-plugin/marketplace.json` は、前世代の `claude_adapter_output` から `gen_plugin` へのフィードバック入力である。

### 公開チェーン

**判断の境界は kind ごとの release request にある。**
リリースするか・どの版で切るかは workflow.pfdsl の `decide_cli_release` / `decide_libraries_release` / `decide_vscode_release` が判断し、request 以降の変換に判断は入らない。
そのため公開チェーン全体がこの図の収録対象になる。
CLI と libraries は tag が対応する publish workflow をゲートする。
両workflowのpublish jobは`npm-publish` environmentに属し、そのdeployment policyは`v*`と`lib-v*`のtagだけを許可する。
branch上で書き換えたworkflowからのpublishを止めるには、npm側のtrusted publisherがこのenvironmentを要求する設定になっている必要がある。
この設定はnpmjs.comで人が行い、リポジトリからは検査できない。
tagの作成は制限していないため、書き換えたworkflowを含むcommitを`v*`か`lib-v*`のtagとしてpushする経路は残る。
その実行はtag名がpolicyに合致するためenvironmentに入れると見込まれるが、npmが受理するかを含めて、実行しては確かめていない。
deployment policyの内容とtag作成の制限の有無はGitHub側の設定で、ここに書いたのは2026-12-27時点の観測であり、これもリポジトリからは検査しない。
VSCode 拡張は `.vsix` 生成後に tag を push するが、tag 処理は `.vsix` を読まないため、両者を同じ `package_vscode_release` の必須出力とし、順序は description に記す。
candidate を実際に読むローカル検証は別 process の `verify_vsix` であり、検証済み package だけを `upload_vsix` へ渡す。

**`manual_no_judgment`のprocessは、公開するかの判断を終えた後の人手手順を表す。**
VSIXのローカル検証・アップロードと、公開済みpluginのmarketplace参照更新（`pin_plugin_marketplace`）が該当する。
実行主体が人でも、入力を消費して公開物や参照を作る変換はこの図に置く（ADR-0035）。

`pin_plugin_marketplace` は、公開されたCLI版と同じtagのpluginを取得確認した後、通常PRでmainのmarketplace参照を実在tagへ更新する。
merge後のmainから参照と取得先を確認し、Claude Code marketplaceと現在のCodex互換経路がこの参照から公開snapshotを消費する。
tag内のmarketplaceは公開前のpinを保持しており、配布先を選ぶ正本はmainの`.claude-plugin/marketplace.json`である。

### PR経由の公開と公開後同期

release担当が通常branchで`make release-prepare VERSION=<VERSION>`を実行し、版数と生成物の差分を通常PRへまとめる。
librariesは`make release-libs-prepare`、VS Codeは`make vscode-prepare`を使う。
prepareは差分だけを残し、commit・push・PR作成は通常の作業手順が担当する。
人間が準備PRをmergeした後、release担当はcleanなcheckoutで、公開するfull SHAを`COMMIT`へ渡して`make release`・`make release-libs`・`make vscode-package`のうち該当するものを実行する。
HEAD・origin/main・既存tagとSHAの照合と、公開前の検査はrunnerが行う。
実行時には公開操作そのものの承認を得る。

CLI公開後、release担当は公開された`@pfdsl/cli@<VERSION>`を新しく取得し、今回のmilestoneが要求する挙動を確認する。
同じ版のremote tagが検証したSHAを指すことと、そこから取得した`plugin/pfdsl/`のreader-first資産・bundle manifestの整合も確認する。
このtagを指すmarketplace更新を通常PRとして準備し、人間のmerge後にmainのpfdslエントリの`url`・`path`・`ref`を読み戻し、その参照先からpluginを取得して確認する。
tagが取得できるだけの段階では、marketplace経由の配布完了とは扱わない。
この経路はClaude-compatibleな`plugin/pfdsl/`を対象とし、`plugin/pfdsl-codex/`の別marketplace配布を開始しない。

runnerのready表示は候補一覧であり、公開・取得・criteria確認の成功を表さない。
公開物確認後のroadmap同期はworkflow.pfdslの`map_deps`が担う。
release担当は`published_cli`と`plugin_marketplace_entry`を還流入力として、確認済みartifactだけをローカルCLIの`meta set <roadmap> <artifact> status done`で変更し、確認した版・tag/SHA・結果を本文へ記したroadmap同期PRを作る。
後でmainのpinが進んでも再確認できるよう、配布確認時のmain commitも同じ本文へ残す。
他のready候補と、公開または確認に失敗したartifactは未完了のまま残し、残作業を既存の追跡issueへ引き継ぐ。
版数準備PR、marketplace pin PR、確認後のroadmap同期PRの順で進め、review・mergeは人間が行う。

中断後は新しい状態台帳を作らず、準備差分・既存PR・remote tag・workflow・npm版・marketplace参照・artifact statusから再開位置を確認する。
tagの作成以降で止まった場合は同じ`COMMIT`でrunnerを再実行し、tagのSHA照合・既存remote tagの扱い・既存VSIXの確認はその出力に従う。
既存のVSIXは、対象SHAから生成されたと確認できなければ対象SHAから作り直す。
公開済みtagの確認は、その後mainが進んだことだけではやり直さない。
workflowの失敗・未検出やnpm版の未取得を成功へ読み替えず、同じtagの確認または対象を明示した再実行から再開する。
marketplace更新済みでmilestone未確認なら、残る取得確認とroadmap同期から続ける。

## plugin 配布チェーンの依存

各 process の挙動は description と `location` の実装が一次情報である。

- 同梱対象と四 target の mapping の一次情報は `scripts/lib/harness-inventory.mjs`（`harness_inventory`）である。
  スキル・agent を追加するときは、四 target すべてへ native・transform・intentional exclusion のいずれか一つを宣言する。
  PFD 側の照合は `scripts/check-skill-wiring.mjs` が行う。
- `gen_plugin` と `assemble_codex_plugin` は、`decode_harness_capabilities` が作る同じ `harness_capability_model` を兄弟入力とする。
  Codex adapter は生成済みの Claude root や manifest を入力にしない。
- 公式 Codex validator/runtime が root 直下の `skills/` を固定するため、Claude Code root（`plugin/pfdsl/`）と Codex native root（`plugin/pfdsl-codex/`）の skill tree を単一 root に混在させない。
- 採用リポの drift 検知は `check_install_sync` だけが担い、警告への対応は pfd-ops の `references/architecture.md`「配置ファイルの鮮度セルフチェック」が定める。

## ハーネスsurface変更前の四target確認

Claude Code起点かCodex起点かを問わず、source topology、semantic schema、delivery mapping、output surfaceのいずれかを変更する前に、影響するcapabilityについて`claude-repository`・`claude-plugin`・`codex-repository`・`codex-plugin`の四targetすべての処分をnative・transform・intentional exclusionから一つずつ決める。
Nativeまたはtransformを選ぶtargetには、そのtargetの生成物だけを読むtarget-local consumer probeと対象output surfaceを同時に宣言する。
Intentional exclusionを選ぶtargetには、空でない理由と利用者への影響範囲を宣言し、そのcapabilityが対象targetへ混入しないfixtureを対応づける。
変更をadapter出力へ進める前に、source decoder closure、四target mappingの一意性、probe fixtureとの対応、各adapterのoutput closureが検査対象になっていることを確認する。
Claude outputをCodexの期待値に使わず、Codex outputをClaudeの期待値に使わない。
各probeは対象targetのrootだけをfixtureとして読み、兄弟rootが無い状態でも成功しなければならない。

## モデル化対象外のツール

`scripts/gate-check.mjs`・`scripts/check-scaffold-sync.mjs` 等、このリポ自身の開発フローだけを検証するツールはこの図の対象外とする。
pfdsl の実行時変換でも配布物でもないため、pfd-ops `references/work-cycle.md`「成果物の門番」の変換 component の判定で、この種のツールの新規追加・変更は該当なしと扱ってよい。
採用リポへ配布する `scripts/pfdsl/audit-issues-flow.mjs` は `ops_install_sources` に含める。

## エラー・例外処理

- `package_vscode_release` は正常完了時の出力をモデル化する。
  `.vsix` 生成後に tag の作成・push が失敗して `.vsix` やローカル tag が残っても、remote に tag が無い限り release は未完了であり、残存物を正常成果物とは扱わない。
- `verify_vsix` が失敗した場合は remote tag が残る一方、検証済み `vsix_package` は生産されず `upload_vsix` がブロックされる。
- PDF/PNG 化（`export_image`）は `puppeteer` が未インストールだと明示エラーで失敗し、フォールバックしない。
  SVG 化（wasm 経路）はこの依存を必要としない。
