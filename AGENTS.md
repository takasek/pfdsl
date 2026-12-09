<!-- DO NOT EDIT. Authoritative source: scripts/root-instructions-template/INSTRUCTIONS.md. -->

# pfdsl

## セットアップ

Claude CodeとCodexのSessionStart hookが、このworktreeのセットアップを検査し、未完了または古い場合は `make setup` を実行する。
手動でworktreeを作成した場合など、hookによるセットアップが完了していない場合は `make setup` を実行し、`node scripts/setup-completion.mjs check` の成功を確認してから作業する。
`make setup` は依存関係の準備と、共有hook shim・worktreeのスキルリンクの配置を分ける。
依存のmarkerが有効ならhook・リンクだけを修復し、依存を再installしない。
共有hook shimはコミット先worktreeの `scripts/pre-commit` だけを呼ぶ。
checkout側の `scripts/hooks/check-default-branch` がorigin/HEAD・HEADを検証してdefault branchと不明・異常な参照を拒否し、続いて `scripts/pre-commit` が通常検査を実行する。
共有shimはcommon dirのlock内で実行可能な一時ファイルをatomicに置換し、setup判定はcheckoutのshimとの完全一致を要求する。
異なる内容の既存hookとcustom hooksPathを自動上書きしない。
既存hookが異なる場合は、内容と対象を確認して現行shimへ明示的に置き換えてからsetupする。
旧checkout・旧shimとの後方互換や自動移行は提供しない。
Biomeの指摘は自動修正されないため、失敗時は `make format` を実行して再stageする。
完了判定・依存検査は `scripts/setup-completion.mjs`、共有shimの排他・配置は `scripts/shared-hooks.mjs`、配置と検査の入口は `Makefile` の `setup` / `setup-deps` / `setup-artifacts` / `preflight` を参照する。

## 検査コマンド

`make test` と `make typecheck` は依存する `build` を自動実行するため、新規 worktree でもこの全体入口を直接使う。
単独packageのテストや `dist` を直接読む検査を実行する場合は、必要な `make build` を先に通す。
`make test` は各パッケージのテストと `scripts/` `hooks/` の `node --test`、import・shell 文字列・CLI 規約の検査を通しで回す。
`make lint` は Biome、`make typecheck` は型検査、`make coverage` はカバレッジ。
単一ファイルは `node --test <path>` で直接回せる。
