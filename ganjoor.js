import ghazals from './ghazals.json' with { type: 'json' };

// Ignore spacing (including half-spaces), vowel marks and Arabic keyboard variants.
function normalize(text) {
  return text.normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/ة/g, 'ه')
    .replace(/[^\p{Script=Arabic}]|[\d۰-۹٠-٩ـ]/gu, '');
}

function trigrams(text) {
  const grams = new Set();
  for (let i = 0; i <= text.length - 3; i++) grams.add(text.slice(i, i + 3));
  return grams;
}

// Each row is one half-line. Never form a match by joining unrelated lines.
const index = ghazals.map((poem, i) => {
  const lines = poem.split('\n');
  // Ganjoor splits the first hemistich over two rows in its triplet layouts.
  if ([185, 193].includes(i + 1)) {
    for (let j = lines.length - 3; j >= 0; j -= 3) lines.splice(j, 2, `${lines[j]} ${lines[j + 1]}`);
  }
  return {
    number: i + 1, poem, lines,
    rows: lines.map(line => {
      const text = normalize(line);
      return { text, grams: trigrams(text) };
    }),
  };
});

export const openings = index.map(({ lines }) => lines[0].normalize('NFKD')
  .replace(/\p{M}|[،؟!«»]/gu, '')).join('\n');

function similarity(row, query) {
  if (row.text.includes(query.text)) return 1;
  if (query.text.length < 7) return 0;
  let overlap = 0;
  for (const gram of query.grams) if (row.grams.has(gram)) overlap++;
  // A long, partially legible line can survive several misread letters.
  const coverage = overlap / query.grams.size;
  return coverage >= .42 && overlap >= 4 ? coverage : 0;
}

export function findGhazals(phrases, title = '') {
  const heading = normalize(title);
  const distinct = new Set([...phrases.map(normalize), heading].filter(text => text.length >= 4));
  const queries = [...distinct].map((text, i) => ({
    text, grams: trigrams(text), opening: i < 2 && text !== heading,
  }));
  if (!queries.length) return [];

  const ranked = [];
  for (const entry of index) {
    let score = 0;
    let strongest = 0;
    let rowIndex = 0;
    for (const query of queries) {
      let best = 0;
      for (const [i, row] of entry.rows.entries()) {
        const similarityScore = similarity(row, query);
        // A short deck title may quote any line. The opening couplet is much
        // more stable across editions than the order of the remaining lines.
        const anchor = query.text === heading && similarityScore === 1 ? 2
          : query.opening && i < 2 && phrases.length > 1 ? 2.5 : 1;
        const weight = anchor * similarityScore ** 3 * Math.min(query.text.length, 28);
        best = Math.max(best, weight);
        if (weight > strongest) {
          strongest = weight;
          rowIndex = i;
        }
      }
      score += best;
    }
    if (score > 0) ranked.push({ entry, score, rowIndex });
  }
  ranked.sort((a, b) => b.score - a.score);
  return ranked.filter(item => item.score >= ranked[0].score * .4).slice(0, 3)
    .map(({ entry, rowIndex }) => ({
      number: entry.number,
      poem: entry.poem,
      opening: entry.lines.slice(0, 2).join('\n'),
      excerpt: rowIndex > 1 ? entry.lines[rowIndex] : '',
    }));
}
