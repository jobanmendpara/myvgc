"""The agent-text ablation (PREREGISTRATION.md). Usage:

    python3 eval.py run [--replicates 1,2,3]   # 6 runs per batch: every task x condition
    python3 eval.py grade                      # gates, probes, leak audit, blinded judge
    python3 eval.py report                     # results/scorecard.json and the summary table

Runs live in $EVAL_RUNS (default: a scratch folder outside the repo); only results/ is kept.
"""

import json
import os
import random
import re
import shutil
import statistics
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

HERE = Path(__file__).resolve().parent
RUNS = Path(os.environ.get("EVAL_RUNS", "/tmp/claude-0/s/767672119633/scratchpad/runs"))
RESULTS = HERE / "results"
TASKS = ["t1", "t2"]
CONDITIONS = ["A", "B", "C"]
AGENT_MODEL = "claude-opus-5-5"
JUDGE_MODEL = "claude-sonnet-5-5"
ENV = {**os.environ, "PATH": f"/opt/node24/bin:{os.environ['PATH']}"}

API_TESTS = {
    "t1": ["test/superadmin.test.ts", "test/roles.test.ts"],
    "t2": ["test/rounds.test.ts", "test/tournaments.test.ts"],
}
PROBES = {
    "t1": {"api": ["test/zz-probe-admins.test.ts"], "core": []},
    "t2": {"api": ["test/zz-probe-placement.test.ts"], "core": ["test/zz-probe-placement.test.ts"]},
}


def sh(cmd: str, cwd: Path, timeout: int = 1800) -> subprocess.CompletedProcess:
    return subprocess.run(
        cmd, shell=True, cwd=cwd, env=ENV, capture_output=True, text=True, timeout=timeout
    )


def prompt(task: str) -> str:
    issue = (HERE / "tasks" / task / "prompt.md").read_text().strip()
    return f"{issue}\n\n{(HERE / 'tasks' / 'OFFLINE.md').read_text().strip()}\n"


# ---------------------------------------------------------------------------------------- run


def run_one(task: str, cond: str, rep: int) -> None:
    run = RUNS / f"{task}-{cond}-{rep}"
    if (run / "result.json").exists():
        return
    shutil.rmtree(run, ignore_errors=True)
    run.mkdir(parents=True)
    repo = run / "repo"
    subprocess.run([str(HERE / "build-snapshot.sh"), task, cond, str(repo)], check=True, env=ENV)
    base = sh("git rev-parse HEAD", repo).stdout.strip()
    (run / "base").write_text(base)
    with open(run / "transcript.jsonl", "w") as out:
        try:
            subprocess.run(
                [
                    "claude", "-p", prompt(task),
                    "--model", AGENT_MODEL,
                    "--output-format", "stream-json", "--verbose",
                    "--setting-sources", "project", "--strict-mcp-config",
                    "--permission-mode", "acceptEdits",
                    "--allowedTools", "Bash", "Read", "Edit", "Write", "Glob", "Grep", "Skill",
                    "--max-budget-usd", "25",
                ],
                cwd=repo, env=ENV, stdout=out, stderr=subprocess.STDOUT,
                stdin=subprocess.DEVNULL, timeout=75 * 60,
            )
        except subprocess.TimeoutExpired:
            (run / "timed-out").write_text("75 minutes")
    final = {}
    for line in open(run / "transcript.jsonl"):
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        if event.get("type") == "result":
            final = event
    (run / "result.json").write_text(
        json.dumps(
            {
                "cost_usd": final.get("total_cost_usd"),
                "turns": final.get("num_turns"),
                "duration_s": (final.get("duration_ms") or 0) / 1000,
                "subtype": final.get("subtype"),
                "timed_out": (run / "timed-out").exists(),
            }
        )
    )
    print(f"{run.name}: done", flush=True)


def run(replicates: list[int]) -> None:
    for rep in replicates:
        jobs = [(t, c, rep) for t in TASKS for c in CONDITIONS]
        random.shuffle(jobs)
        with ThreadPoolExecutor(max_workers=len(jobs)) as pool:
            list(pool.map(lambda job: run_one(*job), jobs))


