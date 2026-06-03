// ══════════════════════════════════════════════════════════
//  MUNDIAL 2026 — DATA & LOGIC
// ══════════════════════════════════════════════════════════

const MUNDIAL = {
  name: 'FIFA World Cup 2026',
  hosts: ['🇺🇸 USA', '🇨🇦 Canadá', '🇲🇽 México'],
  start: '2026-06-11',
  end:   '2026-07-19',

  groups: {
    A: { teams: ['México',       'Sudáfrica',    'Corea del Sur', 'Rep. Checa']    },
    B: { teams: ['Canadá',       'Bosnia',        'Qatar',         'Suiza']         },
    C: { teams: ['Brasil',       'Marruecos',     'Haití',         'Escocia']       },
    D: { teams: ['Estados Unidos','Paraguay',     'Australia',     'Turquía']       },
    E: { teams: ['Alemania',     'Curazao',       'Costa de Marfil','Ecuador']      },
    F: { teams: ['Países Bajos', 'Japón',         'Suecia',        'Túnez']         },
    G: { teams: ['Bélgica',      'Egipto',        'Irán',          'Nueva Zelanda'] },
    H: { teams: ['España',       'Cabo Verde',    'Arabia Saudita','Uruguay']       },
    I: { teams: ['Francia',      'Senegal',       'Irak',          'Noruega']       },
    J: { teams: ['Argentina',    'Argelia',       'Austria',       'Jordania']      },
    K: { teams: ['Portugal',     'RD Congo',      'Uzbekistán',    'Colombia']      },
    L: { teams: ['Inglaterra',   'Croacia',       'Ghana',         'Panamá']        },
  },

  // R16 bracket: which group positions face each other
  // 48 teams → 12 groups → top 2 + 8 best 3rd = 32 teams = 16 matches
  r16Bracket: [
    // Match 1-16: [groupA_pos, groupB_pos]  (0=1st, 1=2nd, 2=3rd_best)
    { id:'m1',  home:'1A', away:'2B' },
    { id:'m2',  home:'1C', away:'2D' },
    { id:'m3',  home:'1E', away:'2F' },
    { id:'m4',  home:'1G', away:'2H' },
    { id:'m5',  home:'1I', away:'2J' },
    { id:'m6',  home:'1K', away:'2L' },
    { id:'m7',  home:'2A', away:'1B' },
    { id:'m8',  home:'2C', away:'1D' },
    { id:'m9',  home:'2E', away:'1F' },
    { id:'m10', home:'2G', away:'1H' },
    { id:'m11', home:'2I', away:'1J' },
    { id:'m12', home:'2K', away:'1L' },
    { id:'m13', home:'3rd1', away:'3rd2' }, // best 3rd places
    { id:'m14', home:'3rd3', away:'3rd4' },
    { id:'m15', home:'3rd5', away:'3rd6' },
    { id:'m16', home:'3rd7', away:'3rd8' },
  ],
};

// ── SCORING RULES ──────────────────────────────────────────
const SCORING = {
  exact:          5,   // exact scoreline
  correctResult:  2,   // right winner/draw but wrong score
  classifiedTeam: 3,   // correct team advancing (per team, knockout)
  champion:      10,
  runnerUp:       5,
  topScorer:      5,
  bestKeeper:     3,
};

// ── HELPERS ───────────────────────────────────────────────
function getGroupMatches(teams) {
  const m = [];
  for (let i = 0; i < teams.length; i++)
    for (let j = i + 1; j < teams.length; j++)
      m.push({ home: teams[i], away: teams[j], key: `${teams[i]}vs${teams[j]}` });
  return m;
}

function calcGroupStandings(teams, results) {
  // results: { 'TeamAvsTeamB': {h:2,a:1} }
  const table = {};
  teams.forEach(t => { table[t] = { pts:0, gf:0, ga:0, gd:0, w:0, d:0, l:0, played:0 }; });

  getGroupMatches(teams).forEach(({ home, away, key }) => {
    const r = results[key];
    if (r === undefined || r.h === undefined || r.a === undefined) return;
    const h = parseInt(r.h), a = parseInt(r.a);
    table[home].gf += h; table[home].ga += a; table[home].gd += h - a; table[home].played++;
    table[away].gf += a; table[away].ga += h; table[away].gd += a - h; table[away].played++;
    if (h > a)      { table[home].pts += 3; table[home].w++; table[away].l++; }
    else if (h < a) { table[away].pts += 3; table[away].w++; table[home].l++; }
    else            { table[home].pts++; table[away].pts++; table[home].d++; table[away].d++; }
  });

  return Object.entries(table)
    .sort((a, b) =>
      b[1].pts - a[1].pts ||
      b[1].gd  - a[1].gd  ||
      b[1].gf  - a[1].gf  ||
      a[0].localeCompare(b[0])
    )
    .map(([name, s]) => ({ name, ...s }));
}

