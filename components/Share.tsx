'use client';
import { useEffect, useRef, useState } from 'react';
import type { Rating } from '@/lib/types';
import { Mesh } from './Judge';
import { tilt } from './motion';

/** The date makes X fetch a new preview image for each new verdict instead of reusing an old one. */
const day = (r: Rating) => r.judgedAt.slice(0, 10);
export const cardPath = (r: Rating) => `/api/card/${r.login}?on=${day(r)}`;

// No "@" in any of these: on X it would tag whoever owns that name there.
const TONES: { id: string; label: string; write: (r: Rating, score: string) => string }[] = [
  { id: 'verdict', label: 'The verdict', write: (r, s) => `The pixel court judged ${r.login}'s GitHub: ${s}/10, ${r.rank}\n\n${r.extra.map((x) => `${x.label} ${x.score.toFixed(1)}`).join(' | ')}\n\nWho's next?` },
  { id: 'mine', label: 'It’s my GitHub', write: (r, s) => `An owl in a wig read my GitHub and gave me ${s}/10.\n\nRank: ${r.rank}. I have no further questions.\n\nGet yours judged:` },
  { id: 'dare', label: 'Dare a friend', write: (r, s) => `${s}/10 on GitHub, according to an owl with a gavel.\n\nBeat that. Drop your score below:` },
];
const dismissed = (r: Rating) => `The pixel court dismissed ${r.login}'s GitHub case: not enough public evidence.`;
const draft = (r: Rating, tone = TONES[0]) => (r.score === null ? dismissed(r) : tone.write(r, r.score.toFixed(1)));

export const XLogo = () => <svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor" aria-hidden><path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.68l7.73-8.84L1.25 2.25h6.83l4.71 6.23zm-1.16 17.52h1.83L7.08 4.13H5.12z" /></svg>;

export function PostButton({ rating, text }: { rating: Rating; text?: string }) {
  const [origin, setOrigin] = useState('');
  useEffect(() => setOrigin(location.origin), []);
  const link = `${origin}/${rating.login}?on=${day(rating)}`;
  return <a className="btn primary" href={`https://x.com/intent/post?text=${encodeURIComponent(text ?? draft(rating))}&url=${encodeURIComponent(link)}`} target="_blank" rel="noreferrer"><XLogo />Post on X</a>;
}

export function CopyLink({ rating }: { rating: Rating }) {
  const [label, say] = useNotice('Copy link');
  return <button className="btn" onClick={async () => {
    try { await navigator.clipboard.writeText(`${location.origin}/${rating.login}?on=${day(rating)}`); say('Link copied'); } catch { say('Couldn’t copy'); }
  }}><span role="status">{label}</span></button>;
}

/** Shows a short message in place of the usual one, then goes back. */
function useNotice(usual: string): [string, (t: string) => void] {
  const [note, setNote] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return [note || usual, (t) => { clearTimeout(timer.current); setNote(t); timer.current = setTimeout(() => setNote(''), 2600); }];
}

async function picture(r: Rating): Promise<Blob> {
  const res = await fetch(cardPath(r));
  if (!res.ok) throw new Error('The card did not load');
  return res.blob();
}

/** Write the post, see the card, send it. */
export default function Share({ rating }: { rating: Rating }) {
  const [tone, setTone] = useState(TONES[0].id);
  const [text, setText] = useState(() => draft(rating));
  const [phone, setPhone] = useState(false);
  const [copyLabel, sayCopy] = useNotice('Copy image');
  const [saveLabel, saySave] = useNotice(phone ? 'Share image' : 'Save image');
  useEffect(() => setPhone(matchMedia('(pointer: coarse)').matches && !!navigator.canShare), []);
  const left = 280 - 24 - [...text].length; // X counts any link as 23 characters, plus a space

  const copy = async () => {
    try {
      // Safari only allows this when the clipboard is given the unfinished image right away.
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': picture(rating) })]);
      sayCopy('Copied. Paste it in your post');
    } catch { sayCopy('Couldn’t copy. Try saving'); }
  };
  const save = async () => {
    try {
      const file = new File([await picture(rating)], `${rating.login}-verdict.png`, { type: 'image/png' });
      // Phones can hand the picture straight to the X app; elsewhere it downloads.
      if (phone && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: `${text}\n${location.origin}/${rating.login}?on=${day(rating)}` }); return; }
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file); a.download = file.name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      saySave('Image saved');
    } catch (e) { if ((e as Error).name !== 'AbortError') saySave('Didn’t load. Try again'); }
  };

  return (
    <section className="band sharing" id="share">
      <Mesh />
      <div className="compose glass">
        <h2>Show the timeline</h2>
        {rating.score !== null && <div className="tones" role="group" aria-label="Post style" style={{ '--at': TONES.findIndex((t) => t.id === tone) } as React.CSSProperties}>{TONES.map((t) => (
          <button key={t.id} aria-pressed={tone === t.id} onClick={() => { setTone(t.id); setText(draft(rating, t)); }}>{t.label}</button>
        ))}</div>}
        <label htmlFor="post">Your post</label>
        <textarea id="post" rows={7} value={text} onChange={(e) => setText(e.target.value)} />
        <p className={left < 0 ? 'count over' : 'count'}>{left < 0 ? `${-left} characters too long for X` : `${left} characters left`}</p>
        <div className="actions"><PostButton rating={rating} text={text} /><CopyLink rating={rating} /></div>
      </div>
      <figure>
        <a className="card" {...tilt} href={cardPath(rating)} target="_blank" rel="noreferrer"><img src={cardPath(rating)} alt={`Share card for ${rating.login}`} width="1200" height="630" /></a>
        <figcaption>
          <button className="btn" onClick={copy}><span role="status">{copyLabel}</span></button>
          <button className="btn" onClick={save}><span role="status">{saveLabel}</span></button>
        </figcaption>
      </figure>
    </section>
  );
}