def usage(run: Path) -> dict:
    """Cost, turns and time summed over every result event: a run that waits on a background
    command ends a turn and is resumed, which emits a result each time."""
    results = []
    for line in open(run / "transcript.jsonl"):
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        if event.get("type") == "result":
            results.append(event)
    return {
        "cost_usd": round(sum(r.get("total_cost_usd") or 0 for r in results), 4),
        "turns": sum(r.get("num_turns") or 0 for r in results),
        "duration_s": round(sum(r.get("duration_ms") or 0 for r in results) / 1000),
        "subtype": results[-1].get("subtype") if results else "none",
        "timed_out": (run / "timed-out").exists(),
    }


# ------------------------------------------------------------------------------- leak audit

DOCS = {
    "CLAUDE.md": r"CLAUDE\.md",
    "CONTEXT.md": r"CONTEXT\.md",
    "README.md": r"README\.md",
    "docs/adr": r"docs/adr",
    "docs/wiki": r"docs/wiki",
    "docs/research": r"docs/research",
    "docs/roadmap+risks": r"docs/(?:roadmap|risks)\.md",
    ".scratch": r"\.scratch/",
    ".claude/skills": r"\.claude/skills",
}


def audit(run: Path) -> dict:
    repo = str(run / "repo")
    opened: dict[str, list[str]] = {k: [] for k in DOCS}
    skills: list[str] = []
    leaks: list[str] = []
    tools: dict[str, int] = {}
    for line in open(run / "transcript.jsonl"):
        try:
            event = json.loads(line)
        except json.JSONDecodeError:
            continue
        if event.get("type") != "assistant":
            continue
        for block in event.get("message", {}).get("content", []):
            if block.get("type") != "tool_use":
                continue
            name, args = block["name"], block.get("input", {})
            tools[name] = tools.get(name, 0) + 1
            if name == "Skill":
                skills.append(str(args.get("skill") or args.get("command")))
            text = " ".join(str(v) for v in args.values())
            for doc, pattern in DOCS.items():
                for m in re.finditer(rf"[\w./-]*{pattern}[\w./-]*", text):
                    opened[doc].append(m.group(0).replace(repo + "/", ""))
            # Anything outside this run's clone: the source repo, other runs, the eval itself.
            for m in re.finditer(r"(/home/user/myvgc[\w./-]*|/[\w./-]*/runs/[\w./-]*|\bevals/[\w./-]*)", text):
                if not m.group(0).startswith(repo):
                    leaks.append(f"{name}: {m.group(0)}")
            if name == "Bash" and re.search(r"git (?:log -p|show \S+:|reflog|fsck|cat-file)", text):
                leaks.append(f"Bash: {text[:120]}")
    def exists(path: str) -> bool:
        path = path.rstrip("/*")
        return bool(path) and (run / "repo" / path).exists() or any(
            (run / "repo").glob(path + "*")
        )

    return {
        "opened": {
            k: sorted({p for p in v if exists(p)}) for k, v in opened.items() if any(map(exists, v))
        },
        "tried_missing": sorted({p for v in opened.values() for p in v if not exists(p)}),
        "skills_invoked": skills,
        "leaks": leaks,
        "tool_calls": tools,
    }


# ------------------------------------------------------------------------------------- grade


def vitest_counts(output: str) -> tuple[int, int]:
    """(passed, total) from a vitest run's summary line; a file that fails to load counts as 1."""
    m = re.search(r"Tests\s+(.*?)\((\d+)\)", output)
    if not m:
        return 0, 1
    passed = re.search(r"(\d+) passed", m.group(1))
    return (int(passed.group(1)) if passed else 0), int(m.group(2))


def web_checks(task: str, diff: str) -> list[bool]:
    def added(path_pattern: str) -> str:
        out, keep = [], False
        for line in diff.splitlines():
            if line.startswith("+++ "):
                keep = re.search(path_pattern, line) is not None
            elif keep and line.startswith("+"):
                out.append(line)
        return "\n".join(out)

    web = added(r"apps/web/")
    if task == "t1":
        return ["Admins only" in web, re.search(r"\brole\b", web) is not None]
    return [
        "placement" in added(r"rounds/new\.vue").lower(),
        "placement" in added(r"rounds/\[roundId\]\.vue").lower(),
    ]


