import katex from 'katex';
import { Fragment } from 'react';

function renderMath(token: string) {
  const displayMode = token.startsWith('$$') && token.endsWith('$$') && token.length >= 4;
  const tex = displayMode ? token.slice(2, -2) : token.slice(1, -1);
  const html = katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    strict: 'ignore',
  });
  return displayMode ? (
    <span className="yc-formula" dangerouslySetInnerHTML={{ __html: html }} />
  ) : (
    <span className="yc-math" dangerouslySetInnerHTML={{ __html: html }} />
  );
}

function renderMathAndCode(text: string) {
  return text.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|`[^`]+`)/g).map((s, i) => {
    if (s.startsWith('$') && s.endsWith('$') && s.length >= 2) {
      return <Fragment key={i}>{renderMath(s)}</Fragment>;
    }
    if (s.startsWith('`')) return <code key={i}>{s.slice(1, -1)}</code>;
    return <Fragment key={i}>{s}</Fragment>;
  });
}

export function StudyInline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$\$[\s\S]*?\$\$|\$[^$\n]+\$|\*\*[^\n]+?\*\*|`[^`]+`)/g).map((s, i) => {
        if (s.startsWith('$') && s.endsWith('$') && s.length >= 2) {
          return <Fragment key={i}>{renderMath(s)}</Fragment>;
        }
        if (s.startsWith('**') && s.endsWith('**') && s.length >= 4) {
          return <strong key={i}>{renderMathAndCode(s.slice(2, -2))}</strong>;
        }
        if (s.startsWith('`')) return <code key={i}>{s.slice(1, -1)}</code>;
        return <Fragment key={i}>{s}</Fragment>;
      })}
    </>
  );
}

const cells = (row: string) => row.trim().replace(/^\||\|$/g, '').split('|').map(s => s.trim());

export function StudyText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const blocks = [];
  let start = 0;
  for (let i = 0; i < lines.length - 1; i++) {
    if (!/^\s*\|/.test(lines[i]) || !/^\s*\|(?:\s*:?-+:?\s*\|)+\s*$/.test(lines[i + 1])) continue;
    if (i > start) blocks.push(<div key={`text-${start}`}><StudyInline text={lines.slice(start, i).join('\n')} /></div>);
    const header = cells(lines[i]);
    const rows = [];
    i += 2;
    while (i < lines.length && /^\s*\|/.test(lines[i])) rows.push(cells(lines[i++]));
    blocks.push(<div key={`table-${i}`} className="overflow-x-auto my-3" tabIndex={0}>
      <table>
        <thead><tr>{header.map((v, j) => <th key={j} scope="col"><StudyInline text={v} /></th>)}</tr></thead>
        <tbody>{rows.map((row, k) => <tr key={k}>{row.map((v, j) => <td key={j}><StudyInline text={v} /></td>)}</tr>)}</tbody>
      </table>
    </div>);
    start = i;
    i--;
  }
  return <div className="yc-text">{blocks}<StudyInline text={lines.slice(start).join('\n')} /></div>;
}
