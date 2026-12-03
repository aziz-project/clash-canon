import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CircleAlert, RotateCcw, Sparkles, Swords } from 'lucide-react';
import FighterCard from './components/FighterCard.jsx';
import BattleCenter from './components/BattleCenter.jsx';

const emptyFighters = () => ({
  left: { file: null, preview: '', name: '' },
  right: { file: null, preview: '', name: '' },
});

export default function App() {
  const [fighters, setFighters] = useState(emptyFighters);
  const [status, setStatus] = useState('idle');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [aiReady, setAiReady] = useState(null);
  const fightersRef = useRef(fighters);
  const arenaRef = useRef(null);
  fightersRef.current = fighters;

  useEffect(() => {
    fetch('/api/health')
      .then((response) => response.json())
      .then((data) => setAiReady(Boolean(data.aiConfigured)))
      .catch(() => setAiReady(false));

    return () => {
      Object.values(fightersRef.current).forEach((fighter) => {
        if (fighter.preview) URL.revokeObjectURL(fighter.preview);
      });
    };
  }, []);

  function clearResult() {
    if (status === 'result') {
      setStatus('idle');
      setResult(null);
    }
    setError('');
  }

  function setFile(side, file) {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Выберите изображение в формате JPG, PNG или WEBP.');
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      setError('Изображение слишком большое. Максимальный размер — 6 МБ.');
      return;
    }

    clearResult();
    setFighters((current) => {
      if (current[side].preview) URL.revokeObjectURL(current[side].preview);
      return {
        ...current,
        [side]: { ...current[side], file, preview: URL.createObjectURL(file) },
      };
    });
  }

  function setName(side, name) {
    clearResult();
    setFighters((current) => ({
      ...current,
      [side]: { ...current[side], name },
    }));
  }

  function removeFile(side) {
    clearResult();
    setFighters((current) => {
      if (current[side].preview) URL.revokeObjectURL(current[side].preview);
      return {
        ...current,
        [side]: { ...current[side], file: null, preview: '' },
      };
    });
  }

  function resetBattle() {
    Object.values(fighters).forEach((fighter) => {
      if (fighter.preview) URL.revokeObjectURL(fighter.preview);
    });
    setFighters(emptyFighters());
    setResult(null);
    setError('');
    setStatus('idle');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function startBattle() {
    if (!fighters.left.file || !fighters.right.file || status === 'loading') return;

    setStatus('loading');
    setError('');
    setResult(null);

    const body = new FormData();
    body.append('leftImage', fighters.left.file);
    body.append('rightImage', fighters.right.file);
    body.append('leftName', fighters.left.name);
    body.append('rightName', fighters.right.name);

    try {
      const response = await fetch('/api/battle', { method: 'POST', body });
      const data = await response.json().catch(() => ({
        error: 'Сервер вернул нечитаемый ответ. Попробуйте ещё раз.',
      }));

      if (!response.ok) throw new Error(data.error || 'Не удалось провести анализ.');

      setResult(data);
      setStatus('result');
      window.setTimeout(() => {
        if (window.innerWidth < 1000) {
          arenaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 100);
    } catch (requestError) {
      setStatus('idle');
      setError(requestError.message === 'Failed to fetch'
        ? 'Нет связи с сервером. Убедитесь, что backend запущен.'
        : requestError.message);
    }
  }

  const bothReady = fighters.left.file && fighters.right.file;

  return (
    <div className="app-shell">
      <div className="background-grid" aria-hidden="true" />
      <div className="ambient-glow ambient-glow--left" aria-hidden="true" />
      <div className="ambient-glow ambient-glow--right" aria-hidden="true" />
      <div className="ambient-word" aria-hidden="true">CANON</div>

      <header className="site-header">
        <a className="brand" href="#" onClick={(event) => { event.preventDefault(); resetBattle(); }}>
          <span className="brand-mark"><Swords size={22} /></span>
          <span className="brand-name">CLASH<span>//</span>CANON</span>
          <small>CHARACTER BATTLE INTELLIGENCE</small>
          <span className="visually-hidden">— на главную</span>
        </a>
        <div className={`system-status ${aiReady ? 'is-online' : ''}`}>
          <span className="status-dot" />
          <div>
            <strong>{aiReady === null ? 'ПРОВЕРКА ЯДРА' : aiReady ? 'AI CORE ONLINE' : 'НУЖЕН API KEY'}</strong>
            <small>{aiReady ? 'VISION + WEB SEARCH' : 'CANON RESEARCH SYSTEM'}</small>
          </div>
        </div>
      </header>

      <main>
        <section className="hero">
          <div className="hero-kicker"><span>01</span> ЗАГРУЗИ ПРОТИВНИКОВ <i /></div>
          <h1>КТО <span>СИЛЬНЕЕ?</span></h1>
          <p>Два образа. Один канонный вердикт.<br />Никаких догадок — только способности, факты и источники.</p>
          <div className="hero-index" aria-hidden="true">/ / /</div>
        </section>

        <section className={`arena arena--${status} ${bothReady ? 'has-fighters' : ''}`} ref={arenaRef} aria-label="Арена персонажей">
          <div className="arena-corner arena-corner--tl" aria-hidden="true" />
          <div className="arena-corner arena-corner--br" aria-hidden="true" />
          <div className="arena-energy" aria-hidden="true"><span /></div>
          <div className="arena-statusbar">
            <span className="arena-mode"><i /> {status === 'loading' ? 'RESEARCH IN PROGRESS' : status === 'result' ? 'VERDICT CONFIRMED' : 'BATTLE PROTOCOL // READY'}</span>
            <div className="arena-steps" aria-label="Этапы анализа">
              <span className={bothReady ? 'is-done' : 'is-active'}><b>01</b> БОЙЦЫ</span>
              <i />
              <span className={status === 'result' ? 'is-done' : status === 'loading' ? 'is-active' : ''}><b>02</b> КАНОН</span>
              <i />
              <span className={status === 'result' ? 'is-active' : ''}><b>03</b> ВЕРДИКТ</span>
            </div>
            <span className="arena-protocol">VISION + RESEARCH</span>
          </div>
          <FighterCard side="left" fighter={fighters.left} result={result} status={status} onFile={setFile} onName={setName} onRemove={removeFile} />
          <BattleCenter status={status} result={result} />
          <FighterCard side="right" fighter={fighters.right} result={result} status={status} onFile={setFile} onName={setName} onRemove={removeFile} />
        </section>

        <div className="battle-controls">
          {status === 'result' ? (
            <button type="button" className="battle-button battle-button--reset" onClick={resetBattle}>
              <RotateCcw size={19} />
              <span>НОВЫЙ БОЙ<small>ВЫБРАТЬ ДРУГИХ ПЕРСОНАЖЕЙ</small></span>
              <ArrowUpRight size={20} />
            </button>
          ) : (
            <button
              type="button"
              className="battle-button"
              disabled={!bothReady || status === 'loading'}
              onClick={startBattle}
            >
              <Sparkles size={19} />
              <span>
                {status === 'loading' ? 'АНАЛИЗ ИДЁТ…' : 'НАЧАТЬ БИТВУ'}
                <small>{status === 'loading' ? 'НЕ ЗАКРЫВАЙТЕ СТРАНИЦУ' : bothReady ? 'VISION + CANON + WEB SEARCH' : 'СНАЧАЛА ДОБАВЬ ОБОИХ БОЙЦОВ'}</small>
              </span>
              <ArrowUpRight size={20} />
            </button>
          )}
          {error && <div className="error-message" role="alert"><CircleAlert size={18} /><span>{error}</span></div>}
        </div>
      </main>

      <footer className="site-footer">
        <span>CANON OVER HYPE™</span>
        <p>Оценка по найденным источникам. Исход кроссоверной битвы — аргументированный сценарий, а не официальный факт.</p>
        <span>BUILD // 001</span>
      </footer>
    </div>
  );
}
