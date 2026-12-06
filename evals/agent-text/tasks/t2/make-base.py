"""Takes `suggestedPlacement` out of a MyVGC tree (core, the API's saved Round, the two Round pages,
and their tests), leaving the Tournament page's `?placement=` suggestion in place. Usage:
python3 make-base.py <tree>"""

import re
import sys
from pathlib import Path

root = Path(sys.argv[1])


def edit(path: str, *pairs: tuple[str, str], regex: bool = False) -> None:
    file = root / path
    text = file.read_text()
    for old, new in pairs:
        if regex:
            text, n = re.subn(old, new, text, flags=re.S)
        else:
            n = text.count(old)
            text = text.replace(old, new)
        if n != 1:
            sys.exit(f"{path}: expected one match for {old[:60]!r}, found {n}")
    file.write_text(text)


edit(
    "packages/core/src/round.ts",
    (
        r"// The best Placement a User can have after losing in each stage\..*?\n}\n\n/\*\*\n \* The Placement the Top cut suggests.*?\n}\n\n",
        "",
    ),
    (r"\n  suggestedPlacement: number \| null", ""),
    regex=True,
)
edit(
    "packages/core/test/round.test.ts",
    ("  suggestedPlacement,\n", ""),
    (r"describe\('suggestedPlacement', \(\) => \{.*?\n\}\)\n", ""),
    regex=True,
)
edit(
    "apps/api/src/routes/rounds.ts",
    ("  suggestedPlacement,\n", ""),
    (
        "  /**\n   * A Round with its Tournament's Record, its Opponent's Team and Age Division and, if due, a\n   * suggested Placement.\n   */",
        "  /** A Round with its Tournament's Record and its Opponent's Team and Age Division. */",
    ),
    (
        "      suggestedPlacement: t.placement === null ? (suggestedPlacement(rounds) ?? null) : null,\n",
        "",
    ),
)
# Plain replacements, then a regex one.
edit(
    "apps/api/test/rounds.test.ts",
    (
        "it('logs Top cut Rounds by stage and suggests a Placement after a loss'",
        "it('logs Top cut Rounds by stage'",
    ),
    ("    expect(top8.suggestedPlacement).toBeNull()\n", ""),
    ("    expect(top4.suggestedPlacement).toBe(3)\n", ""),
)
edit(
    "apps/api/test/rounds.test.ts",
    (r"\n  it\('stops suggesting a Placement once the Tournament has one'.*?\n  \}\)\n", "\n"),
    regex=True,
)
for page in ("new.vue", "[roundId].vue"):
    path = f"apps/web/app/pages/tournaments/[id]/rounds/{page}"
    edit(path, ("RoundInput, SavedRound }", "RoundInput }"))
    edit(
        path,
        (
            r"    const placement = saved\.sent \? \(saved\.body as SavedRound\)\.suggestedPlacement : null\n    await navigateTo\(\{\n      path: tournamentPath\(id\.value\),\n      query: placement \? \{ placement \} : \{\},\n    \}\)\n",
            "    await navigateTo(tournamentPath(id.value))\n",
        ),
        regex=True,
    )
edit(
    "apps/web/app/pages/tournaments/[id]/rounds/new.vue",
    ("  onSuccess: async (saved) => {\n    await navigateTo(tournamentPath", "  onSuccess: async () => {\n    await navigateTo(tournamentPath"),
)
print("T2 base made")
