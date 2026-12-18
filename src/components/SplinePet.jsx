import { Component, lazy, Suspense, useEffect, useRef } from 'react';

// Spline は大きいので、3D の動物をえらんだ人のときだけ読みこむ
const Spline = lazy(() => import('@splinetool/react-spline'));

// Spline 側で作ったキーの番号
//   0 通常（手をふる） / 1 空腹 / 2 汚れてる / 3 お風呂
// Spline は document の keydown を見ているので、コードから同じキーを「押した」ことにする
function pressKey(key) {
  const opts = { key, code: 'Digit' + key, bubbles: true };
  document.dispatchEvent(new KeyboardEvent('keydown', opts));
  document.dispatchEvent(new KeyboardEvent('keyup', opts));
}

// ペットの状態（CM.pet.get()）から、どのキーにするか
export function splineKeyFor(p, bathing) {
  if (bathing) return '3';
  if (p.mood === 'faint' || p.low === 'hunger') return '1';
  if (p.low === 'clean') return '2';
  return '0';
}

// 読みこみに失敗したとき（URL のまちがい・ネットなし）は、アプリを止めずに fallback（絵文字）を出す
class Guard extends Component {
  constructor(props) { super(props); this.state = { failed: false }; }
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(err) { console.warn('[SplinePet] 3D を読みこめませんでした。cm.js の spline の URL を確認してね', err); }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

// 3D のキャラ。stateKey が変わったら、そのキーを押す
export default function SplinePet(props) {
  return <Guard fallback={props.fallback}><SplineStage {...props} /></Guard>;
}

function SplineStage({ scene, stateKey, label }) {
  const loaded = useRef(false);
  const current = useRef(null);
  const wantRef = useRef(stateKey);
  wantRef.current = stateKey;

  useEffect(() => {
    if (!loaded.current || current.current === stateKey) return;
    pressKey(stateKey);
    current.current = stateKey;
  }, [stateKey]);

  function onLoad() {
    loaded.current = true;
    // 読みこみ直後は Spline の Start（手ふり）が動くので、少し待ってから今の状態にする
    setTimeout(() => {
      current.current = wantRef.current;
      if (wantRef.current !== '0') pressKey(wantRef.current);
    }, 400);
  }

  return (
    <div className="pet-stage" role="img" aria-label={label}>
      <Suspense fallback={<span className="pet-stage-loading">…</span>}>
        <Spline scene={scene} onLoad={onLoad} />
      </Suspense>
    </div>
  );
}
