'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { cleanUsername } from '@/lib/username';

const SAMPLES = ['torvalds', 'sindresorhus', 'shadcn'];

export default function Search({ label = 'GitHub username', autoFocus = false, samples = false }: { label?: string; samples?: boolean; autoFocus?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [bad, setBad] = useState(false);
  return (
    <form className="search" onSubmit={(e) => {
      e.preventDefault();
      const u = cleanUsername(value);
      setBad(!u);
      if (u) router.push(`/${u}`);
    }}>
      <label htmlFor="username">{label}</label>
      <div className="field">
        <span aria-hidden>github.com/</span>
        <input id="username" value={value} onChange={(e) => { setValue(e.target.value); setBad(false); }} placeholder="octocat" autoFocus={autoFocus} autoComplete="off" autoCapitalize="none" autoCorrect="off" enterKeyHint="go" spellCheck={false} aria-invalid={bad} aria-describedby="username-error" />
        <button className="btn primary">Get judged</button>
      </div>
      <p id="username-error" className="err" role="alert">{bad ? 'That doesn’t look like a GitHub username. Use letters, numbers and single dashes.' : ''}</p>
      {samples && <p className="samples"><span>Try</span>{SAMPLES.map((u) => <button type="button" key={u} onClick={() => { setValue(u); setBad(false); router.push(`/${u}`); }}>{u}</button>)}</p>}
    </form>
  );
}
