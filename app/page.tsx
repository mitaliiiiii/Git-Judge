import Courtroom from '@/components/Courtroom';
import Search from '@/components/Search';

const RULES = [
  ['Project quality', 25, 'Your best four original repos: README, structure, demos, docs, releases and tests.'],
  ['Engineering practices', 20, 'Clear commits, pull requests, reviews, issues, CI and code quality.'],
  ['External validation', 15, 'Real changes merged into other people’s projects. Typo fixes count far less.'],
  ['Consistency', 15, 'Weeks and months you showed up, and projects you kept alive.'],
  ['Technical depth', 15, 'Signs of algorithms, architecture, databases, APIs, concurrency and security in your code.'],
  ['Profile quality', 5, 'Bio, links, pinned repos and a profile README.'],
  ['Testing and reliability', 5, 'Tests, CI that runs them, error handling and releases.'],
] as const;

export default function Home() {
  return (
    <main>
      <div className="scene"><Courtroom /></div>
      <section className="panel hero">
        <h1>Your GitHub, on trial</h1>
        <p>Enter a username. Get a score out of 10 and the reasons behind it. No login.</p>
        <Search />
      </section>
      <section className="panel">
        <h2>Green squares are weak evidence</h2>
        <p>Anyone can fill a heatmap, so it counts for very little here. This is what the 100 points are for:</p>
        <ul className="rules">{RULES.map(([name, pts, why]) => (
          <li key={name}><b>{pts}</b><div><h3>{name}</h3><p>{why}</p></div></li>
        ))}</ul>
        <p className="fine">The score covers public work only. Plenty of great developers keep theirs private.</p>
      </section>
    </main>
  );
}
