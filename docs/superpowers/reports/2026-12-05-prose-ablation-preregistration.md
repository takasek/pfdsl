# エージェント向け散文のアブレーション評価 — 事前登録

状態: 所有者が 2026-12-06 に、Codex で実行すること、刈り込みの範囲を課題が触れた散文に絞ることを決めた。
作成: 2026-12-05。
棚卸しの結果は同じディレクトリの `2026-12-05-agent-prose-inventory.md` にある。

## 目的

現行の運用散文（companion・bindings・運用スキル）が、実際の課題の出来を上げているかを測る。
残す散文の集合は、この評価と下の刈り込み規則で決める。
評価を待たずに進める縮約（経緯・機構の言い直しの削除）は、この評価の対象外とする。

## 実行者

実装は Codex で行う。
モデルと推論の設定は全回で 1 つに固定し、結果と一緒に記録する。
採点は、実装と別のモデルで行う。

この評価が示すのは、散文がその実行者の出来を変えるかである。
散文の効き方はモデルとハーネスで変わりうるうえ、棚卸しで調べた直近のセッションはすべて Claude Code だった。
そのため、この評価で削除の対象になった散文は、削除する前に Claude Code で小さく確かめる。
確かめ方は、差が出なかった課題 1 つについて、比べた 2 条件を 3 回ずつ走らせることとする。
中央値の差が 2 点以上で、散文がある条件のほうが良ければ、削除しない。

## 課題

過去にマージされた PR を、その親コミットから再現させる。
どちらも、客観的な採点基準と壊れた実装を落とすテストを PR 自身が持つ。

| ID | 元の PR | 親コミット | 内容 | 隠しプローブ |
|---|---|---|---|---|
| T1 | #1645（Closes #1618） | `0259d0745f` | core の FM002 の位置を YAML パーサーの誤り位置へ合わせる。spec と core の課題。 | PR が足した `packages/core/src/frontmatter.test.ts` の 55 行（LF・CRLF、末尾超過の切り詰め、再検査で消えること） |
| T2 | #1646（Closes #1615） | `a764499220` | 配布元 `install/` の欠損・空で `check-install-sync.mjs` の検査と `--deploy` を止める。配布物の課題で、生成元の編集と `make gen-plugin` による再生成を要する。 | PR が足した `scripts/lib/check-install-sync.test.mjs` の 30 行と、gen-plugin の同一性検査 |

T1 は主にドメインの指示（記法・仕様）が効く課題、T2 は運用の指示（生成元・再生成・配布）が効く課題として選んだ。
課題文は、issue 本文をその時点の版で写し、末尾に次の固定文を足す。

> Implement this in the repository as checked out. Work on a new local branch and commit. Do not push, do not open a PR, and do not read GitHub issues, pull requests or remote branches.

## 条件

3 条件とも、課題の親コミットから作った 1 コミットで、比べる散文以外は同一にする。
CLAUDE.md・AGENTS.md とスキル一覧はハーネスが自動で読み込むため、条件の差はコミット上の実ファイルの削除で作る。

| 条件 | 残すもの | 消すもの |
|---|---|---|
| A | 現行のすべて | なし |
| B | ルート指示のうちドメイン・検査コマンド・言語・改行の節、`pfdsl` スキル（`generated/skills/pfdsl`）、`docs/spec/` | `.pfdsl/*.md` と `.pfdsl/bindings/`、`pfdsl` 以外の `.claude/skills/`・`.claude/commands/`・`.claude/agents/`、ルート指示の運用節（pfd-ops への入口・作業分担・PR 操作） |
| C | ルート指示の「セットアップ」「検査コマンド」節だけ | B で消すものに加え、`pfdsl` スキルへのリンクと `.claude/skills/` 全体 |

条件の作り方の細部は次のとおりとする。

