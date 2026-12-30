'use client';
import { useEffect, useState } from 'react';
import Toggle from './Toggle';

function night() { const t = document.documentElement.dataset.theme; return t ? t === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches; }

/** Follows the device until someone flips it, then remembers their choice. */
export default function Theme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const sync = () => setDark(night()), mq = matchMedia('(prefers-color-scheme: dark)');
    sync(); mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return <Toggle on={dark} label="Night mode" onChange={(on) => {
    setDark(on); document.documentElement.dataset.theme = on ? 'dark' : 'light';
    try { localStorage.setItem('theme', on ? 'dark' : 'light'); } catch { /* private window */ }
  }}><i className={dark ? 'moon' : 'sun'} /></Toggle>;
}
