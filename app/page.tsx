import { Judge, Sky } from '@/components/Judge';
import Search from '@/components/Search';
import Tile from '@/components/Tile';

const RULES = [
  ['projects', 'Project quality', 25, 'Your best four original repos: README, structure, demos, docs, releases and tests.'],
  ['practices', 'Engineering practices', 20, 'Clear commits, pull requests, reviews, issues, CI and code quality.'],
  ['outside', 'External validation', 15, 'Real changes merged into other people’s projects. Typo fixes count far less.'],
  ['consistency', 'Consistency', 15, 'Weeks and months you showed up, and projects you kept alive.'],
  ['depth', 'Technical depth', 15, 'Signs of algorithms, architecture, databases, APIs, concurrency and security.'],
  ['profile', 'Profile quality', 5, 'Bio, links, pinned repos and a profile README.'],
  ['testing', 'Testing and reliability', 5, 'Tests, CI that runs them, error handling and releases.'],
] as const;

const LINES = ['Objection! That README is empty.', 'final_v2_real is not a version.', 'Order! Who pushed to main on a Friday?', 'I read commits for fun.'];

export default function Home() {
  return (
    <main>
      <section className="hero home split">
        <Sky />
        <div className="bench">
          <Judge lines={LINES} />
          <div className="intro">
            <h1>Your GitHub, on trial</h1>
            <p>One username in. A score out of 10 and the evidence behind it out. No login.</p>
            <div className="glass"><Search /></div>
          </div>
        </div>
      </section>
      <section className="band breakup" id="scoring">
        <h2>Green squares are weak evidence</h2>
        <p className="lead">Anyone can fill a heatmap, so raw commit counts earn nothing here. These are the 100 points behind every verdict.</p>
        <ul className="tiles about">{RULES.map(([id, name, pts, why]) => (
          <li key={id} className={id}><div><Tile id={id} label={name} points={pts} filled={Math.round(pts / 2.5)} /><p>{why}</p></div></li>
        ))}</ul>
        <p className="fine">The score covers public work only. Plenty of great developers keep theirs private.</p>
      </section>
    </main>
  );
}
