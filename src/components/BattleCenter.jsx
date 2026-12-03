import { useEffect, useState } from 'react';
import {
  Brain,
  Check,
  ExternalLink,
  Gauge,
  Search,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  WandSparkles,
  Zap,
} from 'lucide-react';

const stats = [
  { key: 'power', label: 'СИЛА', icon: Zap },
  { key: 'speed', label: 'СКОРОСТЬ', icon: Gauge },
  { key: 'magic', label: 'МАГИЯ', icon: WandSparkles },
  { key: 'durability', label: 'ЗАЩИТА', icon: Shield },
  { key: 'intelligence', label: 'БОЕВОЙ IQ', icon: Brain },
  { key: 'abilities', label: 'СПОСОБНОСТИ', icon: Sparkles },
];

const loadingStages = [
  { title: 'Распознаю бойцов', code: 'VISION ID' },
  { title: 'Ищу первоисточники', code: 'WEB SEARCH' },
  { title: 'Сверяю канон', code: 'CANON CHECK' },
  { title: 'Рассчитываю исход', code: 'BATTLE LOGIC' },
];

function LoadingSequence() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrent((value) => Math.min(value + 1, loadingStages.length - 1));
    }, 4200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="loading-sequence" aria-live="polite">
      <div className="loading-orbit">
        <Search size={28} />
        <span /><span /><span />
      </div>
      <span className="center-eyebrow">CANON ENGINE / ACTIVE</span>
      <h2>АНАЛИЗ БИТВЫ</h2>
      <div className="loading-stages">
        {loadingStages.map((stage, index) => (
          <div className={`loading-stage ${index === current ? 'is-active' : ''} ${index < current ? 'is-done' : ''}`} key={stage.code}>
            <span className="stage-state">{index < current ? <Check size={13} /> : `0${index + 1}`}</span>
            <strong>{stage.title}</strong>
            <small>{stage.code}</small>
          </div>
        ))}
      </div>
      <p className="loading-note">Это может занять до минуты — ИИ проверяет источники, а не выдумывает ответ.</p>
    </div>
  );
}

function StatRow({ definition, leftValue, rightValue }) {
  const Icon = definition.icon;
  return (
    <div className="stat-row">
      <div className="stat-heading">
        <span className={`stat-value stat-value--left ${leftValue > rightValue ? 'is-leading' : ''}`}>{leftValue}</span>
        <span className="stat-label"><Icon size={13} /> {definition.label}</span>
        <span className={`stat-value stat-value--right ${rightValue > leftValue ? 'is-leading' : ''}`}>{rightValue}</span>
      </div>
      <div className="stat-meters">
        <div className="stat-meter stat-meter--left"><span style={{ width: `${leftValue}%` }} /></div>
        <i />
        <div className="stat-meter stat-meter--right"><span style={{ width: `${rightValue}%` }} /></div>
      </div>
    </div>
  );
}

function ResultPanel({ result }) {
  const winner = result.winner === 'draw' ? null : result[result.winner];

  return (
    <div className="result-panel">
      <div className={`result-winner result-winner--${result.winner}`}>
        <span className="winner-icon">{winner ? <Trophy size={20} /> : <Swords size={20} />}</span>
        <div>
          <span>{winner ? 'ПОБЕЖДАЕТ' : 'РАВНЫЕ ШАНСЫ'}</span>
          <h2>{winner?.name || 'НИЧЬЯ'}</h2>
        </div>
      </div>

      <div className="stats-heading">
        <span>СРАВНЕНИЕ ПО КАНОНУ</span>
        <small>0 — 100 / ОТНОСИТЕЛЬНО ПАРЫ</small>
      </div>

      <div className="stats-list">
        {stats.map((definition) => (
          <StatRow
            key={definition.key}
            definition={definition}
            leftValue={result.left.stats[definition.key]}
            rightValue={result.right.stats[definition.key]}
          />
        ))}
      </div>

      <p className="verdict">{result.verdict}</p>

      <div className="sources">
        <div className="sources-title"><Search size={13} /> ИСТОЧНИКИ КАНОНА</div>
        <div className="source-links">
          {result.sources.map((source, index) => (
            <a href={source.url} target="_blank" rel="noreferrer" key={source.url} title={source.title}>
              <span>{String(index + 1).padStart(2, '0')}</span>
              {source.title}
              <ExternalLink size={12} />
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function BattleCenter({ status, result }) {
  if (status === 'loading') return <section className="battle-center"><LoadingSequence /></section>;
  if (status === 'result' && result) return <section className="battle-center battle-center--result"><ResultPanel result={result} /></section>;

  return (
    <section className="battle-center battle-center--idle" aria-label="Противостояние">
      <div className="vs-visual">
        <div className="vs-orbit vs-orbit--outer" />
        <div className="vs-orbit vs-orbit--inner" />
        <span className="vs-cross vs-cross--left" />
        <span className="vs-cross vs-cross--right" />
        <div className="vs-core"><Swords size={26} /><strong>VS</strong><small>CANON BATTLE</small></div>
      </div>
      <div className="idle-caption"><span /> ЗДЕСЬ ПОЯВИТСЯ ВЕРДИКТ <span /></div>
    </section>
  );
}