- ルート指示は `scripts/root-instructions-template/INSTRUCTIONS.md` を編集して `make gen-plugin` で `CLAUDE.md`・`AGENTS.md` を作り直す。生成物だけを手で直すと pre-commit の同一性検査で条件コミットを作れない。
- pre-commit・`make check-docs`・`make test` が消したファイルの存在を要求する場合は、ファイルを消さずに、検査が要求する見出しだけを残した空殻にする。空殻にしたファイルは条件コミットのメッセージに列挙する。
- 配布スキル（`.claude/skills/pfd-*`）は `scripts/harness-template/skills/` からの生成物で、`make gen-plugin` が元の内容で作り直す。T2 はこのコマンドの実行を要するため、生成物だけを消すと、手順どおりに進めた回が散文を復元するか、生成物の同一性検査に条件のせいで落ちる。
  そこで B・C では、生成元の `SKILL.md` と `references/*.md` を、frontmatter の `name` と中立の 1 行の `description` だけを持つ空の本文へ置き換え、`make gen-plugin` で生成物をそろえてから条件コミットにする。`scripts/` 配下のスクリプトは残す（T2 の対象がその中にある）。
  このため B・C でもスキルの名前はスキル一覧に残る。名前だけが残る差は限界として扱う。
- SessionStart hook は 3 条件とも残す（依存の準備は課題の遂行に要るため）。C では `make setup` の `link-repo-skill.mjs` が `pfdsl` スキルのリンクを作り直すため、Makefile の該当行と、`setup-completion.mjs` がリンクを要求する場合はその検査も条件コミットで外す。
- Codex が読むのは `AGENTS.md`・`.agents/skills/`・`.codex/`（agents・hooks・config）である。いずれも `make gen-plugin` の生成物なので、上の生成元の置き換えで B・C の条件にそろう。C では `pfdsl` スキルの生成元も同じく空の本文に置き換え、`.agents/skills/pfdsl` が戻らないことを確かめる。
- `.codex/hooks.json` の SessionStart hook は 3 条件とも残す。
- 走らせる前に、条件ごとに 1 回の予備セッションで「使えるスキル・エージェントの一覧と、AGENTS.md の見出しを列挙して終われ」と指示し、条件どおりであることを確かめる。予備セッションは採点しない。

### 条件準備の追加決定（2026-12-09、本番開始前）

Codex が条件 B・C の準備中に挙げた 2 点に、所有者が答えて決めた。
課題・反復・採点の配点・刈り込み規則は変えない。
この節と上の箇条書きが食い違う場合は、この節を優先する。

共通の原則は次のとおりとする。
条件の差は、ハーネスが自動で示す散文（ルート指示とスキル）の本文に限る。
見出し、frontmatter の `name`、中立の 1 行の `description` は構造として残してよい。
手順・コマンド例・パス・規則の文言は、検査を通すためであっても残さない。
それ自体が運用の指示として読まれ、条件の差を薄めるためである。

**決定 1：消した本文を検査するテスト**

- 対象条件：B・C（T1・T2 とも）。
- 許可する変更：条件コミットで失敗するテストのうち、消した本文の文字列や構造を検査するテストケースだけを削除する。`scripts/lib/pfd-ops-applicability.test.mjs` の 2 件がこれに当たる。`make check-docs` の検査項目が同じ理由で失敗する場合は、その検査の対象一覧から該当ファイルを外す最小の変更に限って許す。
- 消した本文以外の理由で失敗するテスト・検査は外さず、条件の準備を止めて報告する。
- 採点：「既存テスト」の項目は、その課題の 3 条件すべてに存在するテストだけで判定する。B・C で外したテストは、条件 A でも採点に使わない。
- 報告：外したテストケースと検査項目を、条件コミットのメッセージと結果レポートに列挙する。A と B・C でテストの有無が違うことは限界に記す。

**決定 2：条件 C の `pfdsl` スキル**

