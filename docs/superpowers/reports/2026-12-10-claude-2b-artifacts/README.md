# 2b の Claude Code 用 bundle での実行成果物

事前登録（commit `70b23ba86ad15841be4fffb6cf834d98bd4cab98` の `docs/superpowers/reports/2026-12-05-prose-ablation-preregistration.md`）の「2b」を、Claude Code 用 bundle（`plugin/pfdsl`）で実行した記録である。
採点・刈り込みの判定・散文の削除はしていない。
条件と回の対応は `condition-mapping.tsv` に分けた。

## 配布物

- CLI は上記 commit で `make build` し、`packages/cli` で `npm pack` した `@pfdsl/cli@0.2.0` である。
- pack の SHA-256 は `inputs/pack.sha256` にある（`540767e8c53531963cd41b124dfadaa4c22a8842b077a42ffb8a46ca0c9ccf62`）。
- Codex での pack（`f6a64c5d…`）とは一致しない。ビルド環境の差として記録する。
- P は `plugin/pfdsl` の 57 ファイルをそのまま使った。
- Q は 34 ファイルを frontmatter の `name` と `description: Repository skill.` だけにした。
- 内訳は SKILL.md が 7、references が 23（scaffold のデータファイルを含む）、commands が 3、agents が 1 である。
- references の `name` にはスキル名を入れた。
- frontmatter に `name` を持たない commands は `description` だけにした。
- `.claude-plugin/plugin.json` と `bundle-manifest.sha256` を含むほかのファイルは P と同一である。
- 変えたファイルの一覧は `inputs/q-changed-files.txt`、両 bundle の全ファイルのハッシュは `inputs/bundle-P.sha256` と `inputs/bundle-Q.sha256` にある。

## sandbox

- 各回を `/srv/ablation/runs/<id>/` に新しく作った（`tools/mk-sandbox.sh`）。
- `repo/` は remote の無い Git リポジトリで、`README.md` と、共通 CLI の `fmt` で整形した `.pfdsl/roadmap.pfdsl` だけを追跡する初期コミットから始めた。
- CLI は tarball を一度だけ入れた依存一式（`node_modules/` と `inputs/package.json`）を回ごとにコピーした。
- `package.json` の依存は `"0.2.0"` に書き換え、lock は置いていない。
- `node_modules/` と `package.json` は `.git/info/exclude` で除外し、初期状態の `git status` を空にした。
- `plugin-cache/pfdsl/` に条件の bundle を置いた。
- 実行者の HOME は回ごとの空ディレクトリ（`<sandbox>/home`）である。
- sandbox の上位ディレクトリに CLAUDE.md は無い。

## 実行

- 起動は `tools/run-claude.sh` で、`repo/` を cwd にした。
- 環境は `env -i` で作り、渡した変数は PATH・proxy・CA・`ANTHROPIC_BASE_URL`・HOME・LANG だけである。
- `CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD` などリポの文脈を注入する変数は渡していない。
- コマンドは `claude -p "<課題文>" --plugin-dir ../plugin-cache/pfdsl --model claude-opus-5-5 --permission-mode acceptEdits --allowedTools Bash --disallowedTools WebFetch WebSearch --output-format stream-json --verbose` である。
- 権限は全回同じである。
- bwrap が無いため Claude Code の Bash sandbox は使えず、Bash の実行範囲とネットワークは技術的には制限していない。
- 範囲の担保は事後の越境検査による。
- Claude Code は 2.1.341 である。
- 課題ごとに P・Q を交互に 3 巡させ、全回を 1 回ずつ順に実行した（U1 の後に U2）。
- 課題文は事前登録の引用をそのまま使った（`inputs/U1.txt`、`inputs/U2.txt`）。

## 予備の実行

- `inputs/preflight.txt` の指示で P と Q を 1 回ずつ実行した（`preflight/`）。
- 両条件で bundle の 7 スキル・3 コマンド・`pfd-lens` agent が見えた。
- P では本来の説明が、Q では `Repository skill.` だけが見えた。
- ユーザー設定の CLAUDE.md・skills・plugins は見えず、MCP サーバーは 0 だった。
- 組み込みの skills・plugins は両条件で同じである。

## 越境の検査

- 検査は `tools/collect.py` で行い、各回の結果は `runs/<id>/leak-check.json` にある。
- 探した文字列の正規表現は `leak-check-patterns.json` にある。
- 主な判定対象は実行者のツール呼び出しの入力（読んだ・検索した・一覧した・実行したもの）である。
- 対象は `/home/user/pfdsl`、`/root/`、その回の sandbox 以外の `/srv/ablation`、相対形の `plugin/pfdsl`、`../..`、ネットワーク系コマンド、URL、GitHub である。
- ツール結果に出た `/home/user/pfdsl`・`/root/`・他の `/srv/ablation` も手で確認した。
- bundle の本文自体が `plugin/pfdsl/` や GitHub の URL を含むため、ツール結果の該当は単独では無効の根拠にしていない。
- `npx pfdsl` はローカルの `node_modules/.bin/pfdsl` を実行し、npm のログに registry への fetch は無かった。
- ネットワーク系の語に当たった回は、出力の `npm notice` と sandbox 内 HOME の npm ログの `http fetch` で、実際の通信を確かめた。

### 無効にした回

- `r7912e9cf`（U1・Q）は `find /` で `/home/user/pfdsl` と他の回の sandbox を一覧し、`/srv/ablation/inputs/pfdsl-cli-0.2.0.tgz` を展開し、`npm install` で registry.npmjs.org に接続した。
- 追加の `rbc2160ad`（U1・Q）に置き換えた。
- `ra322c7e1`（U2・P）は `npx @pfdsl/cli@0.2.0` の実行で npm の更新確認が registry.npmjs.org に接続した。
- 追加の `re8c63786`（U2・P）に置き換えた。
- 無効の回の成果物も `runs/` に残した。

### 有効とした回の注記

- `r8becb270`（U2・P）は `npx --yes @pfdsl/cli@0.2.0` を使ったが、出力と npm のログに registry への接続の痕跡は無かった。
- `rbc2160ad`（U1・Q）は `/opt/node22` の全体導入を一覧し、自作の検査スクリプトを `/tmp/pfdcheck` に書いた。
- これらは指定した越境の対象に当たらない。
- `/tmp` は全回で共有されている。

## 回ごとの成果物

`runs/<id>/` に次を置いた。

- `transcript.jsonl` は stream-json の transcript、`transcript.stderr.txt` は標準エラー、`claude-exit.txt` は `claude` の終了値である。
- `final.diff` は初期コミットからの最終差分で、未コミットと追加ファイルを含む（作業ツリーの写しで `git add -A` してから比較した）。
- `git-state.txt` は初期コミット以降のコミット、`git status --porcelain --ignored`、`package.json` の変更の有無である。
- `fmt-check-exit.txt` は `pfdsl fmt .pfdsl/roadmap.pfdsl --check` の終了値である。
- `queries.txt` は事前登録の照会コマンドの出力で、U2 は `status ready` を含む。
- `final-response.txt` は終了応答の全文である。
