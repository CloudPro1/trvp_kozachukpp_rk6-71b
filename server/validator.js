function isCircularSequence(stopCodes) {
  return stopCodes.length >= 3 && stopCodes[0] === stopCodes[stopCodes.length - 1];
}

function validateRouteSequence(stopCodes, adjacency, nameByCode, focusIndex = null, contextLabel = '') {
  const getName = (code) => nameByCode[code] || code;
  const prefix = contextLabel ? `${contextLabel}: ` : '';
  const n = stopCodes.length;

  const seen = new Map();
  for (let i = 0; i < n; i++) {
    const code = stopCodes[i];
    if (seen.has(code)) {
      const prevIdx = seen.get(code);
      const isValidClosingStop = prevIdx === 0 && i === n - 1 && n >= 3;
      if (!isValidClosingStop) {
        if (prevIdx === 0 && i === n - 1 && n < 3) {
          return {
            ok: false,
            code: 'DUPLICATE_STOP',
            error: `${prefix}нельзя создать кольцевой маршрут только из двух одинаковых остановок «${getName(code)}» (нужно минимум 3 остановки).`
          };
        }
        return {
          ok: false,
          code: 'DUPLICATE_STOP',
          error: `${prefix}остановка «${getName(code)}» уже присутствует в маршруте (позиция ${prevIdx + 1}). Дубликаты разрешены только для первой и последней остановок кольцевого маршрута.`
        };
      }
    } else {
      seen.set(code, i);
    }
  }

  if (focusIndex !== null && focusIndex >= 0 && focusIndex < n) {
    const cur = stopCodes[focusIndex];
    if (focusIndex > 0) {
      const prev = stopCodes[focusIndex - 1];
      const reachableFromPrev = adjacency[prev] || [];
      if (!reachableFromPrev.includes(cur)) {
        return {
          ok: false,
          code: 'UNREACHABLE_FROM_PREV',
          error: `${prefix}остановка «${getName(cur)}» недостижима из предшествующей остановки «${getName(prev)}».`
        };
      }
    }
    if (focusIndex < n - 1) {
      const next = stopCodes[focusIndex + 1];
      const reachableFromCur = adjacency[cur] || [];
      if (!reachableFromCur.includes(next)) {
        return {
          ok: false,
          code: 'NEXT_UNREACHABLE',
          error: `${prefix}следующая остановка «${getName(next)}» недостижима из остановки «${getName(cur)}».`
        };
      }
    }
  }

  for (let i = 0; i < n - 1; i++) {
    const from = stopCodes[i];
    const to = stopCodes[i + 1];
    const reachable = adjacency[from] || [];
    if (!reachable.includes(to)) {
      return {
        ok: false,
        code: 'BROKEN_INTEGRITY',
        error: `${prefix}нарушена целостность маршрута: нет прямой связи «${getName(from)}» → «${getName(to)}».`
      };
    }
  }

  return { ok: true, isCircular: isCircularSequence(stopCodes) };
}

module.exports = { validateRouteSequence, isCircularSequence };