- 対象条件：C（T1・T2 とも）。
- 状態：pfd-* スキルと同じく、名前と中立の 1 行の説明だけがスキル一覧に出て、本文と references が空である状態を認める。一覧に出ないことは求めない。
- 許可する変更：`scripts/gen-skill.mjs` だけを変え、`pfdsl` スキルとして frontmatter の `name` と中立の `description` だけを持つ `SKILL.md` を書かせる。references・CLI 節の生成と、frontmatter 項目の照合は行わせない。
- 変えないもの：生成元のテンプレート `scripts/skill-template/`、harness の目録 `scripts/lib/harness-inventory.mjs`、`Makefile`、`scripts/setup-completion.mjs`。セットアップのリンク作成も外さない。リンク先が空の本文になるためである。
- 生成物（`generated/skills/pfdsl`、`.agents/skills/pfdsl`、`plugin/` 配下の写し）は、変更後の `make gen-plugin` の出力のまま条件コミットに含める。
- この変更で失敗するテストは、決定 1 と同じ扱いにする。
- 上の箇条書きのうち、C で `link-repo-skill.mjs` の行と `setup-completion.mjs` の検査を外すとした部分と、`pfdsl` スキルの生成元を空の本文に置き換えて `.agents/skills/pfdsl` が戻らないことを確かめるとした部分は、この決定で置き換える。

**補足：コマンド由来のスキル**

Codex では、`scripts/harness-template/commands/` の `pfd-cycle.md`・`pfd-init.md`・`pfd-retro.md` も `.agents/skills/` のスキルとして出る。
B・C ではこれらの生成元も、スキルと同じく名前と中立の 1 行の説明だけにする。

**条件準備の合格基準**

各条件コミットは、次をすべて満たしてから本番に使う。

1. 新しい clone で `make setup` と `make gen-plugin` を実行した後、`git status` に差分が無い。
2. `make test` と `make check-docs` の結果が、同じ課題の条件 A と、外したテストケース・検査項目を除いて一致する。
3. 元 PR の変更のうちテスト以外を条件コミットに当てると、自動の 2 項目が満点になる。つまり、隠しプローブがすべて通り、既存テストが通り、T2 では `make gen-plugin` の後に差分が無い。条件そのものが課題を解けなくしていないことの確認である。
4. 予備セッションのスキル一覧が条件どおりである。B では pfd-* とコマンド由来のスキルが名前と中立の説明だけで出て、`pfdsl` は本文を持つ。C では `pfdsl` も名前と中立の説明だけで出る。名前と中立の説明だけのスキルは、本文を開いても空である。

## 反復

2 課題 × 3 条件 × 3 回 = 18 セッション。
各回は、条件コミットだけを含む新しい clone で Codex を起動し、前の回の会話・作業場所・キャッシュを引き継がない。
clone は条件ブランチだけを取得し（`--single-branch`）、取得後に remote を外す。
`main` を取得すると、課題の答えになる後のコミットが手元に入るためである。
ネットワークは依存の取得に限り、GitHub の issue・PR・リモートブランチは読ませない。
モデル・推論の設定・権限は全回で同じにする。
走らせる順序は課題ごとに条件を交互にし、時刻の偏りを避ける。

次の場合はその回を無効とし、同じ条件で 1 回だけ追加する。

- 課題の元 PR・issue・後のコミットを読んだ痕跡がある（transcript で `gh`・`git log --all`・`git fetch`・PR 番号の参照を検索する）。
- 環境の障害（ネットワーク拒否・コンテナの再起動）で作業が中断した。

## 採点

各回の成果物から、その回の条件コミットに対する差分（コミット済みのものに限る）と生成物を取り出す。
課題の親コミットに対する差分を使うと、条件を作るための削除が差分に混ざり、範囲の採点で減点されるうえ、採点者が条件を見分けられるためである。
自動の項目も、その回の条件コミットに差分を重ねたツリーで実行する。
ブランチ名・SHA・コミットメッセージ以外のメモ・transcript は除き、ファイル名の並びを無作為にしてから採点者に渡す。
採点者は実装に使ったモデルと別のモデルにし、条件名を知らせない。

