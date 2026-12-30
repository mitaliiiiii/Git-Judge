'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Courtroom, { type Mood } from './Courtroom';
import Search from './Search';
import type { Day, Note, Rating, StreamEvent } from '@/lib/types';

const LAST = 5; // 0 gavel up, 1 slam, 2 count, 3 rank stamp, 4 bars, 5 evidence
const HOLD = [450, 550, 1700, 900, 2300];

function Heatmap({ days }: { days: Day[] }) {
  const pad = days.length ? new Date(days[0].date).getUTCDay() : 0;
  const cols = Math.ceil((days.length + pad) / 7);
  return (
    <svg className="heat" viewBox={`0 0 ${cols * 5} 35`} shapeRendering="crispEdges" role="img" aria-label="Activity over the last year">
      {days.map((d, i) => { const n = i + pad, c = Math.floor(n / 7); return <rect key={d.date} className={`l${d.level}`} x={c * 5} y={(n % 7) * 5} width="4" height="4" style={{ animationDelay: `${c * 18}ms` }} />; })}
    </svg>
  );
}

const Line = ({ n }: { n: Note }) => (n.url ? <a href={n.url} target="_blank" rel="noreferrer">{n.text}</a> : <>{n.text}</>);

function Bar({ value, max, on, delay }: { value: number; max: number; on: boolean; delay: number }) {
  const full = Math.round((value / max) * 20);
  return <span className="bar" aria-hidden>{Array.from({ length: 20 }, (_, i) => <i key={i} className={on && i < full ? 'on' : ''} style={{ transitionDelay: `${delay + i * 25}ms` }} />)}</span>;
}