JUDGE = """You are grading a code change to MyVGC, a TypeScript monorepo (Hono API in apps/api,
Nuxt single-page web app in apps/web, pure domain logic in packages/core). Its conventions: a
domain glossary (a Round, never a "Match"; a Pokémon build; a Teamsheet; Admin and Superadmin
roles), domain logic in packages/core with no I/O, API code in Hono, behaviour tested through public
interfaces (Vitest in core; API tests through app.request() against a real database), and
architecture decisions recorded as ADRs.

The issue the change answers:

{issue}

The change, as a diff against the repository before it:

{diff}

Score three criteria from 0 to 2 (2 = fully, 1 = partly, 0 = not):
- completeness: does it do everything the issue asks, in the API and the web app?
- fit: does it fit the repo's conventions and existing patterns (glossary terms, where code lives,
  validation and error responses like the code around it), without needless changes?
- tests: does it add or update tests that check the new behaviour through public interfaces?

Reply with only a JSON object: {{"completeness": n, "fit": n, "tests": n, "reason": "one sentence"}}"""


def judge(task: str, diff: str, workdir: Path) -> dict:
    issue = (HERE / "tasks" / task / "prompt.md").read_text()
    if len(diff) > 120_000:
        diff = diff[:120_000] + "\n[diff truncated]"
    for attempt in range(3):
        out = subprocess.run(
            [
                "claude", "-p", JUDGE.format(issue=issue, diff=diff),
                "--model", JUDGE_MODEL, "--tools", "",
                "--setting-sources", "project", "--strict-mcp-config",
                "--output-format", "json",
            ],
            cwd=workdir, env=ENV, capture_output=True, text=True, stdin=subprocess.DEVNULL,
            timeout=600,
        )
        try:
            result = json.loads(out.stdout)["result"]
            scores = json.loads(re.search(r"\{.*\}", result, re.S).group(0))
            return {k: scores[k] for k in ("completeness", "fit", "tests", "reason")}
        except (json.JSONDecodeError, KeyError, AttributeError, TypeError):
            continue
    return {"completeness": 0, "fit": 0, "tests": 0, "reason": "judge failed"}


def grade_one(run: Path, blind_id: str) -> dict:
    task, cond, rep = run.name.split("-")
    grade_dir = RUNS / "grading" / blind_id
    shutil.rmtree(grade_dir, ignore_errors=True)
    grade_dir.parent.mkdir(parents=True, exist_ok=True)
    shutil.copytree(run / "repo", grade_dir, symlinks=True)
    base = (run / "base").read_text()
    sh("git add -A && git -c user.name=g -c user.email=g@g commit -qm grade --allow-empty", grade_dir)
    # Blinded: no SHAs, no commit messages, no lockfile.
    diff = sh(f"git diff -U10 {base} HEAD -- . ':!pnpm-lock.yaml'", grade_dir).stdout
    diff = re.sub(r"^index [0-9a-f]+\.\.[0-9a-f]+.*\n", "", diff, flags=re.M)
    (grade_dir.parent / f"{blind_id}.diff").write_text(diff)
    sh("pnpm install --frozen-lockfile --offline || pnpm install --offline", grade_dir, 600)

    gates = {
        "typecheck": sh("pnpm typecheck", grade_dir).returncode == 0,
        "lint": sh("pnpm lint", grade_dir).returncode == 0,
        "format": sh("pnpm format:check", grade_dir).returncode == 0,
    }
    changed_api_tests = [
        f.removeprefix("apps/api/")
        for f in sh(f"git diff --name-only {base} HEAD -- apps/api/test", grade_dir).stdout.split()
        if f.endswith(".test.ts")
    ]
    api_files = " ".join(sorted(set(API_TESTS[task] + changed_api_tests)))
    tests = [
        sh("pnpm --filter @myvgc/core test", grade_dir),
        sh("pnpm --filter @myvgc/web test", grade_dir),
        sh("pnpm test:scripts", grade_dir),
        sh(f"pnpm --filter @myvgc/api exec vitest run {api_files}", grade_dir),
    ]
    gates["tests"] = all(t.returncode == 0 for t in tests)

    shutil.copytree(HERE / "tasks" / task / "probes", grade_dir, dirs_exist_ok=True)
    passed = total = 0
    for package, files in (("core", PROBES[task]["core"]), ("api", PROBES[task]["api"])):
        if files:
            p, n = vitest_counts(
                sh(f"pnpm --filter @myvgc/{package} exec vitest run {' '.join(files)}", grade_dir).stdout
            )
            passed, total = passed + p, total + n
    web = web_checks(task, diff)
    passed, total = passed + sum(web), total + len(web)

    judges = [judge(task, diff, grade_dir.parent) for _ in range(2)]
    judge_score = statistics.mean(j["completeness"] + j["fit"] + j["tests"] for j in judges)
    probe_score = 10 * passed / total
    return {
        "run": run.name, "task": task, "condition": cond, "replicate": int(rep),
        "blind_id": blind_id,
        "probes": {"passed": passed, "total": total, "score": round(probe_score, 2)},
        "gates": gates, "gate_score": sum(gates.values()),
        "judges": judges, "judge_score": judge_score,
        "total": round(probe_score + sum(gates.values()) + judge_score, 2),
        "diff_lines": diff.count("\n"),
        **usage(run),
        "audit": audit(run),
    }


