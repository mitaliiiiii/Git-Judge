'use client';
import Link from 'next/link';

/** Next.js ignores a click when the address already ends in #scoring, so on the home page this link scrolls by itself. */
export default function ScoringLink() {
  return (
    <Link href="/#scoring" onClick={(e) => {
      const to = document.getElementById('scoring');
      if (!to || e.metaKey || e.ctrlKey || e.shiftKey) return; // from a report, Next.js opens the home page first
      e.preventDefault();
      history.replaceState(history.state, '', '/#scoring');
      to.scrollIntoView();
    }}>How it scores</Link>
  );
}