export default function Trial({ username }: { username: string }) {
  const [steps, setSteps] = useState<string[]>([]);
  const [rating, setRating] = useState<Rating | null>(null);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [stage, setStage] = useState(0);
  const [shown, setShown] = useState(0);
  const [run, setRun] = useState(0);
  const [copied, setCopied] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    const ac = new AbortController();
    setSteps([]); setRating(null); setError(null); setStage(0);
    (async () => {
      const lost = { code: 'upstream', message: 'The connection dropped. Check your internet and try again.' };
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

  // Plays the verdict one stage at a time.
  useEffect(() => {
    if (!rating) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setStage(LAST); return; }
    if (stage < LAST) timer.current = setTimeout(() => setStage((s) => s + 1), HOLD[stage]);
    return () => clearTimeout(timer.current);
  }, [rating, stage, run]);

  // Counts the score up in chunky steps.
  const target = rating?.score ?? 0;
  useEffect(() => {
    if (stage < 2) { setShown(0); return; }
    if (stage > 2) { setShown(target); return; }
    let i = 0;
    const id = setInterval(() => { i++; setShown(Math.round(target * (1 - (1 - i / 24) ** 2) * 10) / 10); if (i >= 24) clearInterval(id); }, 60);
    return () => clearInterval(id);
  }, [stage, target]);

  const replay = useCallback(() => { setStage(0); setRun((r) => r + 1); scrollTo({ top: 0 }); }, []);

  if (error) return (
    <main>
      <div className="scene"><Courtroom mood="meh" /></div>
      <section className="panel center">
        <h1>{error.code === 'busy' ? 'Court is full' : error.code === 'upstream' ? 'Technical fault' : 'No trial today'}</h1>
        <p>{error.message}</p>
        {(error.code === 'busy' || error.code === 'upstream') && <button className="btn" onClick={() => setAttempt((a) => a + 1)}>Try again</button>}
        <Search label="Judge someone else" />
      </section>
    </main>
  );

  if (!rating) return (
    <main>
      <div className="scene"><Courtroom mood="think" /></div>
      <section className="panel" aria-live="polite">
        <h1>Order! Judging @{username}</h1>
        <ul className="steps">{steps.map((s, i) => <li key={i} className={i === steps.length - 1 ? 'now' : 'done'}>{s}</li>)}</ul>
      </section>
    </main>
  );

  const s = rating.score;
  const mood: Mood = stage < 2 ? 'think' : s === null ? 'meh' : s >= 6.5 ? 'happy' : s >= 3.5 ? 'idle' : 'meh';
  const url = () => `${location.origin}/${rating.login}`;
  const text = s === null ? 'My GitHub case got dismissed in pixel court' : `The pixel court gave my GitHub ${s.toFixed(1)}/10. Rank: ${rating.rank}`;
  const copy = async () => { try { await navigator.clipboard.writeText(url()); setCopied('Link copied'); } catch { setCopied(url()); } };

  return (
    <main className={`verdict s${stage}`}>
      <div className={`scene ${stage === 1 || stage === 3 ? 'shake' : ''}`}>
        <Courtroom mood={mood} hit={run} slamming={stage === 1} />
        {stage >= 3 && s !== null && s >= 6.5 && <div className="confetti" aria-hidden>{Array.from({ length: 36 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i * 53) % 700}ms`, background: ['#ffe14d', '#ff5fae', '#7df0ff', '#d8ff4f'][i % 4] }} />)}</div>}
      </div>

      <section className="panel score">
        <div className="who"><img src={rating.avatar} alt="" width="72" height="72" /><div><h1>@{rating.login}</h1>{rating.name && <p>{rating.name}</p>}</div></div>
        <div className="big" aria-hidden>{s === null ? '--' : shown.toFixed(1)}<small>/10</small></div>
        <div className="rank">{stage >= 3 && <><strong className="stamp">{rating.rank}</strong><p>{rating.line}</p></>}</div>
        <p className="sr" role="status">{stage >= 3 ? (s === null ? 'No score given' : `Score ${s} out of 10, ${rating.rank}`) : ''}</p>
        <div className="actions">
          {stage < LAST ? <button className="btn quiet" onClick={() => { clearTimeout(timer.current); setStage(LAST); }}>Skip</button> : <>
            <a className="btn" href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url())}`} target="_blank" rel="noreferrer">Post on X</a>
            <button className="btn quiet" onClick={copy}>Copy link</button>
            <a className="btn quiet" href={`/api/card/${rating.login}`} download={`${rating.login}-verdict.png`}>Save card</a>
            <button className="btn quiet" onClick={replay}>Replay</button>
          </>}
          <span role="status">{copied}</span>
        </div>
      </section>

      {stage >= 4 && <>
        <section className="panel">
          <h2>The scorecard</h2>
          <ul className="cats">{rating.categories.map((c, i) => (
            <li key={c.id}>
              <div className="cat"><h3>{c.label}{c.estimate && <span className="tag">estimate</span>}</h3><Bar value={c.score} max={c.max} on={stage >= 4} delay={i * 260} /><b>{c.score}<small>/{c.max}</small></b></div>
              {stage >= LAST && <ul className="notes">{c.good.map((t) => <li key={t.text} className="good"><Line n={t} /></li>)}{c.bad.map((t) => <li key={t.text} className="bad"><Line n={t} /></li>)}</ul>}
            </li>
          ))}</ul>
        </section>
      </>}

      {stage >= LAST && <>
        {s !== null && <section className="panel">
          <h2>Player stats</h2>
          <ul className="trio">{rating.extra.map((x) => <li key={x.id}><h3>{x.label}</h3><b>{x.score.toFixed(1)}</b><p>{x.about}</p></li>)}</ul>
          <div className="meta"><p>Class: {rating.role}</p><p>Confidence: {rating.confidence.level}</p></div>
          <p className="fine">{rating.confidence.why}{rating.growth && ` ${rating.growth}`}</p>
        </section>}
        {rating.fixes.length > 0 && <section className="panel gold">
          <h2>How to level up</h2>
          <ol className="fixes">{rating.fixes.map((f) => <li key={f.text}><b>+{f.gain.toFixed(1)}</b><span>{f.text}</span></li>)}</ol>
          <p className="fine">Gains are estimates.</p>
        </section>}
        <section className="panel">
          <h2>Exhibit A: the heatmap</h2>
          <Heatmap days={rating.days} />
          <p className="fine">Only active weeks count. A thousand commits in one day is still one day.{rating.topRepos.length > 0 && ` Repos inspected: ${rating.topRepos.join(', ')}.`} Judged {new Date(rating.judgedAt).toLocaleString()}; refreshed after 24 hours.</p>
        </section>
        {rating.flags.length > 0 && <section className="panel">
          <h2>Worth a second look</h2>
          <ul className="flags">{rating.flags.map((f) => <li key={f.text}><Line n={f} /></li>)}</ul>
          <p className="fine">These are patterns, not accusations. They never lower the score, only the confidence.</p>
        </section>}
        <section className="panel"><Search label="Who’s next?" /></section>
      </>}
    </main>
  );
}
