import { Fragment } from 'react';
import CM from '../core/index.js';

// 漢字《かんじ》 と書いた文字を、ふりがな（<ruby>）にして表示する
const RUBY = /([一-鿿々〆ヶ]+)《([^》]+)》/g;

function withRuby(line, keyBase) {
  const out = [];
  let last = 0;
  let m;
  RUBY.lastIndex = 0;
  while ((m = RUBY.exec(line))) {
    if (m.index > last) out.push(line.slice(last, m.index));
    out.push(<ruby key={keyBase + '-' + m.index}>{m[1]}<rt>{m[2]}</rt></ruby>);
    last = m.index + m[0].length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

// v: 文字、または { junior, senior }
export function Rich({ v, age }) {
  const text = String(CM.text.pick(v, age));
  return text.split('\n').map((line, i) => (
    <Fragment key={i}>{i > 0 && <br />}{withRuby(line, i)}</Fragment>
  ));
}

// ふりがな記号をはずした、ふつうの文字（confirm など用）
export const plain = (s) => String(s).replace(/《[^》]*》/g, '');
