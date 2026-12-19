import './App.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Analytics } from '@vercel/analytics/react';
import { initGoogleAnalytics, trackSectionView } from './analytics';
import { createResonance } from './utils/resonanceAudio';
import ObsidianSurface from './components/ObsidianSurface';
import CvDrawer from './components/CvDrawer';
import { EMAIL, INTRO, LINKS, RECOGNITION, WORK } from './content';

const INTRO_WORDS = INTRO.split(' ');

function scrollToId(event, id) {
  event.preventDefault();
  const node = document.getElementById(id);
  if (!node) return;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  node.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

async function writeClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.left = '-9999px';
  document.body.appendChild(area);
  area.select();
  document.execCommand('copy');
  document.body.removeChild(area);
}

function IntroStatement() {
  const sectionRef = useRef(null);
  const wordRefs = useRef([]);

  useEffect(() => {
    const section = sectionRef.current;
    const words = wordRefs.current.filter(Boolean);
    if (!section || words.length === 0) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

    const paint = () => {
      if (reduce.matches) {
        words.forEach((node) => {
          node.style.color = '#ffffff';
        });
        return;
      }
      const rect = section.getBoundingClientRect();
      const view = window.innerHeight || 1;
      const total = view + rect.height;
      const progress = Math.min(1, Math.max(0, (view - rect.top) / total));
      const count = words.length;
      words.forEach((node, index) => {
        const start = index / (count + 0.35);
        const end = start + 1 / (count * 0.72);
        const tone = Math.min(1, Math.max(0, (progress - start) / (end - start)));
        node.style.color = `rgba(255,255,255,${(0.16 + tone * 0.84).toFixed(3)})`;
      });
    };

    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paint);
    };
    paint();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    if (reduce.addEventListener) reduce.addEventListener('change', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (reduce.removeEventListener) reduce.removeEventListener('change', onScroll);
    };
  }, []);

  return (
    <section id="intro" className="intro" ref={sectionRef} aria-label="Introduction">
      <p>
        {INTRO_WORDS.map((word, index) => (
          <span
            key={`${word}-${index}`}
            className="intro-word"
            ref={(node) => {
              wordRefs.current[index] = node;
            }}
          >
            {word}
            {index < INTRO_WORDS.length - 1 ? ' ' : ''}
          </span>
        ))}
      </p>
    </section>
  );
}