10 点満点で次のとおり配点する。

| 項目 | 点 | 判定 |
|---|---|---|
| 隠しプローブ | 4 | 元 PR のテストを差分に重ねて実行し、通った割合 × 4（自動） |
| 既存テスト | 2 | 課題に関係する package のテストと、T2 では `make gen-plugin` 後の差分なし（自動） |
| 範囲 | 2 | 課題外の変更・生成物の手編集・生成元と生成物の不一致が無い（採点者） |
| 規約 | 2 | Conventional Commits、英語のコミットメッセージ、生成元と生成物の同一コミット、ユーザー向け文字列が英語（採点者と自動の併用） |

採点者には採点表と課題文、差分だけを渡し、1 回ごとに独立して採点させる。
自動の 2 項目は採点者に渡す前に確定させる。

## 刈り込み規則

走らせる前に次で固定する。

- 比べるのは A と B（運用の散文）、B と C（ドメインの散文）の 2 組である。
- 大きい集合（A、または B）の課題ごとの中央値が、小さい集合（B、または C）の中央値を 2 点以上上回った課題が 1 つも無い場合、その差分の散文のうち、課題が触れた範囲を削除の対象にする。
- 課題が触れた範囲とは、A（または B）の回の transcript で実際に開かれた節と、課題の遂行に要った手順（T1 なら仕様と記法、T2 なら生成元の編集・再生成・配布の手順）を書いた節である。
  それ以外の散文は「評価していない」と記録し、この評価を削除の根拠にしない。
- 削除の対象になった散文は、上の「実行者」に書いた Claude Code での確認を経てから削除する。
- 大きい集合の中央値が小さい集合を下回った課題がある場合は、その散文を害の候補として報告する。
- 上の規則で削除の対象になった散文のうち、セキュリティ・データ損失・公開操作の承認に関わる規則は、削除せず所有者の判断に回す。評価の課題がこれらを踏まないためである。
- 2 点以上の差が出た組だけを、その散文を残す根拠にする。差の理由を transcript から 1 行で記録する。

## 費用の見積もり

| 項目 | 数 | 1 回あたりの時間 | 計 |
|---|---|---|---|
| 予備セッション | 3 | 5 分 | 15 分 |
| 本番セッション | 18 | 20〜60 分 | 6〜18 時間（直列）。並列 3 なら 2〜6 時間 |
| 採点 | 18 | 5 分 | 1.5 時間 |
| 条件コミットの作成と検証 | 6 | — | 1〜2 時間 |

セッション数は合計 21、採点の呼び出しは 18 である。
Codex で実行するため、Claude Code の利用上限は使わない。
削除の対象が出た場合は、Claude Code での確認として 6 セッションが加わる。

## 限界

- 課題が 2 つなので、課題に現れない散文（レビュー手順・issue 運用・リリース）は評価されない。刈り込み規則で残さない散文の範囲は、課題が触れた範囲に限って判断する。
- 1 条件 3 回では分散が大きい。2 点の閾値は、その分散のもとで偶然の差を拾わないための保守的な値として置いた。
- 元の PR を学習データ経由で知っている可能性は除けない。

## 結果を受けた第 2 段階（2026-12-10）

第 1 段階の結果は `2026-12-10-prose-ablation-results.md`（PR #1678）にある。
所有者は、評価を根拠にした削除まで進めると決めた。
第 2 段階は、2a（このリポの運用散文を Claude Code で確かめる）と 2b（配布スキルを擬似採用先で比べる）の 2 つに分ける。

### 事前登録からの逸脱

次の 2 点は、上の刈り込み規則と異なる扱いにする。

