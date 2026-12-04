import React, { useEffect, useState } from 'react';

const cache = new Map();
const pending = new Map();

const loadFigure = (code) => {
  if (cache.has(code)) return Promise.resolve(cache.get(code));
  if (pending.has(code)) return pending.get(code);

  const request = fetch('/api/render-latex', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code })
  })
    .then(res => res.json())
    .then(result => {
      if (!result.success) throw new Error(result.message || 'Không thể dựng hình LaTeX.');
      cache.set(code, result.svg);
      return result.svg;
    })
    .finally(() => pending.delete(code));

  pending.set(code, request);
  return request;
};

export default function LatexFigure({ code }) {
  const [svg, setSvg] = useState(() => cache.get(code) || '');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (cache.has(code)) {
      setSvg(cache.get(code));
      return;
    }

    setSvg('');
    setError('');
    loadFigure(code)
      .then(result => active && setSvg(result))
      .catch(err => active && setError(err.message));

    return () => { active = false; };
  }, [code]);

  if (error) {
    return (
      <span className="my-3 block rounded-lg border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300">
        ⚠️ {error}
      </span>
    );
  }

  if (!svg) {
    return (
      <span className="my-3 block animate-pulse rounded-lg border border-slate-200 bg-slate-100 p-4 text-center text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400">
        ⏳ Đang dựng hình LaTeX...
      </span>
    );
  }

  return (
    <span
      className="my-3 flex justify-center overflow-x-auto rounded-lg border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-700 [&_svg]:h-auto [&_svg]:max-w-full"
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
