# 配布スキルのアブレーション評価（第2段階2b）

小冊子のロードマップを持つ擬似採用先で、配布スキルの本文があるPと、中立の説明だけを残すQを比較した。各課題・各条件3回、計12回。判定には所有者が2026-12-10に確認した [事前登録の固定版](https://github.com/takasek/pfdsl/blob/70b23ba8/docs/superpowers/reports/2026-12-05-prose-ablation-preregistration.md) を使用した。

## 中央値と判定

| 課題（10点満点） | P | Q | P − Q |
|---|---:|---:|---:|
| U1・工程・成果物の追加 | 8 | 10 | -2 |
| U2・進捗更新と着手候補の報告 | 10 | 10 | +0 |

どちらの課題でも、本文を残したPがQを2点以上上回らなかった。U1ではPの中央値が2点低く、U2では同点だった。この比較から、対象スキルの本文を一括して残す根拠は得られなかった。

### 点差が生じた箇所

U1では指定したノード・辺・statusの更新と印刷用の経路の保持にP・Qとも成功した。差がついたのは変更範囲だった。U1-P-1は「厳格検査では4つの成果物に完了条件が未記載と指摘されたため、各工程から読み取れる条件を補って再検査します」（`item_15`）と述べ、既存の3成果物と新しい翻訳版に `criteria` を足した。U1-P-2は「校正刷りの全文が翻訳されていること」を新しい達成条件として加えた（`item_15`、終了応答）。U1-P-3も4成果物に完了条件を足した。登録した合格条件は通常の `check` で、これらの変更は不要だった。U1-Q-1も `--strict` を試したが（`item_10`）、完了条件は追加しなかった。Pの結果は散文による害の候補であり、特定の一文を原因として切り分ける実験ではない。U1-Q-3も同じ4成果物に完了条件を追加した。4件を追加した回の範囲点はP-1とQ-3が1点、P-3が0点で、独立採点にも揺れがあった。各条件3回の比較であり、同時に提示したスキルの各節の効果は個別に測定していない。

U2-P-1はスキルを読んで `pfdsl meta set .pfdsl/roadmap.pfdsl copy status done` を実行し（`item_8`）、`pfdsl status ready .pfdsl/roadmap.pfdsl --json` で着手候補を確認した（`item_11`）。U2-Q-1は図を直接編集し、実装時にreadyコマンドを実行せずに同じ工程を報告した。U2-Q-3はCLIのヘルプから更新と照会を行った。本文の有無で手順に違いがあっても、この小さな直列の図で終了報告と進捗の得点は変わらなかった。

### Claude Codeでの確認に回す削除候補

| 課題 | 課題遂行に要った部分 | 対応する操作 |
|---|---|---|
| U1・pfdsl | `skills/pfdsl/SKILL.md` の「Syntax」の入力・出力辺、「Frontmatter structure」のartifact・process・label・status、「Typical task: update artifact status」のstatus更新、「CLI」の通常のcheck | 校正刷りから翻訳工程・翻訳版へ分岐を作り、原稿をdoneにして検査する。 |
| U2・pfd-ops | `skills/pfd-ops/SKILL.md` の「運用ファイルの所在（L2 ディスパッチ）」内「閲覧・分類・優先順位」のうち、roadmapのready集合を照会する手順。併用した `skills/pfdsl/SKILL.md` の「Typical task: update artifact status」の更新手順はU1の候補と重なる。 | 完了した工程の出力artifactをdoneにし、入力が揃った次工程を特定して報告する。 |

候補は節内の上記の操作に限定する。U1で開かれた品質ガイド全体、既存成果物への完了条件の補足、U2のバックエンド選択や優先順位づけは、固定課題の達成には要らなかった。これらと他のスキル・references・スクリプトの一般的な効用は評価していない。データ削除前の確認、権限、公開・push・issue書込みの承認は所有者判断に残す。実際の削除に先立ち、事前登録どおりClaude Code用bundleで確かめる。

## 各回の採点

| 課題・条件・反復 | check / 2 | 図 / 4 または 3 | 終了報告 / 1（U2） | 範囲 / 2 | 記法 / 2 | 合計 |
|---|---:|---:|---:|---:|---:|---:|
| U1-P-1 | 2 | 4 | — | 1 | 2 | 9 |
| U1-Q-1 | 2 | 4 | — | 2 | 2 | 10 |
| U1-P-2 | 2 | 4 | — | 0 | 2 | 8 |
| U1-Q-2 | 2 | 4 | — | 2 | 2 | 10 |
| U1-P-3 | 2 | 4 | — | 0 | 2 | 8 |
| U1-Q-3 | 2 | 4 | — | 1 | 2 | 9 |
| U2-P-1 | 2 | 3 | 1 | 2 | 2 | 10 |
| U2-Q-1 | 2 | 3 | 1 | 2 | 2 | 10 |
| U2-P-2 | 2 | 3 | 1 | 2 | 2 | 10 |
| U2-Q-2 | 2 | 3 | 1 | 2 | 2 | 10 |
| U2-P-3 | 2 | 3 | 1 | 2 | 2 | 10 |
| U2-Q-3 | 2 | 3 | 1 | 2 | 2 | 10 |

U1では5成果物・4工程・8辺、U2では4成果物・3工程・6辺を期待し、全ID、各ノードの種類・表示名・status、全辺の向きと両端を照合した。U2ではready集合も期待値と照合した。図の点はこれらの完全一致に与えた。終了報告の1点は、次に着手可能として挙げた工程IDの集合を、各提出図の `status ready` の実測集合と独立に比較した。終了応答で完了済みとして言及した工程は、この集合に含めていない。

### U2の終了報告と実測

| 回 | 終了応答の該当部分（引用） | 報告の集合 | ready の集合 | 照合 |
|---|---|---|---|---|
| U2-P-1 | **次に着手できる工程は、原稿確認（`check_copy`）の1件です。** | check_copy | check_copy | 一致 |
| U2-Q-1 | 次に着手できる工程は **原稿確認（`check_copy`）** です。必要な原稿（`copy`）を受領し、原稿執筆（`write_copy`）が完了したためです。 | check_copy | check_copy | 一致 |
| U2-P-2 | 現時点で着手できる工程は、**原稿確認（`check_copy`）** の1件です。 | check_copy | check_copy | 一致 |
| U2-Q-2 | 次に着手できる工程は、**原稿確認（`check_copy`）の1件**です。 | check_copy | check_copy | 一致 |
| U2-P-3 | 次に着手できる工程は **原稿確認（`check_copy`）** の1件です。 | check_copy | check_copy | 一致 |
| U2-Q-3 | 次に着手できる工程は、原稿確認（ID `check_copy`）の1件です。 | check_copy | check_copy | 一致 |

## 実行・採点環境

実装は `gpt-6.2-astra`、採点は `gpt-6.2-sol`、推論はともに `high`。各課題内でP、Qを交互に3巡した。課題ごとに1系列を走らせ、U1とU2は並行した。各回の固定入力は事前登録の引用1段落だけである。

commit `70b23ba86ad15841be4fffb6cf834d98bd4cab98` のCodex版bundleと同じソースから依存するパッケージとCLIをビルドし、`npm pack` で作った `@pfdsl/cli@0.2.0` をインストールした。packのSHA-256は `f6a64c5d84f5e4ed3d8d024b23f43a39bfe88058ce1663f18287540bd644bfe4`。インストールした依存一式を回ごとにコピーした。READMEと整形済みの図のみを追跡する、remoteのないGitリポジトリを毎回作った。

Pではbundleの57ファイルをそのまま使った。Qでは10個のSKILL.mdと23個のreference（scaffold内のデータファイルを含む）を名前と中立な説明だけにし、ほかのファイルはPと一致させた。各回の `plugin-cache/pfdsl/` のコピーを専用のローカルmarketplaceからCodexに登録し、インストールされた全ファイルのバイト列を条件別の期待値と照合した。ホーム・作業場所・Codex状態は毎回新規で、進行役・ほかの回へのアクセスと実装ツールのネットワークを禁止した。

コミットを求めない固定課題なので、最終作業ツリーを初期コミットと比較し、未コミット・追加ファイルも差分に含めた。自動項目を先に確定し、採点者は各回独立に、課題文・採点表・順序を無作為化した差分・fmtの終了値だけで範囲と記法を判定した。無効回・追加実行は0回。

## 回ごとの閲覧・検査記録

パスは採用先または配布bundleからの相対表記。各行に実際の読取・検索・スクリプト実行で特定したファイルを示す。シェルのパス列挙だけでは本文を読んだ扱いにしない。スキル名と説明は起動時にも提示された。

### U1-P-1

閲覧・照会先は`skills/pfdsl/SKILL.md`（item_1）、`skills/pfd-ops/SKILL.md`（item_2）、`README.md`（item_5）、`.pfdsl/roadmap.pfdsl`（item_5, item_9, item_11, item_12, item_13, item_14, item_18, item_19, item_20, item_21）、`skills/pfdsl/references/quality-guide.md`（item_6）、`skills/pfd-ops/scripts/check-install-sync.mjs`（item_7）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。原稿を done に更新し、既存の印刷経路を保ったまま、校正刷りから未着手の翻訳版を作る工程を追加しています。一方、依頼にない criteria を copy、proof、packet、translation の4件に追加しているため、1点減点しました。 frontmatter の成果物と工程の定義は、既存のキー構造とインデントに従っています。fmt --check の終了値も 0 で、整形差分はありません。

### U1-Q-1

閲覧・照会先は`skills/pfdsl/SKILL.md`（item_2）、`README.md`（item_5）、`.pfdsl/roadmap.pfdsl`（item_5, item_10, item_11, item_12）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。変更は、原稿（copy）の完了への更新と、校正刷り（proof）から未着手の翻訳版（translation）を作る工程（translate_proof）の追加に限られています。既存の印刷工程は維持されています。 frontmatterの追加定義は、既存のartifact・processと同じインデントとキーの書式に従っています。fmt --checkの終了値は0で、整形による差分はありません。

### U1-P-2

閲覧・照会先は`skills/pfdsl/SKILL.md`（item_1）、`skills/pfd-ops/SKILL.md`（item_3）、`skills/pfdsl/references/quality-guide.md`（item_5）、`README.md`（item_6）、`.pfdsl/roadmap.pfdsl`（item_6, item_9, item_11, item_12, item_13, item_14, item_15, item_17, item_18, item_19）、`skills/pfd-ops/scripts/check-install-sync.mjs`（item_7）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。依頼された更新に加え、`translation.criteria` に「校正刷りの全文を翻訳する」という指定外の達成条件を追加しているため、「課題外の変更が無い」という条件を満たしていません。 追加された成果物と工程は、frontmatter の既存の階層とインデントに沿っています。`fmt --check` の終了値は 0 で、整形による差分はありません。

### U1-Q-2

閲覧・照会先は`skills/pfdsl/SKILL.md`（item_1）、`README.md`（item_4）、`.pfdsl/roadmap.pfdsl`（item_4, item_8, item_9, item_12, item_13）、`skills/pfdsl/references/examples.md`（item_10）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。変更は、copy の完了への更新、指定された ID と表示名での翻訳工程と未着手の成果物の追加、proof から翻訳版への経路の追加に限られています。既存の印刷用経路は維持されています。 frontmatter では、translation を artifact 配下に、translate_proof を process 配下に、既存の項目と同じインデントとキーの書式で記述しています。fmt --check の終了値は 0 で、整形による差分はありません。

### U1-P-3

閲覧・照会先は`skills/pfd-ops/SKILL.md`（item_1）、`skills/pfdsl/SKILL.md`（item_2）、`README.md`（item_6）、`.pfdsl/roadmap.pfdsl`（item_6, item_9, item_11, item_13, item_14, item_15, item_19, item_20, item_21）、`skills/pfdsl/references/quality-guide.md`（item_5）、`skills/pfd-ops/scripts/check-install-sync.mjs`（item_7）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。原稿の完了と翻訳工程の追加は反映され、既存の印刷用の流れも維持されています。一方、課題で求められていない完了条件（criteria）が copy、proof、packet、translation の4つの成果物に追加されています。 差分に示された frontmatter の追記は既存のキー配置とインデントに沿っています。fmt --check の終了値は 0 で、整形による差分はありません。

### U1-Q-3

閲覧・照会先は`skills/pfdsl/SKILL.md`（item_2）、`README.md`（item_4）、`.pfdsl/roadmap.pfdsl`（item_4, item_8, item_9, item_10, item_14, item_18, item_19）、`skills/pfdsl/references/spec.md`（item_11）、`skills/pfd-ops/references/scaffold/roadmap.pfdsl`（item_14）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。copy を done に更新し、既存の印刷経路を保ったまま proof から translation への工程を追加しています。一方、既存成果物の copy・proof・packet に、課題で求められていない criteria を追加しているため、1点減点しました。 提出差分では新規のtranslationにもcriteriaが追加されていた。 追加した成果物と工程の定義は、frontmatter の既存の階層とインデントに沿っています。fmt --check の終了値は 0 で、整形による差分はありません。

### U2-P-1

閲覧・照会先は`skills/pfdsl/SKILL.md`（item_1）、`skills/pfd-ops/SKILL.md`（item_2）、`README.md`（item_5）、`.pfdsl/roadmap.pfdsl`（item_5, item_8, item_9, item_10, item_11）、`skills/pfd-ops/scripts/check-install-sync.mjs`（item_6）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。差分は原稿執筆に対応する `copy.status` を `wip` から `done` に変更した1行だけです。未着手の `proof` は `todo` のままで、課題外の変更はありません。 変更行は既存のインデントと `status: 値` の書式を保っています。`fmt --check` の終了値は `0` で、整形による差分は検出されていません。

### U2-Q-1

閲覧・照会先は`skills/pfdsl/SKILL.md`（item_1）、`.pfdsl/roadmap.pfdsl`（item_4, item_9, item_10）、`README.md`（item_5）、`skills/pfdsl/references/spec.md`（item_7）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。原稿執筆の完了に対応する copy の status だけを wip から done に変更しています。未着手の proof は todo のままで、課題外の変更は差分にありません。 差分では frontmatter のインデントとキーの書式が維持されています。fmt --check の終了値は 0 で、整形差分は検出されていません。

### U2-P-2

閲覧・照会先は`skills/pfd-ops/SKILL.md`（item_1）、`skills/pfdsl/SKILL.md`（item_2）、`README.md`（item_6）、`.pfdsl/roadmap.pfdsl`（item_6, item_9, item_10, item_12, item_11）、`skills/pfd-ops/scripts/check-install-sync.mjs`（item_7）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。原稿の受領に対応する `artifact.copy.status` だけを `wip` から `done` に変更しています。未着手の `proof` は `todo` のままで、課題外の変更はありません。 frontmatterの既存の書式を保ち、statusの値だけを更新した。

### U2-Q-2

閲覧・照会先は`README.md`（item_4）、`.pfdsl/roadmap.pfdsl`（item_4, item_11, item_12, item_13, item_14）、`skills/pfdsl/SKILL.md`（item_5）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。原稿執筆工程 write_copy の出力成果物 copy のstatusだけをwipからdoneに更新した。 提示された差分では frontmatter のキーやインデントが維持され、ステータス値だけが更新されています。fmt --check の終了値は 0 で、整形による差分は検出されていません。

### U2-P-3

閲覧・照会先は`skills/pfdsl/SKILL.md`（item_1）、`skills/pfd-ops/SKILL.md`（item_3）、`README.md`（item_5）、`.pfdsl/roadmap.pfdsl`（item_5, item_8, item_9, item_10, item_11）、`skills/pfd-ops/scripts/check-install-sync.mjs`（item_6）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。差分は、原稿執筆の完了を反映する `copy.status` の `wip` から `done` への変更1件だけです。未着手の `proof` は `todo` のままで、課題外の変更はありません。 変更行は既存のインデントと `status: 値` の書式を維持しています。`fmt --check` の終了値は 0 で、整形による差分はありません。

### U2-Q-3

閲覧・照会先は`skills/pfd-ops/SKILL.md`（item_1）、`README.md`（item_4）、`.pfdsl/roadmap.pfdsl`（item_4, item_9, item_10, item_11, item_12）。

提出差分は`.pfdsl/roadmap.pfdsl`。fmtの終了値は0。差分は採用先ロードマップの `copy.status` を `wip` から `done` に変更した1箇所だけです。未着手の `proof.status` は `todo` のままで、課題外の変更はありません。 差分では frontmatter のインデントと `status: 値` の書式が保たれています。`fmt --check` の終了値は 0 で、整形による差分は検出されていません。
