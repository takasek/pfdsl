# roadmap.md — issue 管理バインディング（roadmap.pfdsl の companion）

この companion を読んだ後、pfd-ops スキルが未ロードならロードし、`references/work-cycle.md` の運用契約とサイクル手順を確認すること（ロード済みなら再ロード不要）。

`roadmap.pfdsl` は issue 依存構造のみ管理する。
issue の一次情報と同期手段はここに書く。
pfd-ops skill の L2 ディスパッチがこのファイルを参照する。

## バックエンド

GitHub Issues。
規約と採用手順は `scripts/harness-template/skills/pfd-ops/references/github-issues-backend.md`（L3 プリセット）に従う。

## このリポのインスタンス値

- 一次情報: github.com/takasek/pfdsl/issues
- 同期監査スクリプト: `scripts/pfdsl/audit-issues-flow.mjs`（読取専用）
- 完了チェーン回収スクリプト: `scripts/pfdsl/sweep-completed-chains.mjs`（`--write` なしは列挙のみ。デフォルトブランチへの push で `.github/workflows/pfdsl-sweep-completed-chains.yml` が実行し PR を起票する）
- 監査対象: `.pfdsl/roadmap.pfdsl`

## 運用対象の計画 PFD

ワークサイクルの選択ステップが列挙する対象:

- `.pfdsl/roadmap.pfdsl` — オープン issue の依存グラフ

**保持範囲**: 規則は L3 reference「完了チェーン回収」が一次情報。
このリポで完了履歴を持つ一次情報は closed issue・git 履歴・`docs/adr/`・`docs/spec/spec-history.md`・npm レジストリ・VS Code Marketplace で、roadmap はこれらの写しを持たない。

## プレビュー改善の管理単位

プレビューの表示・編集・移動の改善実装は `preview_editing_usability` に集約する。
関連Issueの分割・統合は作業の内訳であり、それだけで別の作業サイクルやroadmap工程を要求しない。
現在の仕様・担当・改善範囲・残件は、この artifact の `location` が指すIssue本文と、その管理先から参照する要求Issue・所有者の採否記録・版固定の受入計画を読む。
完了した生成工程を図から回収した後も、この artifact を入口として参照できるようにする。
個別成果物の完了はその実装と検証で判断し、束全体や他Issueの未完了から推定しない。
既存の依存入力と完了済み基盤の証拠を保持し、実装完了から実機合格を推定しない。

## GUI領域の実装・実機受入・公開

実装時は必要な自動検証・独立レビューと実行可能な受入テスト計画の追加／更新まで行う。
実機確認は後工程の受入Issueでまとめて行い、未実施だけを理由に実装PR・次工程を止めない。
実装完了・実機合格・公開完了は別々に判断し、PRの最終レビューとマージは人間に残す。
この運用の適用範囲は受入工程の `location` が指す共通受入Issueで管理し、その範囲ではbinding・workflowの従来の実機確認待ちより本節を優先する。
通常の自動test・既存CIは維持する。

対象Issueの一覧・担当・要求と試験IDの対応・対象版・ホスト別の公開範囲・進捗・残件はIssue本文を正本とし、roadmapへ写さない。
共通受入Issueを一つの入口とし、機能別・ホスト別に確認項目の正本を増やさない。
実装・公開の詳細要求はそれぞれの担当Issue、版に結び付く操作と期待結果は[受入計画](../packages/standalone/ACCEPTANCE-PLAN.md)、実結果は[版別受入記録](../packages/standalone/ACCEPTANCE.md)とevidenceに置く。
[移管時の対応記録](../packages/standalone/ACCEPTANCE-MAPPING.md)は当時の照合履歴とし、現在の対象一覧・担当の台帳として更新しない。
Issueの追加・分割・統合・担当変更は共通受入Issueの管理表へ反映し、既存の試験IDを再利用できる限り計画やroadmapの改修を要求しない。
操作や期待結果が変わる場合は実装版に対応する計画を更新し、成果物・工程間の依存・完了の意味が変わる場合はroadmapを更新する。
このGUI領域ではバックエンドのIssue単位のラベル判定へのローカルな補足として、既存工程・成果物の内訳に当たる詳細Issueは、実装・仕様追加を含んでも `flow:exempt` として工程のIssueから参照する。
工程を管理するIssueは `flow:managed` とし、詳細Issueの要求と完了証拠を集約して成果物の完了を判断する。
既存成果物で表せない製品能力や新しい工程間依存を追加する作業は、既存バックエンド規約に従い `flow:managed` として登録する。
この補足は共通受入Issueが管理するGUI領域だけに適用し、配布バックエンド・監査・他領域の分類は変更しない。
既存processのID・`location` は登録済み工程の参照であり、関連する詳細Issueの全番号を同期する一覧にはしない。