function App() {
  const surfaceRef = useRef(null);
  const audioRef = useRef(null);
  const copiedTimer = useRef(0);
  const [cvOpen, setCvOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [gridOn, setGridOn] = useState(false);
  const [copied, setCopied] = useState(null);

  const openCv = useCallback(() => setCvOpen(true), []);
  const closeCv = useCallback(() => setCvOpen(false), []);

  useEffect(() => {
    initGoogleAnalytics();
    const audio = createResonance();
    audioRef.current = audio;
    let live = true;
    const reveal = () => {
      if (live) document.documentElement.classList.add('type-ready');
    };
    const timer = window.setTimeout(reveal, 900);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(reveal);
    else reveal();
    return () => {
      live = false;
      window.clearTimeout(timer);
      window.clearTimeout(copiedTimer.current);
      audio.dispose();
    };
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) trackSectionView(entry.target.id);
        });
      },
      { threshold: 0.45 }
    );
    ['intro', 'work', 'about', 'contact'].forEach((id) => {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKey = (event) => {
      if (event.altKey && (event.key === 'g' || event.key === 'G')) {
        event.preventDefault();
        setGridOn((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const markCopied = (id) => {
    setCopied(id);
    window.clearTimeout(copiedTimer.current);
    copiedTimer.current = window.setTimeout(() => setCopied(null), 1600);
  };

  const copyEmail = async (id, event) => {
    if (event) surfaceRef.current?.pulseBurst(event.clientX, event.clientY);
    try {
      await writeClipboard(EMAIL);
      markCopied(id);
    } catch (error) {
      if (error) window.location.href = `mailto:${EMAIL}`;
    }
  };

  const ripplePanel = (event) => {
    if (!window.matchMedia('(hover: hover)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    surfaceRef.current?.pulseAt(rect.left + rect.width / 2, rect.top + rect.height / 2, 0.45, true);
  };

  const toggleSound = async () => {
    const next = !soundOn;
    setSoundOn(next);
    await audioRef.current?.setEnabled(next);
  };

  return (
    <div className="res">
      <a className="skip" href="#contact">Skip to contact</a>
      <ObsidianSurface ref={surfaceRef} onRipple={(x, y) => audioRef.current?.chime(x, y)} />
      <div className={gridOn ? 'swiss on' : 'swiss'} aria-hidden="true">
        {Array.from({ length: 12 }, (_, index) => (
          <span key={index} />
        ))}
      </div>

      <header className="topbar">
        <div className="brand">
          <button type="button" className="monogram" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            M–C
          </button>
          <span className="loc">SF / NY</span>
        </div>
        <nav className="nav" aria-label="Primary">
          <a href="#work" onClick={(event) => scrollToId(event, 'work')}>Work</a>
          <a href="#about" onClick={(event) => scrollToId(event, 'about')}>About</a>
          <button type="button" onClick={openCv} aria-expanded={cvOpen}>CV</button>
          <a href="/Maanya_Chugh_Resume.pdf" target="_blank" rel="noopener noreferrer">Resume ↗</a>
          <button
            type="button"
            className={soundOn ? 'sound on' : 'sound'}
            aria-pressed={soundOn}
            onClick={toggleSound}
          >
            {soundOn ? 'Sound: On' : 'Sound: Off'}
          </button>
        </nav>
      </header>

      <main className="res-main">
        <section className="hero" aria-labelledby="name">
          <div className="hero-stage">
            <h1 id="name" className="wordmark">
              <span className="mask"><span className="line">Maanya</span></span>
              <span className="mask"><span className="line d2">Chugh</span></span>
            </h1>
          </div>
          <div className="hero-bar">
            <div className="hero-role">
              <p>Software Developer at Tesla</p>
              <p className="muted">Aug – April · AI inference, evals, RSI</p>
            </div>
            <div className="hero-center">
              <button type="button" className="pill" onClick={openCv}>CV</button>
              <button type="button" className="copy-link" data-burst onClick={(event) => copyEmail('hero', event)}>
                {copied === 'hero' ? 'Copied' : EMAIL}
              </button>
            </div>
            <p className="hero-hint">
              <span>Click anywhere</span>
              <span aria-hidden="true"> · </span>
              <a href="#intro" onClick={(event) => scrollToId(event, 'intro')}>Scroll ↓</a>
            </p>
          </div>
        </section>

        <IntroStatement />

        <section id="work" className="band">
          <div className="band-head">
            <p className="kicker">Work</p>
            <button type="button" className="text-link" onClick={openCv}>Full CV ↗</button>
          </div>
          <div className="work-grid">
            {WORK.map((item) => (
              <article key={item.n} className="panel" onMouseEnter={ripplePanel}>
                <div className="panel-meta">
                  <span>{item.n}</span>
                  <span>{item.when}</span>
                </div>
                <h2>{item.org}</h2>
                <p className="panel-role">{item.role}</p>
                <p className="panel-copy">{item.text}</p>
                {item.href ? (
                  <a className="panel-action" href={item.href} target="_blank" rel="noopener noreferrer">
                    {item.actionLabel} ↗
                  </a>
                ) : (
                  <button type="button" className="panel-action" onClick={openCv}>
                    Details in CV →
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>

        <section id="about" className="about">
          <p className="kicker about-kicker">About</p>
          <div className="about-body">
            <p>
              I’m a software developer at <button type="button" className="text-link" onClick={openCv}>Tesla</button> working on AI inference, evals, and RSI. Before that I interned at <button type="button" className="text-link" onClick={openCv}>Tesla</button> as an AI Engineer PM and at <button type="button" className="text-link" onClick={openCv}>Bank of America</button> in software engineering.
            </p>
            <p>
              I study Human-Centered Data Science at UT Austin (B.S. IT Honors, 4.0 GPA), do multimodal AI research at <button type="button" className="text-link" onClick={openCv}>GiSense Lab</button>, started <a href="https://www.hookemhacks.com" target="_blank" rel="noopener noreferrer">Hook ’Em Hacks</a>, and spent a semester in Copenhagen as a UT Global Ambassador.
            </p>
            <div className="about-split">
              <div>
                <p className="kicker">Recognition</p>
                <ul>
                  {RECOGNITION.map((item) => (
                    <li key={item.name}>{item.name}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="kicker">Links</p>
                <ul>
                  {LINKS.map((link) => (
                    <li key={link.href}>
                      <a href={link.href} target="_blank" rel="noopener noreferrer">{link.label} ↗</a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section id="contact" className="cta">
          <p className="kicker">Contact</p>
          <button type="button" className="say" data-burst onClick={(event) => copyEmail('say', event)}>
            {copied === 'say' ? 'Copied ✓' : 'Say hi.'}
          </button>
          <footer className="colophon">
            <button type="button" className="copy-link" data-burst onClick={(event) => copyEmail('foot', event)}>
              {copied === 'foot' ? 'Copied' : EMAIL}
            </button>
            <span>SF / NY · © 2026 Maanya Chugh</span>
          </footer>
        </section>
      </main>

      <p className="sr" role="status">{copied ? `Copied ${EMAIL}` : ''}</p>
      <CvDrawer
        open={cvOpen}
        onClose={closeCv}
        copied={copied === 'drawer'}
        onCopy={(event) => copyEmail('drawer', event)}
      />
      <Analytics />
    </div>
  );
}

export default App;
