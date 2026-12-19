// Compares one request's header order with a baseline's, the way a fingerprinting check would look
// at it, and says why they differ rather than only whether.
//
// Entries are profile order slots: "name" or "name: value". Differences fall into:
//   set    a header is present on one side only. The strongest signal.
//   order  shared headers come in a different order. Only headers outside the longest run that
//          both sides keep in the same relative order count as moved, so one misplaced header
//          shows as one move, not as a shifted list.
//   value  a shared header has another value.
//   note   differences any two users or two runs of the same browser show: the locale in
//          accept-language, the load-dependent urgency in priority.
// Headers this site's own page sets (x-fp-token, x-fp-attempt) are checked for presence only: where they
// land reflects the page's code more than the browser.
(() => {
  const PAGE_SET = new Set(['x-fp-token', 'x-fp-attempt']);
  const NOTE = { 'accept-language': 'locale', priority: 'load timing' };

  const split = (slot) => {
    const i = slot.indexOf(': ');
    return i < 0 ? { name: slot.toLowerCase(), value: null } : { name: slot.slice(0, i).toLowerCase(), value: slot.slice(i + 2) };
  };

  // Indexes into a and b of a longest common subsequence of equal strings.
  function lcs(a, b) {
    const t = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
      }
    }
    const pairs = [];
    for (let i = 0, j = 0; i < a.length && j < b.length;) {
      if (a[i] === b[j]) { pairs.push([i, j]); i++; j++; } else if (t[i + 1][j] >= t[i][j + 1]) i++; else j++;
    }
    return pairs;
  }

  function compareHeaders(mineSlots = [], theirSlots = []) {
    const mine = mineSlots.map(split);
    const theirs = theirSlots.map(split);
    const mineBy = new Map(mine.map((h) => [h.name, h]));
    const theirBy = new Map(theirs.map((h) => [h.name, h]));

    const extra = mine.filter((h) => !theirBy.has(h.name)).map((h) => h.name);
    const missing = theirs.filter((h) => !mineBy.has(h.name)).map((h) => h.name);

    const values = [];
    for (const h of mine) {
      const t = theirBy.get(h.name);
      if (!t || h.value === t.value) continue;
      values.push({ name: h.name, mine: h.value, theirs: t.value, note: NOTE[h.name] ?? null });
    }

    // Order of the shared headers the browser places itself.
    const ordered = (list, other) => list.map((h) => h.name).filter((n) => other.has(n) && !PAGE_SET.has(n));
    const a = ordered(mine, theirBy);
    const b = ordered(theirs, mineBy);
    const kept = new Set(lcs(a, b).map(([i]) => a[i]));
    const moved = a.filter((n) => !kept.has(n));

    const realValues = values.filter((v) => !v.note);
    const status = extra.length || missing.length ? 'set'
      : moved.length ? 'order'
        : realValues.length ? 'value'
          : values.length ? 'note' : 'same';

    // Side-by-side rows, aligned on the longest common run of names.
    const rows = [];
    const an = mine.map((h) => h.name);
    const bn = theirs.map((h) => h.name);
    let i = 0, j = 0;
    const mark = (name, side) => {
      if (side === 'mine' ? !theirBy.has(name) : !mineBy.has(name)) return side === 'mine' ? 'extra' : 'missing';
      return PAGE_SET.has(name) ? 'page' : 'moved';
    };
    for (const [pi, pj] of [...lcs(an, bn), [an.length, bn.length]]) {
      while (i < pi) rows.push({ mine: mineSlots[i], theirs: null, mark: mark(an[i], 'mine') }), i++;
      while (j < pj) rows.push({ mine: null, theirs: theirSlots[j], mark: mark(bn[j], 'theirs') }), j++;
      if (pi < an.length) {
        const v = values.find((x) => x.name === an[pi]);
        rows.push({ mine: mineSlots[pi], theirs: theirSlots[pj], mark: v ? (v.note ? 'note' : 'value') : 'same' });
        i = pi + 1; j = pj + 1;
      }
    }
    return { status, extra, missing, moved, values, rows };
  }

  self.compareHeaders = compareHeaders;
})();
