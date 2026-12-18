import CM from '../core/index.js';
import { Rich } from './Rich.jsx';
import { useApp } from '../AppContext.js';

const P = CM.text.pick;

export function signName(id, age) {
  const s = CM.signs[id];
  return s ? P(s.name, age) : id;
}

// 中高生むけは、サインや場面の色を、ごはんの画面と同じ色（青・黄）にそろえる
const SENIOR_COLORS = ['var(--c-main)', 'var(--c-happy)'];
export function tone(color, age) {
  if (!color) return color;
  if (age !== 'senior') return color;
  let h = 0;
  for (const ch of String(color)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SENIOR_COLORS[h % SENIOR_COLORS.length];
}

export function tint(color, age) {
  return color ? 'color-mix(in srgb, ' + tone(color, age) + ' 38%, var(--mixbase, white))' : '#EDE6DA';
}

// 見つけたサインの小さなラベル
export function SignChip({ id }) {
  const { age } = useApp();
  const s = CM.signs[id] || {};
  return (
    <span className="sign-chip" style={{ '--c': tone(s.color || '#D3BCE8', age) }}>
      {s.icon || '🔎'} <Rich v={signName(id, age)} age={age} />
    </span>
  );
}

// 相棒が話す吹き出し
export function BuddySay({ children }) {
  const b = CM.buddy();
  return (
    <div className="buddy">
      <div className="buddy-face">
        {b.image
          ? <img className="buddy-img" src={b.image} alt="" />
          : <span className="buddy-emoji" aria-hidden="true">{b.emoji}</span>}
        <span className="buddy-name">{b.name}</span>
      </div>
      <div className="bubble">{children}</div>
    </div>
  );
}

// 年齢に合わない新しいテーマのサインは、図鑑や数に出さない
export function visibleSigns(age) {
  return Object.keys(CM.signs).filter(function (id) {
    const sc = CM.scenarios['q-' + id.slice(2)];
    return !(id.indexOf('t-') === 0 && sc && sc.ages.indexOf(age) < 0);
  });
}
