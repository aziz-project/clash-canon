import { useRef, useState } from 'react';
import { ImagePlus, RefreshCw, Upload, X } from 'lucide-react';

export default function FighterCard({ side, fighter, result, status, onFile, onName, onRemove }) {
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const isLeft = side === 'left';
  const number = isLeft ? '01' : '02';
  const character = result?.[side];
  const isWinner = result?.winner === side;
  const busy = status === 'loading';

  function handleDrop(event) {
    event.preventDefault();
    setDragging(false);
    if (busy) return;
    const file = event.dataTransfer.files?.[0];
    if (file) onFile(side, file);
  }

  return (
    <article
      className={`fighter-card fighter-card--${side} ${dragging ? 'is-dragging' : ''} ${isWinner ? 'is-winner' : ''}`}
      onDragEnter={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false);
      }}
      onDrop={handleDrop}
    >
      <div className="fighter-card__topline">
        <span>БОЕЦ // {number}</span>
        <span className="fighter-card__signal" />
      </div>

      <div className={`fighter-portrait ${fighter.preview ? 'has-image' : ''}`}>
        {fighter.preview ? (
          <>
            <img src={fighter.preview} alt={character?.name || `Боец ${number}`} />
            <div className="fighter-portrait__shade" />
            {busy && <div className="scan-line" aria-hidden="true" />}
            {isWinner && <div className="winner-ribbon">ПОБЕДИТЕЛЬ</div>}
            {!busy && (
              <div className="portrait-actions">
                <button type="button" onClick={() => inputRef.current?.click()} title="Заменить изображение">
                  <RefreshCw size={14} /> <span>ЗАМЕНИТЬ</span>
                </button>
                <button type="button" className="icon-action" onClick={() => onRemove(side)} title="Удалить изображение">
                  <X size={16} />
                </button>
              </div>
            )}
          </>
        ) : (
          <button
            type="button"
            className="upload-trigger"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
          >
            <span className="upload-icon"><ImagePlus size={30} strokeWidth={1.4} /></span>
            <strong>ДОБАВЬ ОБРАЗ</strong>
            <span className="upload-copy"><Upload size={13} /> перетащи или выбери</span>
            <small>JPG · PNG · WEBP / ДО 6 МБ</small>
          </button>
        )}
        <span className="portrait-number" aria-hidden="true">{number}</span>
        <input
          ref={inputRef}
          className="visually-hidden"
          type="file"
          aria-label={`Изображение бойца ${number}`}
          accept="image/jpeg,image/png,image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onFile(side, file);
            event.target.value = '';
          }}
        />
      </div>

      <div className="fighter-identity">
        {character ? (
          <div className="identified-character">
            <span className="identity-kicker">ИДЕНТИФИЦИРОВАН</span>
            <h2>{character.name}</h2>
            <p>{character.franchise}</p>
            <span className="form-tag">{character.form}</span>
          </div>
        ) : (
          <label className="name-field">
            <span>ИМЯ <small>ЕСЛИ ОБРАЗ НЕОЧЕВИДЕН</small></span>
            <input
              type="text"
              value={fighter.name}
              maxLength={100}
              disabled={busy}
              placeholder="Необязательно"
              onChange={(event) => onName(side, event.target.value)}
            />
          </label>
        )}
      </div>
    </article>
  );
}
