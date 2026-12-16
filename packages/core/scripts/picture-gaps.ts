// `pnpm --filter @myvgc/core pictures:gaps`: prints which Sprites and Item icons are out of step
// with Champions, as Markdown, and nothing when none are (ADR 42). Run daily by
// .github/workflows/picture-gaps.yml, which reports what it prints to Orbit (ADR 48).
import { pictureGaps, pictureGapsReport } from '../src'

const report = pictureGapsReport(pictureGaps())
if (report) console.log(report)
