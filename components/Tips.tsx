import type { Rating } from '@/lib/types';

/** This profile's own biggest wins, largest first. */
export default function Tips({ login, fixes }: { login: string; fixes: Rating['fixes'] }) {
  return (
    <section className="band tips">
      <div><h2>How to level up</h2><p className="lead">The changes that would raise {login}’s score the most, biggest first.</p><p className="fine">Gains are estimates.</p></div>
      <ol>{fixes.map((f) => <li key={f.text}><b>+{f.gain.toFixed(1)}</b><div><p>{f.text}</p><span>{f.area}</span></div></li>)}</ol>
    </section>
  );
}
