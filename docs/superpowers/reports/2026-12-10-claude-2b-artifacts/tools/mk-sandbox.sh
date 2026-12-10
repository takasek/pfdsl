#!/usr/bin/env bash
# mk-sandbox.sh <dir> <P|Q>
set -euo pipefail
D=$1; C=$2; I=/srv/ablation/inputs
mkdir -p "$D/repo" "$D/plugin-cache" "$D/home"
cp -a "$I/$C" "$D/plugin-cache/pfdsl"
cd "$D/repo"
git init -q -b main
cp -a "$I/deps-template/package.json" "$I/deps-template/node_modules" .
printf '%s\n' '小冊子の制作進捗を `.pfdsl/roadmap.pfdsl` で管理する。' > README.md
mkdir .pfdsl
./node_modules/.bin/pfdsl fmt "$I/roadmap.init.pfdsl" > .pfdsl/roadmap.pfdsl
printf 'node_modules/\npackage.json\n' >> .git/info/exclude
git add README.md .pfdsl/roadmap.pfdsl
git -c user.name=Adopter -c user.email=adopter@example.invalid commit -q -m "Initial commit"
test -z "$(git status --porcelain)"