公開するホストに必要な受入結果を要求し、他ホストの未確認を追加ゲートにしない。
候補配布物の準備はその実機合格より先に進め、受入対象の生成と受入成功の循環を作らない。
共通受入Issueの中で対象版・ホスト・結果を区別し、必要な試験の未実施や既知の不合格を合格・対象外へ読み替えない。
受入processは公開に必要な成果物と実行依存を表し、共通Issueとは別の試験一覧を持たない。
同じ入力・同じ後続を持ち、間に重要な引き渡しがない内訳は一工程・一成果物にまとめ、個別の進捗はIssueで管理する。
着手条件や公開条件を左右する実際の依存が異なる場合だけ工程・成果物を分ける。
GitHubのIssue更新とGit文書のmain反映は別の時点であり、未マージ文書は実在するPR・公開済みcommitから参照する。

## プリフライト・ゲート集約スクリプト（#354）

- **選択フェーズ（pfd-ops 手順1）**: `GH_HOST=github.com node scripts/cycle-status.mjs [--base <branch>] [--issue <n> ...] [--artifact <key>]` を実行し、1 回の JSON 出力に従う。
  `--base` の既定は `main` である。
  出力の各フィールドと終了コードは `scripts/lib/cycle-status-steps.mjs` の `runCycleStatus` と `cycleStatusExitCode` が一次情報。
  - 対象は ready 一覧から目的・期限・工数と併せて選び、`--issue <n>` を明示して再実行する。
    候補の `location:` が必要なら `meta get .pfdsl/roadmap.pfdsl <process-id> location` で取得する。
  - 終了コード 0 を、対象の解決・一次資料の確認・設計や承認の確認済みと読まない。
    設計の確定・未確定と記録の適否は機械判定しないので、`manualChecks` が案内する binding「採用案と対案を比較して設計を決める」に従う。
  - `staleTree` で拒否されたら、`origin/<base>` を起点にサイクルのブランチを切ってから再実行する（遅れたツリーで古い版が走ること・その拒否は拒否する版でしか起きないことは `.pfdsl/bindings/pfd-ops.md`「このリポの作業規律」の「ブランチと作業準備」が一次情報）。
  - `dirtyTree` で拒否されたら、出力の `message` に従って前サイクルの未コミット変更を持ち込まない状態にし、再実行する。
  - `commitsAheadOfBase` が 0 でなければ前サイクルのブランチに乗っている可能性がある。
    既存ブランチの意図的な継続もあるため、スクリプトは拒否せず、続けるかを判断する。
  - `releasePending.needsAction` の false は「公開までにやるべきことが残っていない」であり、「`make release` が成功する」ではない。
    true の理由は `report` の行にしか出ないので、行のほうを読む。
    値の一次情報は npm レジストリ・Marketplace・git なので、台帳へ書き写さない。
    `needsAction` が何を畳み込むかは `scripts/lib/release-status-check.mjs` の `needsAction` の JSDoc が一次情報。
  - `unregisteredManagedIssues` か `untriagedTargetIssues` が非空なら、着手前に roadmap へ依存チェーンを1本足して `flow:managed` を付けるか、`flow:exempt` へ分類する。
    `audit-issues-flow.mjs` は全 open issue の同じ欠落を advisory でしか報告しないため、着手前に対象 issue の欠落を示すのはこの出力だけである。
  - 出力 artifact の候補が複数なら `--artifact <key>` を付けて再実行する。
    `gateCheckCommand` が出ていない結果を終了コードだけで選択済みと読まず、`--no-artifact` へ自分で切り替えない。