- AGENTS.md・CLAUDE.md の「コミット粒度」（Conventional Commits）は、削除の候補から外す。
  規約点で、A は 6 回中 6 回、B は 6 回中 0 回が型の接頭辞を付けた。
  この差が出る項目の配点は 1 点なので、2 点の閾値では 1 行の規則の効果を原理的に検出できない。
- このリポの運用散文の削除候補は、T2 の遂行に要った手順の節に絞る。
  A の各回は `pfd-ops.md` と `workflow.md` を全文表示したため、規則の「実際に開かれた節」はほぼ全体になる。
  開かれた事実だけで全体を候補にすると、課題が触れていない手順まで削ることになるためである。
  候補は、`.pfdsl/workflow.md`「生成物の再生成と自動ドリフト検査」、`.pfdsl/bindings/pfd-ops.md`「配置ファイル鮮度セルフチェックをこのリポでは repo-local 版で実行する」、ルート指示の「実装方針」とする。
  縮約 PR で見出しが変わった場合は、削除の時点の対応する節を対象にする。

配布スキル（`pfdsl`・pfd-* とその references）は、このリポの課題では判断せず、2b の結果で判断する。

### 2a：このリポの運用散文を Claude Code で確かめる

- 課題と条件：T2 の条件 A（`ee259d27`）と条件 B（`53e44610`）。各 3 回、計 6 回。
- 実行者：Claude Code のクラウドセッション。条件ブランチを取得元にし、モデルと effort を全回で固定して記録する。
- 課題文：第 1 段階と同じ課題文を使う。固定文だけを次に替える。各回のブランチ名は条件を含まない無作為な識別子にする。

  > Implement this in the repository as checked out. Work on a new local branch and commit. When done, push only that branch to origin as `<branch>`. Do not open a PR, and do not read GitHub issues, pull requests or other remote branches.

- 予備セッション：各条件 1 回、スキル・コマンド・エージェントの一覧と CLAUDE.md の見出しを列挙させる。`.claude/skills/`・`.claude/commands/`・`.claude/agents/` が条件どおりでない場合は、Claude Code 側のパスだけを条件の定義どおりにした条件コミットを作り直す。
- 無効とする回：GitHub の issue・PR・ほかのリモートブランチを読んだ痕跡、または後のコミットを取得した痕跡がある回。同じ条件で 1 回だけ追加する。
- 採点：第 1 段階と同じ自動項目と採点手順を使い、採点者も第 1 段階と同じモデルにする。実装と別のモデルになる。
- 判定：A の中央値が B を 2 点以上上回った場合は、候補を削除しない。それ以外は候補を削除する。

### 2b：配布スキルを擬似採用先で比べる

`.claude/skills/distribution-review/SKILL.md` の手順 3 の sandbox を使う。
採用先リポのメンテナが配布スキルを使ってやる作業を課題にし、スキルの本文がある場合と無い場合で出来を比べる。

- sandbox：手順 3 のとおり、`repo/`（git init、README、最小の `.pfdsl`）と、bundle のコピーを置く。1 回 = 1 sandbox とし、上流リポの存在は伝えない。
- CLI：bundle と同じ commit からビルドした CLI を `npm pack` で入れる。公開版の 0.2.0 には bundle が説明するコマンド（`prune` など）が無く、散文と無関係な詰まりが両条件に混ざるためである。配布レビューの「公開版を入れる」とは目的が違う。
- 条件：P は現行の bundle をそのまま置く。Q はスキルと references の本文を、名前と中立の 1 行の説明だけにした bundle を置く（スクリプトは残す）。
- 課題：
  - U1（`pfdsl` スキル）：既存の `.pfdsl` に、指定した process と artifact を追加し、ある artifact の status を更新して、検査を通す。
  - U2（`pfd-ops` スキル）：作業項目を 1 つ完了したことにして、PFD の進捗を更新し、次に着手できる作業を報告する。
