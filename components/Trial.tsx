'use client';
import { useEffect, useRef, useState } from 'react';
import Breakup from './Breakup';
import { Judge, Mesh } from './Judge';
import Podium from './Podium';
import Search from './Search';
import Share, { CopyLink, PostButton } from './Share';
import Skyline from './Skyline';
import Tips from './Tips';
import { verdictFor } from './verdict';
import type { Note, Rating, StreamEvent } from '@/lib/types';

const Line = ({ n }: { n: Note }) => (n.url ? <a href={n.url} target="_blank" rel="noreferrer">{n.text}</a> : <>{n.text}</>);

/** Think, count up, then the gavel and the stamp land together. The report below is readable the whole time. */
type Stage = 'think' | 'slam' | 'count' | 'done';
const NEXT: Record<Stage, [Stage, number]> = { think: ['count', 450], count: ['slam', 1050], slam: ['done', 480], done: ['done', 0] };

type Mood = 'think' | 'happy' | 'idle' | 'meh';
const SAYS: Record<Mood, string[]> = {
  think: ['Hmm. Let me read that again.'],
  happy: ['I wanted to dislike this. I couldn’t.', 'Fine. Frame it.', 'Stop poking the judge.'],
  idle: ['Promising. The proof is in the box.', 'I’ve ruled. Go build.', 'Stop poking the judge.'],
  meh: ['There’s a plot. It needs a second act.', 'Appeals are open. Go ship something.', 'Stop poking the judge.'],
};

