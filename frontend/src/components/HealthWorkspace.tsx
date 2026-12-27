import { useEffect, useState } from 'react';
import App from './App';
import ReviewBoard from './ReviewBoard';

export default function HealthWorkspace({ workerUrl, base }: { workerUrl: string; base: string }) {
  const [review, setReview] = useState<boolean>();
  useEffect(() => {
    function route() {
      const manual = location.hash === '#review' || (!location.hash && new URLSearchParams(location.search).get('example') === 'compare');
      setReview(manual);
      if (location.hash === '#review' || location.hash === '#health') requestAnimationFrame(() => {
        const section = document.getElementById(manual ? 'review' : 'health');
        if (!section?.contains(document.activeElement)) section?.focus({ preventScroll: true });
      });
    }
    route();
    window.addEventListener('hashchange', route);
    return () => window.removeEventListener('hashchange', route);
  }, []);
  return <>
    <nav className="destinations screen" aria-label="Workspace">
      <a href="#health" aria-current={!review ? 'page' : undefined}><strong>Website Health</strong>Understand a report</a>
      <a href="#review" aria-current={review ? 'page' : undefined}><strong>Review Board</strong>Manage release tasks</a>
      <a href={base + '/projects/'}><strong>Projects ↗</strong>Track progress</a>
      <a href={base + '/sentinel/'}><strong>Sentinel ↗</strong>Monitor services</a>
    </nav>
    <div hidden={review === true} id="health" tabIndex={-1}><App workerUrl={workerUrl} /></div>
    <div hidden={review === false} id="review" tabIndex={-1}><ReviewBoard /></div>
  </>;
}