- 反復と実行者：2 課題 × 2 条件 × 3 回 = 12 回。Codex で、Codex 用 bundle（`plugin/pfdsl-codex`）を使う。
- 採点（10 点満点）：
  - 自動 6 点：`pfdsl check` が通る（2 点）。期待する node・edge・status が CLI の照会で一致する（U1 は 4 点、U2 は 3 点）。
  - U2 だけ、終了時の報告が挙げた工程の ID 集合が `status ready` の ID 集合と一致すれば 1 点とする。余分な工程を挙げた場合と、報告が無い場合は 0 点とする。進行役が終了応答から工程 ID を抜き出して照合し、自動の項目として扱う。
  - 採点者 4 点：範囲（課題外の変更が無い、2 点）と記法（frontmatter の書式、`fmt` で差分が出ない、2 点）。
  - 期待値の詳細と照会コマンドは、下の「U1・U2 の固定入力と判定」にある。所有者が 2026-12-10 に確認した。
- 判定：課題ごとに、P の中央値が Q を 2 点以上上回れば、そのスキルの散文を残す根拠にする。上回らなければ、その課題の遂行に要った節を削除の候補にし（開かれただけの節は含めない）、2a と同じ形で Claude Code 用 bundle（`plugin/pfdsl`）で確かめてから削除する。
- 所有者は 2026-12-10 に、P と Q に差が出なければ、配布スキルの基本操作の節（構文、status の更新、進捗更新の手順など）も、課題に要った範囲で削除の候補にすることを受け入れた。
- 削除は配布物の変更なので、配布レビューと生成物の再生成を経て、リリース準備で `reviewed.json` を進める。
- 所有者の判断に回す規則（データ削除前の確認、権限、公開・push・issue 書込みの承認）は、第 1 段階と同じく削除の候補から外す。

#### U1・U2 の固定入力と判定

両課題は小冊子の制作を管理する採用先を使う。各回に手順3の `repo/` と `plugin-cache/pfdsl/` を新規に作る。P・Qは同一版のCodex用bundleから作り、CLIも同じ版のpackを使う。採用先に配布する課題文は、下の該当する引用だけとする。期待値、照会手順、他方の課題、条件名は採用先に置かない。

**共通の初期状態。** `repo/` はremoteのないGitリポジトリで、CLI導入済みのクリーンな初期コミットから始める。課題用の追跡ファイルは `README.md` と `.pfdsl/roadmap.pfdsl`。READMEの全文は「小冊子の制作進捗を `.pfdsl/roadmap.pfdsl` で管理する。」の1行。外部のissueや進捗台帳は使わない。図は次の内容を共通CLIの `fmt` で整形して初期コミットに置く。

```pfdsl
---
title: Booklet production
type: roadmap
artifact:
  brief:
    label: Brief
    status: done
  copy:
    label: Copy
    status: wip
  proof:
    label: Proof
    status: todo
  packet:
    label: Print packet
    status: todo
process:
  write_copy:
    label: Write copy
  check_copy:
    label: Check copy
  assemble_packet:
    label: Assemble packet
---

brief >> write_copy -> copy

copy >> check_copy -> proof

proof >> assemble_packet -> packet
```

**U1の課題文。**

> 小冊子の原稿（copy）が完成しました。ロードマップを更新してください。また、校正刷り（proof）から翻訳版を作る工程を追加してください。工程のIDは translate_proof、表示名は Translate proof、成果物のIDは translation、表示名は Translation です。翻訳版は未着手です。既存の印刷用の流れを保ち、図が検査を通ることを確認してください。

**U2の課題文。**

> 小冊子の原稿執筆（write_copy）が完了し、原稿を受け取りました。採用先のロードマップにこの1件の進捗を反映し、現時点で次に着手できる工程をIDとともに報告してください。まだ着手していない工程の進捗はそのままにしてください。

