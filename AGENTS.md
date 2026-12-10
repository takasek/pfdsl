<!-- DO NOT EDIT. Authoritative source: scripts/root-instructions-template/INSTRUCTIONS.md. -->

# pfdsl

成果物管理・進捗更新・ワークフロー運用は pfd-ops スキルに従う。作業サイクルの開始時に `.pfdsl/workflow.md` の実行・検証手続きを確認する。
作業の開始時に `.pfdsl/bindings/pfd-ops.md`「このリポの作業規律」の「共通原則」「ブランチと作業準備」を読み、以降は「変更方針の決定」「実装と検証」「レビュー」「PR と統合」の該当節に従う。

## 作業量と確認

ユーザーが許可した範囲の通常作業は、工程が移るたびに再承認を求めない。
小さな修正や方式が確定した作業に設計承認を追加せず、結果を大きく変える未決事項がある場合と、ユーザーが明示した待機点で確認する。
この方針はスキルの定型手順にも適用する。公開・破壊的操作・権限の拡張は、利用中のハーネスとユーザーの承認範囲に従う。

## PR 操作の承認範囲

PR 本文と issue 連携の規約は、`.pfdsl/bindings/pfd-ops.md`「PR 本文規約」に従う。
PR 作成・更新が承認済みなら、その対象・範囲に対応する issue のクローズ参照を本文に追加するためだけの再確認は不要とする。
ユーザーが指定した issue の OPEN 維持などの限定は守る。本文のクローズ参照は将来のマージ時の設定であり、即時の issue close や PR merge を実行する承認にはならない。

## セットアップ

SessionStart hookがセットアップを検査し、未完了なら `make setup` を実行する。
hookを経ずに作ったworktreeでは、`make setup` を実行し、`node scripts/setup-completion.mjs check` の成功を確認してから作業する。
`make setup` は内容の異なる既存のGit hookとcustom hooksPathを上書きしない。
その場合は既存hookの内容と対象を確かめてから、現行のshimへ明示的に置き換える。
旧checkout・旧shimとの後方互換や自動移行は作らない。
setupの内部は `Makefile` の `setup` / `preflight`、`scripts/setup-completion.mjs`、`scripts/shared-hooks.mjs` が持つ。

## 検査コマンド

`make test` と `make typecheck` は `build` を自動実行するので、新規 worktree でも直接使う。
単独packageのテストや `dist` を直接読む検査の前には `make build` を通す。
`make lint` は Biome、`make coverage` はカバレッジ、単一ファイルは `node --test <path>` で回す。

## 文字列の言語

ユーザーの目に触れる文字列（`docs/samples/` のサンプル、CLI 出力、エラーメッセージ、README 等の公開ドキュメント）は英語で書く。内部向け（スキル・`docs/spec`・ADR・`.pfdsl` の運用図・companion 等、メンテナが読む資料）は日本語でよい。サンプルの `label:` も英語。判断軸は「読み手が外部ユーザーか、内部メンテナか」。

## .pfdsl ファイルの記述

`description:` / `criteria:` 等の長い文字列は、句読点（。、）の位置でのみ改行してよい。意味の切れ目でない場所での改行は禁止。短い場合は1行に収める。

frontmatter で改行する場合は folded scalar (`>`) を使う。ほかの書き方は `fmt` が1行へ畳む（折返しが保存される範囲は ADR-0037）。

## Markdown の改行

`.md` の散文は文境界（。！？.:等）でのみ改行し、**読点（、）では改行しない**（.pfdsl の規約より厳しい）。字下げした行も対象で、コード片・文法記法はフェンスで囲む。pre-commit の `md-linebreaks` gate が staged ファイルを検査する。

## Markdown の見出し

手続きの見出しには、起動コマンド名よりも内容を表す名前を推奨する。
この指針は機械検査しない。

## 実装方針

t-wadaのTDDで。適切な粒度でコミットすること。

### コミット粒度

論理単位ごとに分割する。1コミット = 1つの一貫した変更。Conventional Commits 準拠（`feat(scope): ...`, `refactor: ...`, `docs: ...`, `feat!: ...` 破壊的）。

ただし事後的な分割（先に一括で変更してから複数コミットへ割り直す）が中間ファイル再構成等でトークン効率を著しく損なう場合は、論理単位の純度より作業順=コミット順を優先してよい。

変更束はブランチで作業し PR で main に統合する（main 直コミットしない）。
変更系 Git は `git -C <絶対パス>`、apply_patch の対象も絶対パスを既定の書き方にする。

コミットメッセージは**英語**。

直近の履歴 (`git log --oneline`) を参考にスタイルを合わせる。

## Codex の作業分担

Codex では通常の調査・実装を単独の agent で進める。
レビューは、実装時の会話・推論を引き継がない別 agent に依頼する。
要件・最終差分・必要な一次資料を渡し、実装側の結論や採用理由を先に与えない。自己レビューで代替しない。
レビュー以外の委譲は独立した並行作業に具体的な利点がある場合に行い、固定の orchestrator/worker 構成や多段委譲を要求しない。
レビューの観点と実施条件は `.pfdsl/workflow.md` の「レビューの観点と記録」「レビューの実施と手段」に従う。

## Codex 固有の責務境界

この節は本文中の git に関する指示より優先する。
親 agent が `git fetch`、stage、commit、`git push`、PR の作成・更新、issue の作成・クローズ・コメントを担当する。
subagent は worktree 内のファイル編集とテスト・検査だけを担当する。
subagent は git metadata 操作や外部公開操作を実行しない。
subagent の権限エラーはユーザーへ直接継続を求めず、親 agent へ引き上げる。
