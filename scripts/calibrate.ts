// Usage: npm run calibrate -- user1 user2
import { collect } from '../lib/github';
import { scoreEvidence } from '../lib/score';
process.env.GITHUB_DISK_CACHE = '1';
async function main() {
  for (const u of process.argv.slice(2)) {
    try {
      const r = scoreEvidence(await collect(u, () => {}));
      console.log(`\n${u}: ${r.score} ${r.rank} | ${r.role} | ${r.confidence.level}: ${r.confidence.why} | ${r.extra.map((x) => `${x.label} ${x.score}`).join(', ')}`);
      for (const c of r.categories) console.log(`  ${c.label.padEnd(24)} ${String(c.score).padStart(4)}/${c.max}  + ${c.good.map((x) => x.text).join('; ')}  - ${c.bad.map((x) => x.text).join('; ')}`);
      console.log('  fixes:', r.fixes.map((x) => `${x.text} (+${x.gain})`).join(' | '), '\n  flags:', r.flags.map((f) => f.text).join(' | '), '\n  growth:', r.growth);
    } catch (e) { console.log(`\n${u}: ${(e as Error).message}`); }
  }
}
main();
