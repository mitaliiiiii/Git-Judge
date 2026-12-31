import { Judge, Mesh } from '@/components/Judge';
import Count from '@/components/Count';
import Podium from '@/components/Podium';
import Search from '@/components/Search';
import Shelf from '@/components/Shelf';

const LINES = ['Objection! That README is empty.', 'Exhibit A: 300 commits named ‘fix’.', 'Sustained: Zero tests since 2022.', 'Contempt of court: Pushing straight to main.'];

export default function Home() {
  return (
    <main>
      <section className="stage">
        <Mesh clouds />
        <Podium />
        <div className="say">
          <h1>Your GitHub, on trial</h1>
          <p>One username in. A score out of 10 and the evidence behind it out. No login.</p>
          <div className="glass"><Search samples /><Count /></div>
        </div>
        <Judge heckle lines={LINES} />
      </section>
      <section className="band" id="scoring">
        <h2>Green squares are weak evidence</h2>
        <p className="lead">Anyone can fill a heatmap, so raw commit counts earn nothing here. These are the 100 points behind every verdict.</p>
        <Shelf />
        <p className="fine">The score covers public work only. Plenty of great developers keep theirs private.</p>
      </section>
    </main>
  );
}