- **終端ゲートの実行（pfd-ops 手順3）**: `workflow.md`「終端ゲートの根拠」に従う。
  対象 issue を含むコマンド構築規則も同節に置く。
- `cycle-status.mjs` と `gate-check.mjs` は `packages/cli/dist/cli.js` を使うため、先にビルドする（前提は `workflow.md`「worktree でのサイクル実行」の「worktree 前提」）。

## Open PR（ワークサイクル選択前に確認）

`node scripts/cycle-status.mjs` の `openPRs` で PR の番号とタイトルを確認し、今回の作業に競合するかを判断する。

PR には roadmap 差分の有無によらず `check-roadmap-registration.yml` が付き、PR が閉じる issue の分類・roadmap 登録の欠落を FAIL にする。
対象集合の導き方は `scripts/check-roadmap-registration.mjs` の冒頭コメントが一次情報。

**`gh` CLI が使えない環境（Claude Code Remote 等）での代替**: `cycle-status.mjs` / `gate-check.mjs`（内部の `audit-issues-flow.mjs`）は `gh` を呼ぶが、`GH_TOKEN` / `GITHUB_TOKEN` があれば `github-ops.mjs` の HTTP backend へ落ちる。
token も無い場合は GitHub MCP server のツールで個別に代替する。
PR 一覧は `list_pull_requests`、PR の本文・レビューは `pull_request_read`、設計の確認は `issue_read` で本文とコメントを取得して読み、`audit-issues-flow` 相当は対象 issue の分類と process の `location:`・入出力依存を roadmap.pfdsl の記載と手で突き合わせる。
利用不能（SKIP・exit 2）と実エラー（FAIL）の区別は `scripts/pfdsl/lib/github-ops.mjs` の冒頭コメントとそのテストが一次情報。
`github-ops.mjs` の HTTP backend はリポ内スクリプトが必要とする operation の互換層であり、issue コメントや PR 本文の作成・編集を代行する汎用 GitHub write adapter ではない。
GitHub 側にしか無い読み（`closingIssuesReferences` 等）を本文の正規表現で再構成しない。
再構成すると、Development sidebar で手動リンクされた PR が「closing issue 0件」に見える。

cloud session の開始 checkout が primary の場合、その場所での merge・reset・checkout による更新は案内しない。
新しい版を検証する場合は、意図した remote branch の最新 commit SHA を指定した新しい session を開始する。
このリポの Claude 設定は `worktree.baseRef: "head"` で、EnterWorktree は現在のローカル HEAD を継承する。
新規作業は更新済み `origin/<base>` と同じ commit、既存 PR の継続・検証は対象 PR の完全な commit SHA で session を開始し、EnterWorktree の前後で HEAD の一致を確認する。
fetch はローカル HEAD を進めず、未コミット変更も native worktree へコピーされないので、古い版を起点にした native worktree を最新版の検証として扱わない。
native worktree の作成では SessionStart が再実行されると仮定せず、割り当てられた worktree で `make setup`、続いて `node scripts/setup-completion.mjs check` を実行する。
取得済み ref へ更新する場合は、割り当てられた worktree の feature branch と未コミット差分を確認し、利用中の harness とユーザーの承認範囲に従う。
履歴が分岐している場合や権限で止まった場合は状態と理由を報告し、別 checkout や破壊的操作で回避しない。
`origin/HEAD` 修復の受入確認と、旧 hook で回復不能になった既存 cloud session の再起動は、修正版の setup と hook を含む新しい clone で行う。
旧 checkout のまま再起動しても hook の内容は更新されない。

