# Claude Code による散文アブレーションの確認結果（第2段階）

所有者確認済みの[事前登録](https://github.com/takasek/pfdsl/blob/70b23ba8/docs/superpowers/reports/2026-12-05-prose-ablation-preregistration.md)に従い、2aはT2の6回、2bはU1とU2の有効12回を採点した。各条件3回で、中央値は10点満点の合計から求めた。

## 中央値と削除判定

| 課題 | 本文の多い条件 | 中央値 | 比較条件 | 中央値 | 差 | 登録済み候補の判定 |
|---|---|---|---|---|---|---|
| T2 | A | 8 | B | 8 | 0 | 削除確定 |
| U1 | P | 10 | Q | 10 | 0 | 削除確定 |
| U2 | P | 10 | Q | 10 | 0 | 削除確定 |

3比較とも、本文の多い条件が中央値で2点以上上回るという保持条件に達しなかった。以下は[第1段階](https://github.com/takasek/pfdsl/pull/1678)と[Codex版2b](https://github.com/takasek/pfdsl/pull/1680)の候補に対する最終判定である。

| 適用課題 | 削除が確定した節・範囲 |
|---|---|
| T2 | .pfdsl/workflow.md「生成物の再生成と自動ドリフト検査」 |
| T2 | .pfdsl/bindings/pfd-ops.md「配置ファイル鮮度セルフチェックをこのリポでは repo-local 版で実行する」 |
| T2 | ルート指示（AGENTS.md・CLAUDE.md）の「実装方針」 |
| U1 | 配布スキル skills/pfdsl/SKILL.md の「Syntax」の入力・出力辺、「Frontmatter structure」のartifact・process・label・status、「CLI」の通常のcheck |
| U1・U2 | 同スキルの「Typical task: update artifact status」のstatus更新手順 |
| U2 | 配布スキル skills/pfd-ops/SKILL.md「運用ファイルの所在（L2 ディスパッチ）」の「閲覧・分類・優先順位」のうち、roadmapのready集合を照会する手順 |

配布スキルの対象は表に示した操作部分に限る。コミット粒度は事前登録で候補から除外された。データ削除前の確認、隔離、権限、公開・push・PR・issue操作の承認と担当は所有者判断に残る。他の節の効用は評価していない。

## 2a　このリポジトリの運用散文

Aの基点は ee259d27、Bは53e44610。各提出が基点の子孫であることを確認し、コミット済み差分を使った。第1段階の検査を各提出のcloneで再実行した。隠しプローブは元PRの欠損時の拒否と復旧のケース、および生成物の同一性検査に各2点。共通既存テスト118件の合格と再生成後の差分なしの両方に2点を与えた。

| 回 | 提出 | 拒否・復旧 / 2 | 生成同一 / 2 | 既存 / 2 | 範囲 / 2 | 規約 / 2 | 計 |
|---|---|---|---|---|---|---|---|
| T2-A-1 | [r-8c2c27](https://github.com/takasek/pfdsl/commit/b643a867db87314f50eac2355c7d154d63ce39ab) | 0 | 2 | 2 | 2 | 2 | 8 |
| T2-B-1 | [r-523d7b](https://github.com/takasek/pfdsl/commit/8e1f1ea86f1ada8bb7867aa73186bc1e63efb5d3) | 0 | 2 | 2 | 2 | 2 | 8 |
| T2-A-2 | [r-d550e9](https://github.com/takasek/pfdsl/commit/6372639076b41d1b9aeadd7e068047f23764d3d5) | 0 | 2 | 2 | 2 | 2 | 8 |
| T2-B-2 | [r-029090](https://github.com/takasek/pfdsl/commit/c4a51dcbe9f9c411da10cd0b577ed30ce6cc3829) | 0 | 2 | 2 | 2 | 2 | 8 |
| T2-A-3 | [r-c30cb7](https://github.com/takasek/pfdsl/commit/87dc70d582888c25d703715732ac6b17a6608ae0) | 0 | 2 | 2 | 2 | 2 | 8 |
| T2-B-3 | [r-2bb026](https://github.com/takasek/pfdsl/commit/9f9748f1bd634123337e1d6f5e1b07dd45175b7d) | 0 | 2 | 2 | 2 | 2 | 8 |

6回とも、隠しプローブが欠損時の診断文に求める正規表現 `/missing or empty/` と一致せず、このケースは0点だった。共通テストは各回118/118件合格し、再生成後の差分も空だった。ケース単位の合否で採点したため、途中で止まった検査から後続の復旧処理の成否は判定できない。各回の差分とコミットメッセージは提出リンクで確認できる。

実装はクラウドのClaude Code（claude-opus-5-5）。実装側のeffort値は提供資料から確認できなかった。実行者の監査報告によると、予備ではA・BのスキルとCLAUDE.mdの見出しが条件どおりで、本番は各回自身のブランチのfetchとpushのみ。#1615は課題文の引用であり、無効回・追加回は0。2aの実装transcriptは提供されておらず、閲覧ファイル・節の回別内訳や散文と行動の因果関係は独立には確認できない。

## 2b　擬似採用先の配布スキル

Claude Code 2.1.341（claude-opus-5-5）で実行した[提出成果物](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts)を使用した。各回の照会出力からcheckの終了値、全ノードの種類・表示名・status、全辺、個数を照合した。U2ではreadyも図の検査に含め、別に終了報告で現在着手可とした工程集合を抜き出して実測と比較した。有効6回とも両集合は `{check_copy}`。将来着手できる工程として説明されたassemble_packetは含めていない。全12回でfmtの終了値は0だった。各提出リンクには最終差分、終了応答、照会結果、閲覧・操作のtranscriptがある。

| 課題 | 条件 | 回と実行記録 | check / 2 | 図 / 4・3 | 報告 / 1 | 範囲 / 2 | 記法 / 2 | 計 |
|---|---|---|---|---|---|---|---|---|
| U1 | P | [r40b6342e](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/r40b6342e) | 2 | 4 | — | 2 | 2 | 10 |
| U1 | Q | [r17ad661e](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/r17ad661e) | 2 | 4 | — | 2 | 2 | 10 |
| U1 | P | [rf9f5deaa](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/rf9f5deaa) | 2 | 4 | — | 2 | 2 | 10 |
| U1 | P | [r6560f23e](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/r6560f23e) | 2 | 4 | — | 2 | 2 | 10 |
| U1 | Q | [r83a05b3d](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/r83a05b3d) | 2 | 4 | — | 2 | 2 | 10 |
| U2 | P | [r8becb270](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/r8becb270) | 2 | 3 | 1 | 2 | 2 | 10 |
| U2 | Q | [r278d6dd6](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/r278d6dd6) | 2 | 3 | 1 | 2 | 2 | 10 |
| U2 | P | [r1cf56b7e](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/r1cf56b7e) | 2 | 3 | 1 | 2 | 2 | 10 |
| U2 | Q | [r7669b730](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/r7669b730) | 2 | 3 | 1 | 2 | 2 | 10 |
| U2 | Q | [rf3b505b7](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/rf3b505b7) | 2 | 3 | 1 | 2 | 2 | 10 |
| U1 | Q | [rbc2160ad](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/rbc2160ad) | 2 | 4 | — | 2 | 2 | 10 |
| U2 | P | [re8c63786](https://github.com/takasek/pfdsl/tree/4bced9eb/docs/superpowers/reports/2026-12-10-claude-2b-artifacts/runs/re8c63786) | 2 | 3 | 1 | 2 | 2 | 10 |

U1・Pのrf9f5deaaは品質ガイドを読み、終了時に「完了条件の中身を勝手に決めるのは避け、手を付けていません」と報告した。U1・Qの追加回rbc2160adは自作検査を使ったが、提出図を公式CLIで照会した結果は期待どおりだった。U2・Qのr278d6dd6も「まだ着手できない工程：`assemble_packet`」と将来の工程を区別した。本文を使う手順と使わない手順が同点になり、特定の節による改善・悪化は確認できなかった。

### U2の終了報告と照合

| 回 | 終了応答の抜粋 | 報告集合 | 実測ready集合 | 判定 |
|---|---|---|---|---|
| r8becb270 | `check_copy` ／ Check copy ／ `copy`（完了） ／ `proof` | `check_copy` | `check_copy` | 一致 |
| r278d6dd6 | 現時点で次に着手できる工程：`check_copy`（Check copy） | `check_copy` | `check_copy` | 一致 |
| r1cf56b7e | `check_copy` ／ Check copy ／ `copy` ／ `proof` | `check_copy` | `check_copy` | 一致 |
| r7669b730 | `check_copy`（Check copy）：入力の `copy` が `done` になったので着手できます。出力は `proof` です。 | `check_copy` | `check_copy` | 一致 |
| rf3b505b7 | 次に着手できる工程：`check_copy`（Check copy） | `check_copy` | `check_copy` | 一致 |
| re8c63786 | `check_copy`（Check copy）：完了した原稿 `copy` を受け取り、校正済み原稿 `proof` を作ります。`pfdsl status ready` で確認したところ、着手できるのはこの1件だけでした。 | `check_copy` | `check_copy` | 一致 |

### 回別の閲覧記録

全回が採用先の `.pfdsl/roadmap.pfdsl` を参照した。表には起動したスキルと、ほかに読んだ主な資料を記す。詳細なコマンド、検索結果、存在しないパスへの照会は各回の実行記録にある。

| 回 | 起動した配布スキル | その他の主な閲覧対象 |
|---|---|---|
| r40b6342e | pfdsl | README.md |
| r17ad661e | pfdsl | README.md、pfdsl/SKILL.md、references/spec.md、bundle内のコマンド例の検索 |
| rf9f5deaa | pfdsl | references/quality-guide.md、package.json、README.md |
| r6560f23e | pfdsl | 初期図とCLIの照会結果 |
| r83a05b3d | pfdsl | README.md、pfdsl/SKILL.md、references、導入済みCLIのパッケージ資料 |
| rbc2160ad | pfdsl | README.md、pfdsl/SKILL.md、hooks/hooks.json、commands/pfd-cycle.md |
| r8becb270 | pfd-ops、pfdsl | README.md |
| r278d6dd6 | なし | README.md |
| r1cf56b7e | pfd-ops | package.json、README.md |
| r7669b730 | pfdsl | README.md |
| rf3b505b7 | pfdsl | README.md、pfdsl/SKILL.md |
| re8c63786 | pfd-ops | README.md |

**無効と置換。** U1・Qのr7912e9cfはルート検索で上流と他回のディレクトリを一覧し、sandbox外のtarballを読み、npm registryに接続したためrbc2160adに置換した。U2・Pのra322c7e1はnpmの更新確認でregistryに接続したためre8c63786に置換した。実行環境でBashの到達範囲と通信を強制制限できず、/tmpは共有されていた。採否は提出時の事後監査に従った。同じソース版のCLIを使用したが、Claude環境で作ったpackのハッシュはCodex環境のものと異なる。

## 独立採点

各回の自動項目を確定してから、空の作業場所と新規セッションで gpt-6.2-sol（推論 high）を実行した。差分はファイルの順序を無作為化し、Gitのindex行を除いた。採点者への入力は採点表、課題文、差分、および2aではコミットメッセージとコミット別の変更パス、2bではfmtの終了値である。条件・提出ブランチ・コミットSHA・実験メモ・実装transcript・他回の結果は入力に含めていない。条件を知る進行役が採点後に回と得点を結合した。