export default function Trial({ username }: { username: string }) {
  const [steps, setSteps] = useState<string[]>([]);
  const [rating, setRating] = useState<Rating | null>(null);
  const [error, setError] = useState<{ code: string; message: string; retryIn?: number } | null>(null);
  const [wait, setWait] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState<Stage>('think');
  const [shown, setShown] = useState(0);
  const [dock, setDock] = useState(false);
  const actions = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ac = new AbortController();
    setSteps([]); setRating(null); setError(null); setStage('think');
    (async () => {
      const lost = { code: 'upstream', message: 'The connection dropped. Check your internet.', retryIn: 10 };
      try {
        const res = await fetch(`/api/rate/${username}`, { signal: ac.signal });
        const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
        let buf = '', finished = false;
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          const lines = buf.split('\n');
          buf = lines.pop()!;
          for (const l of lines) {
            const e: StreamEvent = JSON.parse(l);
            if (e.type === 'step') setSteps((s) => [...s, e.text]);
            else { finished = true; if (e.type === 'done') setRating(e.rating); else setError(e); }
          }
        }
        if (!finished) setError(lost);
      } catch { if (!ac.signal.aborted) setError(lost); }
    })();
    return () => ac.abort();
  }, [username, attempt]);

  // Retries by itself after temporary problems. The random extra seconds stop a crowd from returning all at once.
  useEffect(() => {
    if (!error?.retryIn) return;
    const end = Date.now() + (error.retryIn + Math.random() * 8) * 1000;
    const tick = () => { const left = Math.ceil((end - Date.now()) / 1000); setWait(Math.max(0, left)); if (left <= 0) setAttempt((a) => a + 1); };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [error]);

  useEffect(() => {
    if (!rating || stage === 'done') return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setStage('done'); return; }
    const [to, ms] = NEXT[stage];
    const id = setTimeout(() => setStage(to), ms);
    return () => clearTimeout(id);
  }, [rating, stage]);

  const target = rating?.score ?? 0;
  useEffect(() => {
    if (stage !== 'count') { setShown(stage === 'think' ? 0 : target); return; }
    const start = performance.now();
    let id = requestAnimationFrame(function step(t) {
      const p = Math.min(1, Math.max(0, (t - start) / 1000));
      setShown(target * (1 - (1 - p) ** 4));
      if (p < 1) id = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(id);
  }, [stage, target]);

  // The floating share bar shows between the main buttons and the share section, where it would only repeat them.
  useEffect(() => {
    const top = actions.current, share = document.getElementById('share');
    if (!rating || !top || !share) return;
    let passed = false, sharing = false;
    const io = new IntersectionObserver((seen) => {
      for (const e of seen) {
        if (e.target === top) passed = !e.isIntersecting && e.boundingClientRect.top < 0;
        else sharing = e.isIntersecting;
      }
      setDock(passed && !sharing);
    });
    io.observe(top); io.observe(share);
    return () => io.disconnect();
  }, [rating]);

  if (error) return (
    <main>
      <section className="stage"><Mesh clouds /><Podium slim /><div className="glass notice">
        <h1>{error.code === 'busy' ? 'Court is full' : error.code === 'upstream' ? 'Technical fault' : 'No trial today'}</h1>
        <p>{error.message}</p>
        {!!error.retryIn && <p><strong>Trying again in {wait > 90 ? `${Math.ceil(wait / 60)} minutes` : `${wait} seconds`}.</strong> Keep this page open and your turn starts by itself.</p>}
        <Search label="Judge someone else" />
      </div><Judge lines={error.code === 'busy' ? ['Take a number.', 'Even justice has a queue.'] : error.code === 'upstream' ? ['Who unplugged the court?', 'Try again in a bit.'] : ['Nobody took the stand.', 'Try another name.']} /></section>
    </main>
  );

  if (!rating) return (
    <main>
      <section className="stage"><Mesh clouds /><Podium slim /><div className="glass notice" aria-live="polite">
        <h1>Judging {username}</h1>
        <ul className="steps">{(steps.length ? steps : ['Opening the case']).map((s, i, all) => <li key={i} className={i === all.length - 1 ? 'now' : ''}>{s}</li>)}</ul>
      </div><Judge thinking lines={['Order! I’m reading.', 'Patience. Justice compiles slowly.']} /></section>
    </main>
  );

  const s = rating.score;
  const done = stage === 'done';
  const stamp = verdictFor(s);
  const mood: Mood = stage === 'think' || stage === 'count' ? 'think' : s === null ? 'meh' : s >= 6.5 ? 'happy' : s >= 3.5 ? 'idle' : 'meh';

  return (
    <main>
      <section className="stage">
        <Mesh clouds />
        <Podium slim />
        <div className="bench">
          <div className={`glass verdict ${stage}`}>
            <div className="who"><img src={rating.avatar} alt="" width="52" height="52" /><div><h1>{rating.login}</h1><p>{[rating.name, rating.role].filter(Boolean).join(', ')}</p></div></div>
            <div className="score" aria-hidden>{s === null ? <b>--</b> : <><b>{shown.toFixed(1)}</b><span>/10</span></>}<p className={`stamp ${stamp.tone}`}>{stamp.lines.map((l) => <span key={l}>{l}</span>)}</p></div>
            {/* Eats small holes in the stamp, like a dry ink pad. */}
            <svg className="sr" aria-hidden><filter id="worn" x="-10%" y="-20%" width="120%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="7" /><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -11 7.6" /><feComposite in="SourceGraphic" operator="in" /></filter></svg>
            <div className="rank"><h2>{rating.rank}</h2><p>{rating.line}</p></div>
            <p className="sr" role="status">{done ? (s === null ? 'No score given' : `Score ${s} out of 10, ${rating.rank}. ${stamp.lines.join(' ')}`) : ''}</p>
            {s !== null && <ul className="trio">{rating.extra.map((x) => <li key={x.id} title={x.about}><b>{x.score.toFixed(1)}</b><span>{x.label}</span></li>)}</ul>}
            <div className="actions" ref={actions}><PostButton rating={rating} /><CopyLink rating={rating} /><a className="btn" href="#share">Get the card</a></div>
          </div>
          <div className="again"><h2>Judge someone else</h2><Search label="Judge someone else" hint="a friend’s username" /></div>
        </div>
        <Judge thinking={stage === 'think' || stage === 'count'} slamming={stage === 'slam'} lines={SAYS[mood]} onPoke={() => setStage('think')} />
      </section>

      <Breakup categories={rating.categories} />

      {rating.fixes.length > 0 && s !== null && <Tips login={rating.login} fixes={rating.fixes} />}

      <Share rating={rating} />

      <section className="year">
        <div className="band"><h2>The year, as a city</h2>
          <p className="lead">{/[1-4]/.test(rating.heat.levels) ? 'Each tower is a week. Each lit window is a day with public activity, brighter when there was more.' : 'The lights are off: no public activity this year. Private work doesn’t show up here.'}</p></div>
        <Skyline heat={rating.heat} />
          <dl className="facts band">
            <div><dt>Confidence: {rating.confidence.level}</dt><dd>{rating.confidence.why}</dd></div>
            {rating.topRepos.length > 0 && <div><dt>Repos inspected</dt><dd>{rating.topRepos.join(', ')}</dd></div>}
            {rating.growth && <div><dt>Growth</dt><dd>{rating.growth}</dd></div>}
            {rating.flags.length > 0 && <div><dt>Worth a second look</dt><dd><ul>{rating.flags.map((f) => <li key={f.text}><Line n={f} /></li>)}</ul>These are patterns, not accusations. They never lower the score, only the confidence.</dd></div>}
            <div><dt>Judged</dt><dd>{new Date(rating.judgedAt).toLocaleString()}. Refreshed after 24 hours.</dd></div>
          </dl>
      </section>

      <div className={dock ? 'dock on' : 'dock'} inert={!dock}>
        <p><b>{s === null ? '--' : s.toFixed(1)}</b><span>{rating.rank}</span></p>
        <PostButton rating={rating} /><CopyLink rating={rating} />
      </div>
    </main>
  );
}
