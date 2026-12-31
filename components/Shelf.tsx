'use client';
import { useRef, useState } from 'react';
import type { Model } from './engine';
import Voxel, { type Toy } from './Voxel';

const RULES: [Model, string, number, string][] = [
  ['projects', 'Project quality', 25, 'Your best four original repos, with a boost for pinned ones: README, structure, demos, docs, releases and tests.'],
  ['practices', 'Engineering practices', 20, 'Clear commits, pull requests, reviews, issues, CI and code quality.'],
  ['outside', 'External validation', 15, 'Real changes merged into other people’s projects. Typo fixes count far less.'],
  ['consistency', 'Consistency', 15, 'Weeks and months you showed up, and projects you kept alive.'],
  ['depth', 'Technical depth', 15, 'Signs of algorithms, architecture, databases, APIs, concurrency and security.'],
  ['profile', 'Profile quality', 5, 'Bio, links, pinned repos and a profile README.'],
  ['testing', 'Testing and reliability', 5, 'Tests, CI that runs them, error handling and releases.'],
];

/** One toy that falls apart and rebuilds itself as whichever category is picked. */
export default function Shelf() {
  const [at, setAt] = useState(0), toy = useRef<Toy>(null);
  return (
    <div className="shelf">
      <button className="plinth" onClick={() => toy.current?.burst?.(1.2)} aria-label="Knock the model apart"><Voxel model={RULES[at][0]} drag ref={toy} pad={0.45} /></button>
      <ul>{RULES.map(([id, name, pts, why], i) => (
        <li key={id} className={i === at ? 'on' : ''}>
          <button aria-expanded={i === at} onClick={() => (i === at ? toy.current?.burst?.() : setAt(i))}><b>{pts}</b><span>{name}</span></button>
          <div className="why"><p>{why}</p></div>
        </li>
      ))}</ul>
    </div>
  );
}