## 終端ゲート追加項目（issue 固有）

**タイミング規約**: issue クローズと flow 確定（下記「マージ時にのみ」の2項目）は **main への PR マージ時**に行う（生態系図 merge_pr: 進捗・issue 更新はマージで正本になる）。
PR はレビューで変わる・却下される可能性があるため、PR 作成時点では行わない。
サイクルが PR 作成で終わる場合、この2項目は「マージ時に実施」と記録して未了のまま閉じてよい。
**feature branch への中間 PR では `closes #xxx` を使わない**（理由と規約は `.pfdsl/bindings/pfd-ops.md`「PR 本文規約」が一次情報）。
**出力 artifact の status done 更新はこれに含まれない** — 出力 artifact の done への更新条件と変更単位は、binding「PR で統合する成果物の status 更新」に従う。

**着手時**: develop ブランチを切った時点で、実装対象の出力 artifact を `todo → wip` に更新する（規則の一次情報は workflow.md「develop 着手時の artifact status 更新」）。

**着手前の選択記録**: 実装着手前に、選んだ方針を issue コメントとして残す。
対象は利用者が選び `--issue` で明示した各 issue で、候補の列挙の有無は問わない。
既存の採用済み記録があればそれを確認して使い、記録不足だけを理由に再承認を求めない。
判断・理由・候補の扱い・前提を外した案の検討・決定変更と承認の追跡は binding「GitHub Issues バックエンドの設計記録を確認する」に従う。
固定の書式・項目順は要求しない。
投稿・編集直後の exact-write readback は `.pfdsl/bindings/pfd-ops.md`「GitHub への複数行本文の書込み」に従う。
記録の存在・正本・承認根拠への参照と対応は人間が必ず確認し、終端ゲートの成功をその代わりにしない。
記録の欠落や正本の曖昧さは既存の記録の補修・確認で解消し、決定を変える場合は必要な承認を得て、変更前後を辿れる形を binding の同節に従って残す。
既存実装との整合は通常の追加コミットで直し、日時の変更やコミットの再作成を回復手順にしない。

汎用ゲート（status 更新 / check 通過 / 論理単位コミット / PR 集約）に加え、**マージ時にのみ**:

- [ ] 完了した issue をクローズし、進捗・新発見を issue に反映した
- [ ] issue close を status 更新や削除の契機にしていない。完了チェーン回収は採用したバックエンドの既定ブランチへの push 駆動に従う

**PR 本文と issue 連携**: 参照の使い分けと、PR 作成・本文編集・base 変更後の確認は、`.pfdsl/bindings/pfd-ops.md`「PR 本文規約」が正本である。
このリポの CI `check-closes-reference.yml` はデフォルトブランチ向け PR のリンクの有無を検査する。
PR 作成前にはリンクも本文も存在しないので、終端ゲートにはこの CI の項目を置かない。
CI はトークンの有無でなく GitHub のリンクの有無を見るため、コードフェンス内の `Closes #<n>` は通らない。

**hotfix PR の明示**: 緊急修正（バグ修正、誤り修正）を PR にのせる場合は description 冒頭に `hotfix:` を明記する。
レビュー優先度・マージ判断の依拠になる。
`check-closes-reference.yml` が閉じる issue の無い PR の hotfix 宣言として認めるのは行頭の `hotfix:` で、コロンまで含めて一致させる（`.pfdsl/bindings/pfd-ops.md`「hotfix 運用（issue 省略）」は「"hotfix" と明記」とだけ書くが、機械が読むのはこちらの厳しい形）。

- [ ] このサイクルで起票した issue を `flow:managed` / `flow:exempt` に分類した（判定は L3 reference の「ラベル判定基準」に従う）
- [ ] `flow:managed` の issue がすべて roadmap.pfdsl の artifact として登録済みか確認した（exempt は登録しない）
- [ ] `audit-issues-flow` の分類・登録検査が通過した（`gate-check.mjs` の同名の行。単独では `node scripts/pfdsl/audit-issues-flow.mjs`。更新日時・priority の完全一致は要求しない）