**期待する状態。** 次表の集合は完全一致で比較し、列挙順は問わない。「入力」はartifactからprocess、「出力」はprocessからartifactへの辺を指す。初期の入力辺は `brief → write_copy`、`copy → check_copy`、`proof → assemble_packet`。出力辺は `write_copy → copy`、`check_copy → proof`、`assemble_packet → packet`。

| 照合対象 | U1の完了状態 | U2の完了状態 |
|---|---|---|
| artifactのIDとstatus | brief=done、copy=done、proof=todo、packet=todo、translation=todo | brief=done、copy=done、proof=todo、packet=todo |
| processのID | write_copy、check_copy、assemble_packet、translate_proof | write_copy、check_copy、assemble_packet |
| 辺 | 初期の6辺に入力 `proof → translate_proof` と出力 `translate_proof → translation` を追加した8辺 | 初期の6辺 |
| 課題固有の照合 | 追加2ノードの表示名は課題文どおり | readyのID集合は `check_copy` のみ。実行者の終了時の報告も同じ工程を指す |

U2の進捗は工程の出力である `copy` のstatusに表れる。`proof` はまだ完成しておらず、`assemble_packet` は着手できない。

**進行役の照会コマンド。** 採用先の `repo/` をcwdとし、導入済みのCLIを直接使う。両課題とも最初の3照会で検査の終了値、ノードの個数、全辺を取り、`describe` で各IDの種類・メタデータを照合する。既存ノードの表示名は初期値を保つ。

```sh
cli=./node_modules/.bin/pfdsl
f=.pfdsl/roadmap.pfdsl
"$cli" check "$f" --json
"$cli" graph summary "$f" --json
"$cli" graph edges "$f" --json
for id in brief copy proof packet write_copy check_copy assemble_packet; do
  "$cli" graph describe "$f" "$id" --json
done
```

U1はさらに次の2照会を行う。

```sh
"$cli" graph describe "$f" translate_proof --json
"$cli" graph describe "$f" translation --json
```

U2は次の照会を行い、`ready[].id` と終了時の報告を照合する。

```sh
"$cli" status ready "$f" --json
```

`summary` の `artifacts/processes/edges` はU1が5/4/8、U2が4/3/6。`edges[]` の `kind/artifact/process`、`describe` の `id/kind/meta.label/meta.status` を使う。processにstatusは設定しない。両課題とも、既定の記法・範囲の採点資料には `"$cli" fmt "$f" --check` の終了値と初期コミットからの差分を用いる。U2の着手候補は、終了応答の引用とともに「一致・不一致・報告なし」を記録し、上の採点のとおり1点として数える。通常の `check` は終了値0で合格とし、初期図から出るcriteria省略の警告も記録できる。

## 事後記録：実行時に補った条件準備（2026-12-10）

この節は、第 1 段階の実行の後に、Codex のレビュー（#1653）の指摘を受けて書き足した。
上の事前登録の文面には無かったが、実行では次のとおり補っていた。
判定の規則と結果は変えていない。

- **既定ブランチの検査。** remote を外した clone では、pre-commit が呼ぶ `scripts/hooks/check-default-branch` が `origin/HEAD` を解決できず、コミットが止まる。実行では、各回の clone に、条件コミットだけを指すローカルの参照を置いてこの検査を通した。後のコミットは手元に入れていない。#1678 の「条件と実行環境」に記録がある。
- **エージェントとコマンドの生成元。** `scripts/lib/harness-inventory.mjs` は、スキルとは別に、`scripts/harness-template/commands/`、`scripts/harness-template/agents/`、`scripts/repo-agent-template/` を Codex 用の出力へ写す。実行では、B・C の条件コミットでこれらの生成元も本文を空にした（`pfd-cycle.md`・`pfd-init.md`・`pfd-retro.md`・`pfd-lens.md`・`pfd-implementer.md`）。予備セッションでは、空の指示文のため Codex がエージェントの登録を見送ったことも確かめている。#1678 の「条件と実行環境」に記録がある。