// Compare two scorelines for scoring
function scoreMatch(predicted, real) {
  if (!real || real.h === undefined || real.a === undefined) return 0;
  if (!predicted || predicted.h === undefined || predicted.a === undefined) return 0;
  const ph = parseInt(predicted.h), pa = parseInt(predicted.a);
  const rh = parseInt(real.h),      ra = parseInt(real.a);
  if (ph === rh && pa === ra) return SCORING.exact;
  const pResult = ph > pa ? 1 : ph < pa ? -1 : 0;
  const rResult = rh > ra ? 1 : rh < ra ? -1 : 0;
  if (pResult === rResult) return SCORING.correctResult;
  return 0;
}

function calcPlayerScore(prode, realResults) {
  let score = { grupos: 0, knockout: 0, especiales: 0, detail: [] };

  // GROUP STAGE
  Object.entries(MUNDIAL.groups).forEach(([letter, { teams }]) => {
    getGroupMatches(teams).forEach(({ key }) => {
      const pts = scoreMatch(prode.groups?.[key], realResults.groups?.[key]);
      if (pts > 0) {
        score.grupos += pts;
        score.detail.push({ round:'Grupos', key, pts });
      }
    });
  });

  // KNOCKOUT
  ['r16','qf','sf','3rd','fin'].forEach(round => {
    const prodeRound   = prode.knockout?.[round]    || {};
    const realRound    = realResults.knockout?.[round] || {};
    const matchCount   = { r16:16, qf:8, sf:4, '3rd':2, fin:2 }[round];
    for (let i = 0; i < matchCount; i++) {
      const pm = prodeRound[i] || {}, rm = realRound[i] || {};
      // Correct team 1
      if (pm.t1 && rm.t1 && pm.t1.toLowerCase().trim() === rm.t1.toLowerCase().trim()) {
        score.knockout += SCORING.classifiedTeam;
        score.detail.push({ round, key:`t1_${i}`, pts: SCORING.classifiedTeam });
      }
      // Correct team 2
      if (pm.t2 && rm.t2 && pm.t2.toLowerCase().trim() === rm.t2.toLowerCase().trim()) {
        score.knockout += SCORING.classifiedTeam;
        score.detail.push({ round, key:`t2_${i}`, pts: SCORING.classifiedTeam });
      }
      // Score
      const pts = scoreMatch({ h: pm.h, a: pm.a }, { h: rm.h, a: rm.a });
      if (pts > 0) { score.knockout += pts; score.detail.push({ round, key:`score_${i}`, pts }); }
    }
  });

  // SPECIALS
  const sp = prode.specials || {}, rsp = realResults.specials || {};
  const spCheck = [
    ['champion',  SCORING.champion],
    ['runnerUp',  SCORING.runnerUp],
    ['topScorer', SCORING.topScorer],
    ['bestKeeper',SCORING.bestKeeper],
  ];
  spCheck.forEach(([k, pts]) => {
    if (sp[k] && rsp[k] && sp[k].toLowerCase().trim() === rsp[k].toLowerCase().trim()) {
      score.especiales += pts;
      score.detail.push({ round:'Especiales', key:k, pts });
    }
  });

  score.total = score.grupos + score.knockout + score.especiales;
  return score;
}

// slugify for storage keys
function slug(s) { return s.toLowerCase().replace(/[^a-z0-9]/g, '_'); }

function avatarColor(name) {
  const colors = ['#1A3A7A','#1B6B3A','#7B2D8B','#C0392B','#2980B9','#D35400','#16A085','#8E44AD','#795548','#607D8B'];
  let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) & 0xFFFF;
  return colors[h % colors.length];
}

function initials(n) { return n.split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase(); }

export { MUNDIAL, SCORING, getGroupMatches, calcGroupStandings, scoreMatch, calcPlayerScore, slug, avatarColor, initials };