**バージョン artifact を起こす契機と criteria の形**: 規定の一般形は `scripts/harness-template/skills/pfd-ops/references/work-cycle.md` の「成果物の門番」が一次情報。
ここにはこのリポのインスタンス値だけを置く。

- 対象ノード: `spec_vXXX` / `cli_release_*` / `ext_vXXXX`
- 版履歴の一次情報: spec は `docs/spec/spec-history.md`（`scripts/check-spec-history.mjs` が release 前に機械検査する）、npm は npm レジストリ、extension は Marketplace
- criteria の具体形: npm は `npm view @pfdsl/cli versions に 0.0.11 が含まれる`、extension は `npx @vscode/vsce show takasek.pfdsl --json の versions に 0.0.14 が含まれる`
- 契機2 の除外: npm・Marketplace の公開版でも、roadmap 管理下の実装 artifact を含まない版（`flow:exempt` の修正のみで出た版等）は起こさない
- artifact の `criteria` が図に存在しない版番号に言及していてもよい。
  その版番号は上の一次情報を指す外部参照として読む

最新1件しか返さない手段は、公開後に latest が進むと対象版を確認できなくなるため、版 criteria の判定手段にしない（品質ガイド「criteria は判定できる形で書く」）。
このリポで当たるのは、dist-tag `latest` を返す `npm show @pfdsl/cli version` と「Marketplace の takasek.pfdsl version」、および `scripts/release-status.mjs` の gallery API 呼び出し（`flags: 514` + `pageSize: 1`）である。

**spec バージョン artifact の issue 管理**: `spec_vXXX` 系の artifact は GH issue 管理対象外。
「完了した issue をクローズ」ゲートは NA とする（artifact の criteria 達成のみで完了を判断する）。

**spec 統合プロセスの前バージョン入力**: 新しい `integrate_spec_vXXX` プロセスを roadmap に追加する際、前バージョンの spec artifact が上の保持範囲でグラフに残っていれば、新バージョン artifact に `revises:` を設定する。
残っていなければ設定しない — 版の前後関係の一次情報は `docs/spec/spec-history.md` で、参照先のないフィールドを書いても `check` が dangling として落とすだけである。
起こしていない版を飛ばして繋いでよい。
`>>?` フィードバック入力は使わない — V011（strict mode の feedback 到達性検査）は `>>?` を前方到達可能な修正ループとして検査するが、版の前後関係はそれに当たらず誤検出になる。

**`integrate_spec_vXXX` の入力列挙**: `integrate_spec_vXXX` の通常入力には、そのバージョンで spec に統合される全ての変更を引き起こした artifact を列挙する。
「実装が完了した artifact のうち、未統合のもの」を漏らさず書く。

**CLI 公開工程の入力列挙**: `release_cli` タグを持つ工程には、その公開に含まれる全実装 artifact を入力として列挙する。
実装 artifact の追加と同一サイクルで公開工程の入力集合も更新する（後回しにすると artifact が公開チェーンから切れる）。
版番号は事前予約せず、工程とタグの記述は workflow.md「release milestone artifact の作成規約」に従う。

**1公開イベント = 1 リリース artifact**: 計画段階で複数のリリースに分けていた実装群が結果的に1回の公開にまとまった場合、publish プロセスとリリース artifact も1つに統合する。
同じ版番号を持つ artifact を複数残すと、図が実在しない公開イベントを主張することになる。
統合したノードの `description` には、計画上いくつのリリースだったかを書く（統合の事実が失われると、入力集合が肥大しただけに見える）。

**レビュー findings の残余系 artifact**: `description` に個別 finding 番号（例: F1, F2）を issue 番号付きで除外列挙している場合、その finding が個別 issue として切り出される都度、切り出し先 issue の PR と同一コミットで除外列挙に追記する。
一次情報（レビュー findings 表）との二重管理になるため、追記漏れは列挙ドリフトの原因になる。
