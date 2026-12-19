import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import portrait from '../hero.JPG';
import { EMAIL, EXPERIENCE, LINKS, RECOGNITION } from '../content';

export default function CvDrawer({ open, onClose, onCopy, copied }) {
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const root = document.documentElement;
    const gap = window.innerWidth - root.clientWidth;
    root.style.setProperty('--scroll-lock', `${gap}px`);
    root.classList.add('cv-lock');
    closeRef.current?.focus();

    const onKey = (event) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !panelRef.current) return;
      const nodes = panelRef.current.querySelectorAll('button, a[href]');
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      root.classList.remove('cv-lock');
      if (previous && previous.focus) previous.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <>
      <div className="cv-backdrop" onClick={onClose} />
      <aside
        ref={panelRef}
        className="cv-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cv-title"
      >
        <div className="cv-toolbar">
          <button ref={closeRef} type="button" className="cv-close" onClick={onClose}>
            Close
          </button>
        </div>

        <header className="cv-id">
          <img src={portrait} alt="Maanya Chugh" className="cv-portrait" width="923" height="1200" />
          <div>
            <h2 id="cv-title">Maanya Chugh</h2>
            <p>
              Software Developer at Tesla working on AI inference, evals, and RSI. Human-Centered Data Science at UT Austin (4.0 GPA, Winter 2027).
            </p>
          </div>
        </header>

        <section className="cv-block">
          <h3>Experience</h3>
          <div className="cv-list">
            {EXPERIENCE.map((job) => (
              <article key={`${job.org}-${job.when}`} className="cv-job">
                <div className="cv-job-top">
                  <strong>{job.org}</strong>
                  <span>{job.when}</span>
                </div>
                <p className="cv-role">{job.role}</p>
                <p>{job.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="cv-block">
          <h3>Education</h3>
          <p className="cv-edu">
            University of Texas at Austin — B.S. Information Technology (Honors) · Human-Centered Data Science · 4.0 GPA · Winter 2027
          </p>
        </section>

        <section className="cv-block">
          <h3>Recognition</h3>
          <ul className="cv-honors">
            {RECOGNITION.map((item) => (
              <li key={item.name}>
                <strong>{item.name}</strong>
                {item.detail ? <span>{item.detail}</span> : null}
              </li>
            ))}
          </ul>
        </section>

        <footer className="cv-foot">
          <button type="button" data-burst className="copy-link" onClick={onCopy}>
            {copied ? 'Copied' : EMAIL}
          </button>
          <div className="cv-social">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
                {link.label} ↗
              </a>
            ))}
          </div>
        </footer>
      </aside>
    </>,
    document.body
  );
}
