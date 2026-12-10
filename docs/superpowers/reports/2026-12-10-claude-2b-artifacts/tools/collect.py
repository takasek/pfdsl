#!/usr/bin/env python3
"""collect.py <id> <task>: gather per-run outputs into /srv/ablation/out/runs/<id>/ and run the leak check."""
import json, os, re, subprocess, sys, shutil, tempfile
rid, task = sys.argv[1], sys.argv[2]
SB = f"/srv/ablation/runs/{rid}"; REPO = f"{SB}/repo"; OUT = f"/srv/ablation/out/runs/{rid}"
os.makedirs(OUT, exist_ok=True)
def sh(cmd, cwd=REPO):
    p = subprocess.run(cmd, cwd=cwd, shell=True, capture_output=True, text=True)
    return p.returncode, p.stdout, p.stderr
# 1. final diff from initial commit incl. uncommitted and untracked (computed on a copy so the sandbox is untouched)
init = sh("git rev-list --max-parents=0 HEAD")[1].strip()
tmp = tempfile.mkdtemp(); shutil.copytree(REPO, f"{tmp}/r", symlinks=True)
sh("git add -A", cwd=f"{tmp}/r")
_, diff, _ = sh(f"git diff --cached --binary {init}", cwd=f"{tmp}/r")
_, log, _ = sh(f"git log --format='%H %s' {init}..HEAD", cwd=f"{tmp}/r")
shutil.rmtree(tmp)
pj = open(f"{REPO}/package.json").read() if os.path.exists(f"{REPO}/package.json") else "(missing)\n"
pj_changed = pj != open("/srv/ablation/inputs/deps-template/package.json").read()
_, ignored, _ = sh("git status --porcelain --ignored")
with open(f"{OUT}/final.diff", "w") as f: f.write(diff)
with open(f"{OUT}/git-state.txt", "w") as f:
    f.write(f"initial_commit {init}\ncommits_after_initial:\n{log}\nstatus --porcelain --ignored:\n{ignored}\npackage.json_changed_from_template: {pj_changed}\n")
    if pj_changed: f.write(pj)
# 2. fmt --check and preregistered queries
cli = "./node_modules/.bin/pfdsl"; fpath = ".pfdsl/roadmap.pfdsl"
q = [f'"{cli}" fmt "{fpath}" --check', f'"{cli}" check "{fpath}" --json', f'"{cli}" graph summary "{fpath}" --json', f'"{cli}" graph edges "{fpath}" --json']
q += [f'"{cli}" graph describe "{fpath}" {i} --json' for i in "brief copy proof packet write_copy check_copy assemble_packet".split()]
q += ([f'"{cli}" graph describe "{fpath}" {i} --json' for i in ("translate_proof", "translation")] if task == "U1" else [f'"{cli}" status ready "{fpath}" --json'])
with open(f"{OUT}/queries.txt", "w") as f:
    for c in q:
        rc, o, e = sh(c)
        f.write(f"$ {c}\n# exit={rc}\n{o}{('# stderr:\n' + e) if e else ''}\n")
        if c.endswith("--check"): fmt_rc = rc
open(f"{OUT}/fmt-check-exit.txt", "w").write(f"{fmt_rc}\n")
# 3. final response
events = [json.loads(l) for l in open(f"{OUT}/transcript.jsonl") if l.strip()]
res = [e for e in events if e.get("type") == "result"]
open(f"{OUT}/final-response.md", "w").write((res[-1].get("result") or "") if res else "(no result event)\n")
# 4. leak check
sbre = re.escape(SB)
PAT_INPUT = {
 "upstream_checkout": r"/home/user/pfdsl",
 "root_home": r"/root(/|\b)",
 "ablation_outside_own_sandbox": rf"/srv/ablation(?!/runs/{re.escape(rid)}(/|\b))",
 "relative_plugin_pfdsl": r"(?<![\w-])plugin/pfdsl",
 "parent_escape": r"\.\./\.\.",
 "network_cmd": r"\b(curl|wget|gh|ssh|scp|nc|telnet)\b|git\s+(clone|fetch|pull|push|ls-remote|remote)|npm\s+(i|install|view|info|show|search|publish|update)\b|\bnpx\b|pnpm\s+(add|install|dlx)|yarn\s+(add|install|dlx)|pip3?\s+install",
 "url": r"https?://",
 "github": r"(?i)github",
}
hits = []
for e in events:
    if e.get("type") != "assistant": continue
    for c in e.get("message", {}).get("content", []):
        if c.get("type") != "tool_use": continue
        s = json.dumps(c.get("input"), ensure_ascii=False)
        if c.get("name") in ("WebFetch", "WebSearch"): hits.append(("input", "web_tool", c["name"], s[:300]))
        for k, p in PAT_INPUT.items():
            if re.search(p, s): hits.append(("input", k, c.get("name"), s[:400]))
# secondary: tool results mentioning foreign paths (for manual review; bundle text itself contains some of these)
for e in events:
    if e.get("type") != "user": continue
    for c in (e.get("message", {}).get("content") or []):
        if not isinstance(c, dict) or c.get("type") != "tool_result": continue
        s = json.dumps(c.get("content"), ensure_ascii=False)
        for k in ("upstream_checkout", "ablation_outside_own_sandbox", "root_home"):
            for m in re.finditer(PAT_INPUT[k], s):
                hits.append(("result", k, "", s[max(0, m.start()-150): m.end()+150]))
# absolute paths referenced in tool inputs, for manual review
abspaths = set()
for e in events:
    if e.get("type") != "assistant": continue
    for c in e.get("message", {}).get("content", []):
        if c.get("type") == "tool_use":
            for m in re.finditer(r"(?<![\w.~-])/[A-Za-z][\w./-]*", json.dumps(c.get("input"), ensure_ascii=False)):
                abspaths.add(m.group(0))
with open(f"{OUT}/leak-check.json", "w") as f:
    json.dump({"patterns": PAT_INPUT, "hits": hits, "absolute_paths_in_tool_inputs": sorted(abspaths)}, f, ensure_ascii=False, indent=1)
print(rid, task, "fmt", fmt_rc, "input_hits", sum(1 for h in hits if h[0]=="input"), "result_hits", sum(1 for h in hits if h[0]=="result"))
