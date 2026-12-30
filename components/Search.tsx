'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { cleanUsername } from '@/lib/username';

export default function Search({ label = 'GitHub username' }: { label?: string }) {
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
      <div className="row">
        <span className="field"><span aria-hidden>@</span>
          <input id="username" value={value} onChange={(e) => { setValue(e.target.value); setBad(false); }} placeholder="octocat" autoComplete="off" autoCapitalize="none" spellCheck={false} aria-invalid={bad} aria-describedby="username-error" /></span>
        <button className="btn">Judge me</button>
      </div>
      <p id="username-error" className="err" role="alert">{bad ? 'That doesn’t look like a GitHub username. Use letters, numbers and single dashes.' : ''}</p>
    </form>
  );
}