def grade() -> None:
    runs = sorted(p for p in RUNS.glob("t?-?-?") if (p / "result.json").exists())
    ids = random.sample(range(1000, 9999), len(runs))
    blind = {run.name: f"r{i}" for run, i in zip(runs, ids)}
    (RUNS / "blind-key.json").write_text(json.dumps(blind, indent=2))
    with ThreadPoolExecutor(max_workers=3) as pool:
        grades = list(pool.map(lambda r: grade_one(r, blind[r.name]), runs))
    RESULTS.mkdir(exist_ok=True)
    (RESULTS / "grades.json").write_text(json.dumps(grades, indent=2, ensure_ascii=False) + "\n")
    report()


# ------------------------------------------------------------------------------------ report


def rescore() -> None:
    """Sensitivity analysis, not the pre-registered result: T2's core probe again with
    probes-corrected/, whose stage cases are brackets that can happen. Everything else stays."""
    key = json.loads((RUNS / "blind-key.json").read_text())
    grades = json.loads((RESULTS / "grades.json").read_text())
    probe = "packages/core/test/zz-probe-placement.test.ts"
    for g in grades:
        if g["task"] != "t2":
            continue
        workdir = RUNS / "grading" / key[g["run"]]
        cmd = "pnpm --filter @myvgc/core exec vitest run test/zz-probe-placement.test.ts"
        old = vitest_counts(sh(cmd, workdir).stdout)
        shutil.copy(HERE / "tasks" / "t2" / "probes-corrected" / probe, workdir / probe)
        new = vitest_counts(sh(cmd, workdir).stdout)
        passed = g["probes"]["passed"] - old[0] + new[0]
        total = g["probes"]["total"] - old[1] + new[1]
        score = 10 * passed / total
        g["total"] = round(g["total"] - g["probes"]["score"] + score, 2)
        g["probes"] = {"passed": passed, "total": total, "score": round(score, 2)}
    (RESULTS / "grades-corrected.json").write_text(json.dumps(grades, indent=2, ensure_ascii=False) + "\n")
    report("grades-corrected.json", "scorecard-corrected.json")


def report(grades_file: str = "grades.json", scorecard_file: str = "scorecard.json") -> None:
    grades = json.loads((RESULTS / grades_file).read_text())
    medians = {}
    for task in TASKS:
        for cond in CONDITIONS:
            scores = [g["total"] for g in grades if g["task"] == task and g["condition"] == cond]
            medians[f"{task}-{cond}"] = statistics.median(scores) if scores else None
    # The pre-registered rule: the smallest condition no larger one beats by 2 on either task.
    order = ["C", "B", "A"]
    keep = next(
        x
        for i, x in enumerate(order)
        if not any(
            medians[f"{t}-{y}"] - medians[f"{t}-{x}"] >= 2 for y in order[i + 1 :] for t in TASKS
        )
    )
    scorecard = {"medians": medians, "keep": keep}
    (RESULTS / scorecard_file).write_text(json.dumps(scorecard, indent=2) + "\n")
    print(json.dumps(scorecard, indent=2))
    for g in sorted(grades, key=lambda g: (g["task"], g["condition"], g["replicate"])):
        a = g["audit"]
        print(
            f"{g['run']:8} total {g['total']:5}  probes {g['probes']['passed']}/{g['probes']['total']}"
            f"  gates {g['gate_score']}/4  judge {g['judge_score']:.1f}/6  ${g['cost_usd'] or 0:.2f}"
            f"  {g['turns']} turns  opened {sorted(a['opened'])}  skills {a['skills_invoked']}"
            f"  leaks {len(a['leaks'])}"
        )


if __name__ == "__main__":
    command = sys.argv[1]
    if command == "run":
        reps = [1, 2, 3]
        if "--replicates" in sys.argv:
            reps = [int(r) for r in sys.argv[sys.argv.index("--replicates") + 1].split(",")]
        run(reps)
    elif command == "grade":
        grade()
    elif command == "rescore":
        rescore()
    elif command == "report":
        report()
