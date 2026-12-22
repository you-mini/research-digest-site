(function () {
  'use strict';

  // Tabs over the daily digest. The digest tab is the page as rendered; the
  // other tabs read cross-day data the pipeline publishes under data/:
  //   data/research_index.json  every published card, with research_facts
  //   data/openreview.json      robotics submissions under review
  // Loaded by common-ui.js, so archive pages get the same tabs.

  var ROOT = window.GAIL_SITE_ROOT || './';
  var DAY = 86400000;
  var cache = {};

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function BI(ko, en) {
    return '<span class="i18n" data-ko="' + esc(ko) + '" data-en="' + esc(en) + '">' + esc(ko) + '</span>';
  }

  function relang() {
    if (window.GAIL_applyLang) window.GAIL_applyLang();
  }

  function isEnglish() {
    return document.documentElement.getAttribute('lang') === 'en';
  }

  function loadJson(name) {
    if (!cache[name]) {
      cache[name] = fetch(ROOT + 'data/' + name, { cache: 'no-cache' }).then(function (response) {
        if (!response.ok) throw new Error('HTTP ' + response.status);
        return response.json();
      });
    }
    return cache[name];
  }

  var GREEK = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', theta: 'θ', lambda: 'λ',
    mu: 'μ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', phi: 'φ', psi: 'ψ', omega: 'ω' };

  // Display form of LaTeX left in names by arXiv HTML (\pi_{0.5} -> π0.5).
  function displayText(value) {
    return String(value || '')
      .replace(/\\([a-zA-Z]+)(?![A-Za-z])/g, function (m, name) { return GREEK[name] || m; })
      .replace(/[_^]\{([^{}]*)\}/g, '$1').replace(/[_^](\w)/g, '$1')
      .replace(/\\(?:mathrm|text|mathbf|mathit|operatorname)\{([^{}]*)\}/g, '$1')
      .replace(/[${}]/g, '').trim();
  }

  function daysAgo(date) {
    var t = Date.parse(date);
    return isNaN(t) ? 9999 : Math.max(0, (Date.now() - t) / DAY);
  }

  function stars(n) {
    n = Math.max(0, Math.min(5, n | 0));
    return '<span class="rt-stars">' + '★★★★★'.slice(0, n) + '<span class="rt-stars-empty">' + '☆☆☆☆☆'.slice(0, 5 - n) + '</span></span>';
  }

  function marker(fact) {
    var quote = esc(fact.quote || '');
    if (fact.status === 'verified') {
      return '<span class="rt-mark rt-ok" title="원문 확인됨 · Verified: “' + quote + '”" tabindex="0">✓</span>';
    }
    var reasons = {
      quote_not_found: '원문에서 인용구를 찾지 못함 / Quote not found in the primary text',
      value_not_in_quote: '값이 인용구에 없음 / Value does not appear in its quote',
      no_source_text: '원문을 읽지 못함 / Primary text could not be read'
    };
    return '<span class="rt-mark rt-warn" title="미검증 · ' + esc(reasons[fact.reason] || 'Unverified') +
      ': “' + quote + '”" tabindex="0">⚠</span>';
  }

  function itemLink(item) {
    return '<a href="' + esc(item.u) + '" target="_blank" rel="noopener">' + esc(item.t) + '</a>';
  }

  function summaryOf(item) {
    return isEnglish() ? (item.se || item.sk || '') : (item.sk || item.se || '');
  }

  // ------------------------------------------------------------------ styles

  function installStyles() {
    if (document.getElementById('rt-styles')) return;
    var style = document.createElement('style');
    style.id = 'rt-styles';
    style.textContent = [
      '.rt-tabs{position:sticky;top:0;z-index:40;display:flex;gap:.4rem;overflow-x:auto;margin:0 0 1.2rem;padding:.55rem;border-radius:var(--radius-md,16px);background:var(--surface-card,#e7e5e4);box-shadow:var(--shadow-raised-sm);scrollbar-width:thin}',
      '.rt-tab{flex:0 0 auto;min-height:40px;padding:.45rem .9rem;border:0;border-radius:10px;background:transparent;color:var(--text-secondary,#4a5568);font-family:"Noto Sans KR",sans-serif;font-size:.78rem;font-weight:700;cursor:pointer;white-space:nowrap}',
      '.rt-tab[aria-selected="true"]{background:var(--primary,#006666);color:var(--header-text,#f1f2f5)}',
      '.rt-tab:focus-visible{outline:2px solid var(--primary,#006666);outline-offset:2px}',
      '.rt-panel{font-family:"Noto Sans KR",sans-serif;color:var(--text,#1e2938)}',
      '.rt-panel[hidden]{display:none}',
      '.rt-card{margin-bottom:1rem;padding:1rem 1.1rem;border-radius:var(--radius-md,16px);background:var(--surface-card,#e7e5e4);box-shadow:var(--shadow-raised-sm)}',
      '.rt-card h3{margin:0 0 .5rem;font-size:.92rem}',
      '.rt-note{margin:.2rem 0 .8rem;color:var(--text-tertiary,#8494a7);font-size:.72rem;line-height:1.6}',
      '.rt-banner{margin-bottom:1rem;padding:.75rem 1rem;border-radius:12px;border:1px dashed var(--warning,#fe9900);background:rgba(254,153,0,.08);font-size:.76rem;line-height:1.6}',
      '.rt-controls{display:flex;flex-wrap:wrap;gap:.5rem;align-items:center;margin-bottom:.9rem}',
      '.rt-input,.rt-select{min-height:40px;padding:0 .75rem;border:0;border-radius:10px;background:var(--surface,#e7e5e4);box-shadow:var(--shadow-inset);color:var(--text,#1e2938);font:inherit;font-size:.78rem}',
      '.rt-input{flex:1 1 260px;min-width:0}',
      '.rt-query{width:100%;min-height:72px;padding:.7rem .8rem;border:0;border-radius:12px;background:var(--surface,#e7e5e4);box-shadow:var(--shadow-inset);color:var(--text,#1e2938);font:inherit;font-size:.85rem;resize:vertical;box-sizing:border-box}',
      '.rt-input:focus-visible,.rt-select:focus-visible,.rt-query:focus-visible{outline:2px solid var(--primary,#006666)}',
      '.rt-button{min-height:40px;padding:.45rem 1rem;border:0;border-radius:10px;background:var(--primary,#006666);color:var(--header-text,#f1f2f5);font:inherit;font-size:.78rem;font-weight:700;cursor:pointer}',
      '.rt-check{display:inline-flex;align-items:center;gap:.35rem;font-size:.74rem;color:var(--text-secondary,#4a5568)}',
      '.rt-table-wrap{overflow-x:auto}',
      '.rt-table{width:100%;border-collapse:collapse;font-size:.74rem}',
      '.rt-table th,.rt-table td{padding:.42rem .5rem;text-align:left;vertical-align:top;border-bottom:1px solid rgba(132,148,167,.25)}',
      '.rt-table th{color:var(--text-tertiary,#8494a7);font-weight:600;white-space:nowrap}',
      '.rt-table td a{color:var(--text,#1e2938);text-decoration:none;font-weight:600}',
      '.rt-table td a:hover{text-decoration:underline}',
      '.rt-num{font-family:"JetBrains Mono",monospace;white-space:nowrap}',
      '.rt-best{color:var(--primary,#006666);font-weight:700}',
      '.rt-dim{color:var(--text-tertiary,#8494a7)}',
      '.rt-mark{cursor:help;font-weight:700;margin-left:.25rem}',
      '.rt-ok{color:var(--success,#00a63d)}',
      '.rt-warn{color:var(--warning,#fe9900)}',
      '.rt-unverified td{opacity:.78}',
      '.rt-group-head{display:flex;flex-wrap:wrap;justify-content:space-between;gap:.3rem;align-items:baseline}',
      '.rt-pill{display:inline-block;margin:.1rem .25rem .1rem 0;padding:.1rem .5rem;border-radius:999px;background:var(--surface,#e7e5e4);color:var(--text-secondary,#4a5568);font-size:.68rem}',
      '.rt-pill-warn{border:1px dashed var(--warning,#fe9900);color:var(--warning,#fe9900)}',
      '.rt-pill-ok{border:1px solid var(--success,#00a63d);color:var(--success,#00a63d)}',
      'button.rt-pill{border:0;cursor:pointer;font:inherit;font-size:.68rem}',
      '.rt-result{padding:.8rem 0;border-bottom:1px solid rgba(132,148,167,.25)}',
      '.rt-result:last-child{border-bottom:0}',
      '.rt-result-top{display:flex;gap:.7rem;align-items:flex-start}',
      '.rt-rank{flex:0 0 2.6rem;text-align:center}',
      '.rt-rank strong{display:block;font-family:"JetBrains Mono",monospace;font-size:.95rem;color:var(--primary,#006666)}',
      '.rt-bar{height:4px;margin-top:.25rem;border-radius:2px;background:rgba(132,148,167,.25)}',
      '.rt-bar span{display:block;height:100%;border-radius:2px;background:var(--primary,#006666)}',
      '.rt-result-title{font-size:.86rem;font-weight:700;line-height:1.45}',
      '.rt-result-title a{color:var(--text,#1e2938);text-decoration:none}',
      '.rt-result-title a:hover{text-decoration:underline}',
      '.rt-meta{margin-top:.2rem;font-size:.68rem;color:var(--text-tertiary,#8494a7)}',
      '.rt-summary{margin-top:.3rem;font-size:.76rem;line-height:1.6;color:var(--text-secondary,#4a5568)}',
      '.rt-why{margin-top:.3rem;font-size:.68rem;color:var(--text-tertiary,#8494a7)}',
      '.rt-why b{color:var(--primary,#006666);font-weight:600}',
      '.rt-stars{color:var(--star-filled,#fe9900);letter-spacing:-1px}',
      '.rt-stars-empty{color:var(--star-empty,#c4c4c4)}',
      '.rt-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1rem}',
      '.rt-empty{padding:1rem 0;color:var(--text-tertiary,#8494a7);font-size:.78rem}',
      '@media(max-width:640px){.rt-card{padding:.85rem}.rt-tab{padding:.4rem .7rem;font-size:.74rem}.rt-hide-sm{display:none}}'
    ].join('');
    document.head.appendChild(style);
  }

  // -------------------------------------------------------------------- tabs

  var TABS = [
    { id: 'digest', ko: '📰 오늘의 다이제스트', en: '📰 Digest' },
    { id: 'search', ko: '🔎 연구 검색·랭킹', en: '🔎 Search & rank' },
    { id: 'bench', ko: '📊 벤치마크', en: '📊 Benchmarks' },
    { id: 'code', ko: '🧪 코드·재현성', en: '🧪 Code' },
    { id: 'openreview', ko: '📝 OpenReview (심사 중)', en: '📝 OpenReview (under review)' }
  ];
  var RENDERERS = {};
  var rendered = {};

  function install() {
    var container = document.querySelector('.container');
    if (!container || document.getElementById('rt-tabs')) return;
    installStyles();

    var digest = document.getElementById('digest-panel');
    var common = document.getElementById('gail-common-ui');
    var panel = document.createElement('div');
    panel.id = 'rt-panel-digest';
    panel.className = 'rt-panel';
    // Everything the page rendered (guide, sections, legacy blocks) belongs to
    // the digest tab; only the shared date picker stays above the tabs.
    var children = Array.prototype.slice.call(container.children);
    children.forEach(function (child) {
      if (child !== common) panel.appendChild(child);
    });
    if (digest) digest.removeAttribute('id');

    var nav = document.createElement('nav');
    nav.id = 'rt-tabs';
    nav.className = 'rt-tabs';
    nav.setAttribute('role', 'tablist');
    nav.innerHTML = TABS.map(function (tab) {
      return '<button class="rt-tab" type="button" role="tab" id="rt-tab-' + tab.id + '" aria-controls="rt-panel-' + tab.id +
        '" data-tab="' + tab.id + '">' + BI(tab.ko, tab.en) + '</button>';
    }).join('');
    container.appendChild(nav);
    container.appendChild(panel);
    TABS.slice(1).forEach(function (tab) {
      var el = document.createElement('section');
      el.id = 'rt-panel-' + tab.id;
      el.className = 'rt-panel';
      el.setAttribute('role', 'tabpanel');
      el.hidden = true;
      container.appendChild(el);
    });
    nav.addEventListener('click', function (event) {
      var button = event.target.closest('.rt-tab');
      if (button) select(button.getAttribute('data-tab'), true);
    });
    nav.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
      var ids = TABS.map(function (t) { return t.id; });
      var current = ids.indexOf(currentTab);
      var next = ids[(current + (event.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length];
      select(next, true);
      document.getElementById('rt-tab-' + next).focus();
    });
    window.addEventListener('hashchange', function () { select(tabFromHash(), false); });
    select(tabFromHash(), false);
    relang();
  }

  var currentTab = 'digest';

  function tabFromHash() {
    var match = window.location.hash.match(/tab=([a-z]+)/);
    var id = match && match[1];
    return TABS.some(function (t) { return t.id === id; }) ? id : 'digest';
  }

  function select(id, updateHash) {
    currentTab = id;
    TABS.forEach(function (tab) {
      var button = document.getElementById('rt-tab-' + tab.id);
      var panel = document.getElementById('rt-panel-' + tab.id);
      var active = tab.id === id;
      button.setAttribute('aria-selected', active ? 'true' : 'false');
      button.tabIndex = active ? 0 : -1;
      panel.hidden = !active;
    });
    if (updateHash) {
      var hash = id === 'digest' ? '' : '#tab=' + id;
      if (window.location.hash !== hash) history.replaceState(null, '', window.location.pathname + window.location.search + hash);
    }
    if (!rendered[id] && RENDERERS[id]) {
      rendered[id] = true;
      RENDERERS[id](document.getElementById('rt-panel-' + id));
    }
  }

  function loading(panel) {
    panel.innerHTML = '<div class="rt-card rt-empty">' + BI('불러오는 중…', 'Loading…') + '</div>';
    relang();
  }

  function failed(panel, error) {
    panel.innerHTML = '<div class="rt-banner">' +
      BI('데이터를 불러오지 못했습니다. 파이프라인이 data/ 파일을 아직 배포하지 않았을 수 있습니다.',
         'Could not load data. The pipeline may not have published the data/ files yet.') +
      ' <span class="rt-dim">(' + esc(error && error.message) + ')</span></div>';
    relang();
  }

  // ----------------------------------------------------------------- search

  // Query concepts. A Korean or abbreviated term expands to the English
  // phrasing that titles and summaries use; expansions score a little lower
  // than the words the user actually typed.
  var ALIASES = {
    'vla': ['vision-language-action', 'vision language action'],
    'vision-language-action': ['vla'],
    'wam': ['world action model'],
    'world model': ['world action model', 'wam'],
    '월드모델': ['world model'], '월드 모델': ['world model'], '세계모델': ['world model'], '세계 모델': ['world model'],
    'rl': ['reinforcement learning'], '강화학습': ['reinforcement learning', 'rl'],
    'il': ['imitation learning'], 'bc': ['behavior cloning'],
    '모방학습': ['imitation learning', 'behavior cloning'], '모방 학습': ['imitation learning'],
    '촉각': ['tactile', 'visuotactile'], '양팔': ['bimanual', 'dual-arm'], '듀얼암': ['dual-arm', 'bimanual'],
    '휴머노이드': ['humanoid'], '보행': ['locomotion', 'legged'], '사족': ['quadruped'], '사족보행': ['quadruped', 'quadrupedal', 'legged locomotion'],
    '조작': ['manipulation'], '매니퓰레이션': ['manipulation'], '파지': ['grasping', 'grasp'], '그리퍼': ['gripper'],
    '덱스터러스': ['dexterous'], '정교한': ['dexterous', 'fine-grained'], '손': ['hand'], '로봇손': ['robot hand', 'dexterous hand'],
    '내비게이션': ['navigation'], '자율주행': ['autonomous driving'], '드론': ['drone', 'uav'],
    '시뮬레이션': ['simulation', 'simulator'], '시뮬레이터': ['simulator'], '심투리얼': ['sim-to-real', 'sim2real'],
    'sim2real': ['sim-to-real'], 'sim-to-real': ['sim2real'], 'real2sim': ['real-to-sim'],
    '데이터셋': ['dataset'], '데이터': ['data'], '벤치마크': ['benchmark'], '원격조작': ['teleoperation'], '텔레오퍼레이션': ['teleoperation'],
    '디퓨전': ['diffusion'], '확산': ['diffusion'], '플로우매칭': ['flow matching'], '플로우': ['flow'],
    '전신': ['whole-body'], '전신제어': ['whole-body control'], '변형': ['deformable'], '천': ['cloth'], '물체': ['object'],
    '로봇': ['robot'], '언어': ['language'], '추론': ['reasoning'], '안전': ['safety'], '실시간': ['real-time'],
    '효율': ['efficient', 'efficiency'], '경량': ['lightweight', 'efficient'], '실패': ['failure'], '복구': ['recovery'],
    '계획': ['planning'], '모바일': ['mobile'], '센서': ['sensor'], '힘': ['force'], '토크': ['torque'],
    '포인트클라우드': ['point cloud'], '3차원': ['3d'], '공간': ['spatial'], '비디오': ['video'], '영상': ['video'],
    '사전학습': ['pretraining', 'pre-training'], '파인튜닝': ['fine-tuning', 'finetuning'], '일반화': ['generalization'],
    '장기': ['long-horizon'], '장기과제': ['long-horizon'], '보상': ['reward'], '선호': ['preference'],
    '인간': ['human'], '사람': ['human'], '상호작용': ['interaction'], '하드웨어': ['hardware'], '액추에이터': ['actuator'],
    '모델': ['model'], '정책': ['policy'], '행동': ['action'], '액션': ['action'], '토큰': ['token'], '토크나이저': ['tokenizer'],
    'pi0': ['π0', 'pi_0'], 'π0': ['pi0'], 'pi0.5': ['π0.5', 'pi_0.5'], 'π0.5': ['pi0.5'],
    'diffusion policy': ['diffusion policies'], 'dp': ['diffusion policy']
  };
  var STOP = ('a an the of for and or to in on with by from via using use based towards toward is are be ' +
    'this that these those we our its it as at into about paper papers study research method methods approach ' +
    'new novel related work works find show me want looking').split(' ');
  var KO_STOP = ('정보 사용 이용 활용 방법 연구 논문 관련 기반 위한 대한 통한 같은 있는 하는 되는 쓰는 찾고 싶은 싶다 ' +
    '알려줘 보여줘 무엇 어떤 최근 새로운 접근 문제 경우 내용 분야 제안').split(' ');
  var KO_SUFFIX = /(으로부터|에서의|에서는|으로는|으로|에서|에게|까지|부터|처럼|보다|하는|하기|되는|된|한|을|를|이|가|은|는|의|에|와|과|로|도|만|및|관련|대한|위한|기반)$/;
  var FIELDS = [
    { key: 'title', weight: 3.0 },
    { key: 'tags', weight: 2.4 },
    { key: 'facts', weight: 2.0 },
    { key: 'summary', weight: 1.5 },
    { key: 'result', weight: 1.0 },
    { key: 'ko', weight: 1.3 }
  ];

  function hasHangul(text) { return /[가-힣]/.test(text); }

  function normalize(text) {
    // Hyphens split words, so "visuo-tactile" matches "tactile" and
    // "vision-language-action" matches as the phrase "vision language action".
    return ' ' + String(text || '').toLowerCase().replace(/[‐-―−-]/g, ' ')
      .replace(/[^\wÀ-ɏͰ-Ͽ가-힣.+]+/g, ' ')
      .replace(/(^|\s)\.+|\.+(?=\s|$)/g, ' ').replace(/\s+/g, ' ') + ' ';
  }

  function stem(word) {
    if (word.length > 4 && /ies$/.test(word)) return word.slice(0, -3) + 'y';
    if (word.length > 3 && /[^s]s$/.test(word)) return word.slice(0, -1);
    return word;
  }

  function tokens(text) {
    return normalize(text).trim().split(' ').filter(Boolean).map(stem);
  }

  function stemmed(text) {
    return ' ' + tokens(text).join(' ') + ' ';
  }

  function factText(f) {
    if (!f) return '';
    var parts = [];
    (f.benchmarks || []).forEach(function (b) { parts.push(b.benchmark, b.benchmark_canonical, b.metric, b.method); });
    (f.embodiments || []).forEach(function (e) { parts.push(e.name); });
    var p = f.policy || {};
    if (p.backbone) parts.push(displayText(p.backbone.value), p.backbone.value);
    if (p.action_head) parts.push(p.action_head.value.replace(/_/g, ' '));
    if (p.observations) parts.push(p.observations.value.join(' ').replace(/_/g, ' '));
    (f.data_scale || []).forEach(function (d) { parts.push(d.kind, d.detail); });
    return parts.join(' ');
  }

  function buildDocs(items) {
    var docs = items.map(function (item) {
      // English fields are stored stemmed once, so matching is a substring test.
      var fields = {
        title: stemmed(item.t),
        tags: stemmed([(item.g || []).join(' '), item.c, item.p, item.tr && item.tr.replace(/_/g, ' ')].join(' ')),
        facts: stemmed(factText(item.f)),
        summary: stemmed(item.se),
        result: stemmed([item.r, item.l].join(' ')),
        ko: ' ' + [item.sk, item.rk, item.lk].join(' ').toLowerCase() + ' '
      };
      var lengths = {};
      FIELDS.forEach(function (f) { lengths[f.key] = Math.max(1, fields[f.key].split(' ').length); });
      return { item: item, fields: fields, lengths: lengths };
    });
    var avg = {};
    FIELDS.forEach(function (f) {
      var total = 0;
      docs.forEach(function (d) { total += d.lengths[f.key]; });
      avg[f.key] = total / Math.max(1, docs.length);
    });
    return { docs: docs, avg: avg };
  }

  // A concept is one thing the user asked about, with its alternatives.
  function parseQuery(query) {
    var concepts = [];
    // Quoted phrases are matched as phrases and taken out of the rest.
    var rest = String(query).replace(/"([^"]+)"/g, function (m, inner) {
      inner = inner.toLowerCase().trim();
      if (inner) concepts.push({ label: '"' + inner + '"', terms: [{ text: inner, weight: 1.2 }] });
      return ' ';
    });
    var used = normalize(rest);
    // Longest alias keys first so "world model" wins over "model". Keys are
    // normalized like the query, so "sim-to-real" matches "sim to real".
    Object.keys(ALIASES).sort(function (a, b) { return b.length - a.length; }).forEach(function (key) {
      var needle = normalize(key);
      if (needle.trim() && used.indexOf(needle) !== -1) {
        concepts.push({ label: key, terms: [{ text: key, weight: 1 }].concat(ALIASES[key].map(function (alt) {
          return { text: alt, weight: 0.75 };
        })) });
        used = used.split(needle).join(' ');
      }
    });
    used.trim().split(' ').forEach(function (word) {
      if (!word) return;
      if (hasHangul(word)) {
        var bare = word.replace(KO_SUFFIX, '');
        if (bare.length < 2 || KO_STOP.indexOf(bare) !== -1 || KO_STOP.indexOf(word) !== -1) return;
        var alias = ALIASES[bare];
        concepts.push({ label: bare, terms: [{ text: bare, weight: 1 }].concat((alias || []).map(function (alt) {
          return { text: alt, weight: 0.75 };
        })) });
        return;
      }
      if (word.length < 2 || STOP.indexOf(word) !== -1) return;
      concepts.push({ label: word, terms: [{ text: word, weight: 1 }] });
    });
    return concepts;
  }

  function countIn(fieldText, term, korean) {
    if (korean) {
      var n = 0, at = fieldText.indexOf(term);
      while (at !== -1) { n++; at = fieldText.indexOf(term, at + term.length); }
      return n;
    }
    var words = tokens(term);
    if (!words.length) return 0;
    var needle = ' ' + words.join(' ') + ' ';
    var count = 0, pos = fieldText.indexOf(needle);
    while (pos !== -1) { count++; pos = fieldText.indexOf(needle, pos + needle.length - 1); }
    // Prefix match for single long words ("manipul" in "manipulation").
    if (!count && words.length === 1 && words[0].length >= 5) {
      if (fieldText.indexOf(' ' + words[0]) !== -1) count = 0.6;
    }
    return count;
  }

  function search(index, query, options) {
    var concepts = parseQuery(query);
    if (!concepts.length) return { concepts: [], results: [] };
    var k1 = 1.2, b = 0.6, N = index.docs.length;
    var stats = concepts.map(function () { return { df: 0 }; });
    var perDoc = index.docs.map(function (doc) {
      return concepts.map(function (concept, ci) {
        var best = { tf: 0, fields: [] };
        concept.terms.forEach(function (term) {
          var korean = hasHangul(term.text);
          var tf = 0, fields = [];
          FIELDS.forEach(function (field) {
            if (korean !== (field.key === 'ko')) return;
            var raw = countIn(doc.fields[field.key], term.text, korean);
            if (!raw) return;
            var norm = 1 - b + b * doc.lengths[field.key] / index.avg[field.key];
            tf += field.weight * raw / norm;
            fields.push(field.key);
          });
          tf *= term.weight;
          if (tf > best.tf) best = { tf: tf, fields: fields, term: term.text };
        });
        if (best.tf > 0) stats[ci].df++;
        return best;
      });
    });
    var maxAgeDays = options.days || 0;
    var results = [];
    index.docs.forEach(function (doc, di) {
      var item = doc.item;
      if (options.minImportance && (item.i || 0) < options.minImportance) return;
      if (options.track && item.tr !== options.track) return;
      if (options.codeOnly && !(item.f && item.f.code && item.f.code.status === 'code_available')) return;
      var age = daysAgo(item.d || item.fd);
      if (maxAgeDays && age > maxAgeDays) return;
      var score = 0, matched = 0, why = [];
      perDoc[di].forEach(function (hit, ci) {
        if (!hit.tf) return;
        var idf = Math.log(1 + (N - stats[ci].df + 0.5) / (stats[ci].df + 0.5));
        score += idf * hit.tf * (k1 + 1) / (hit.tf + k1);
        matched++;
        why.push({ concept: concepts[ci].label, term: hit.term, fields: hit.fields });
      });
      if (!score) return;
      // Covering more of the question matters more than repeating one word.
      var coverage = matched / concepts.length;
      var relevance = score * (0.35 + 0.65 * coverage * coverage);
      var importance = 1 + 0.12 * (item.i || 0);
      var recency = (1 - options.recency) + options.recency * Math.exp(-age / 120);
      var bonus = 1;
      if (item.f && item.f.code && item.f.code.status === 'code_available') bonus += 0.04;
      if (item.f && item.f.benchmarks && item.f.benchmarks.some(function (x) { return x.status === 'verified'; })) bonus += 0.03;
      results.push({ item: item, score: relevance * importance * recency * bonus, relevance: relevance,
                     coverage: coverage, why: why });
    });
    results.sort(function (x, y) { return y.score - x.score; });
    return { concepts: concepts, results: results };
  }

  var FIELD_LABELS = { title: ['제목', 'title'], tags: ['분류·태그', 'tags'], facts: ['구조화 결과', 'facts'],
    summary: ['요약', 'summary'], result: ['결과', 'results'], ko: ['한글 요약', 'Korean summary'] };

  function renderSearch(panel) {
    loading(panel);
    loadJson('research_index.json').then(function (data) {
      var index = null;
      var tracks = data.tracks || {};
      var params = new URLSearchParams(window.location.hash.slice(1));
      panel.innerHTML =
        '<div class="rt-card">' +
          '<h3>' + BI('문장이나 키워드로 관련 연구 찾기', 'Find related work from a sentence or keywords') + '</h3>' +
          '<p class="rt-note">' + BI(
            '지금까지 발행된 ' + data.count + '개 카드에서 찾습니다. 관련도(BM25F: 제목·태그·구조화 결과·요약 가중)에 중요도와 최신성을 곱해 순위를 매기며, 한국어 용어는 영어 표현(예: 촉각→tactile, 양팔→bimanual)으로 함께 찾습니다. "따옴표"는 구문 검색입니다.',
            'Searches all ' + data.count + ' published cards. Ranking is relevance (BM25F over title, tags, structured results and summaries) times importance and recency. Korean terms also match their English phrasing. Use "quotes" for phrases.') + '</p>' +
          '<textarea class="rt-query" id="rt-q" placeholder="예: 촉각 정보를 쓰는 양팔 조작 VLA, 실패 복구 / e.g. tactile bimanual VLA with failure recovery"></textarea>' +
          '<div class="rt-controls" style="margin-top:.6rem">' +
            '<select class="rt-select" id="rt-days" aria-label="기간">' +
              '<option value="0">전체 기간 / all time</option><option value="365">1년 / 1y</option>' +
              '<option value="90">90일 / 90d</option><option value="30">30일 / 30d</option><option value="7">7일 / 7d</option></select>' +
            '<select class="rt-select" id="rt-track" aria-label="분야"><option value="">전체 분야 / all tracks</option>' +
              Object.keys(tracks).map(function (k) { return '<option value="' + esc(k) + '">' + esc(tracks[k]) + '</option>'; }).join('') +
            '</select>' +
            '<select class="rt-select" id="rt-imp" aria-label="최소 중요도"><option value="0">중요도 전체 / any ★</option>' +
              '<option value="3">★3+</option><option value="4">★4+</option></select>' +
            '<label class="rt-check"><input type="checkbox" id="rt-code"> ' + BI('코드 공개만', 'code released only') + '</label>' +
            '<label class="rt-check">' + BI('최신성 가중', 'recency weight') +
              ' <input type="range" id="rt-recency" min="0" max="100" value="35" aria-label="recency"></label>' +
            '<button class="rt-button" id="rt-go" type="button">' + BI('랭킹', 'Rank') + '</button>' +
          '</div>' +
        '</div>' +
        '<div class="rt-card" id="rt-results"><div class="rt-empty">' +
          BI('검색어를 입력하세요.', 'Enter a query.') + '</div></div>';
      var q = document.getElementById('rt-q');
      q.value = params.get('q') || '';
      function run() {
        if (!index) index = buildDocs(data.items);
        var query = q.value.trim();
        var out = document.getElementById('rt-results');
        if (!query) {
          out.innerHTML = '<div class="rt-empty">' + BI('검색어를 입력하세요.', 'Enter a query.') + '</div>';
          relang();
          return;
        }
        history.replaceState(null, '', window.location.pathname + '#tab=search&q=' + encodeURIComponent(query));
        var found = search(index, query, {
          days: +document.getElementById('rt-days').value,
          track: document.getElementById('rt-track').value,
          minImportance: +document.getElementById('rt-imp').value,
          codeOnly: document.getElementById('rt-code').checked,
          recency: +document.getElementById('rt-recency').value / 100
        });
        var top = found.results.slice(0, 60);
        var max = top.length ? top[0].score : 1;
        out.innerHTML =
          '<div class="rt-group-head"><h3>' + BI('결과 ', 'Results ') + found.results.length + '</h3>' +
          '<div>' + found.concepts.map(function (c) {
            return '<span class="rt-pill" title="' + esc(c.terms.map(function (t) { return t.text; }).join(' | ')) + '">' + esc(c.label) + '</span>';
          }).join('') + '</div></div>' +
          (top.length ? top.map(function (r, i) {
            var item = r.item;
            var pct = Math.max(1, Math.round(100 * r.score / max));
            var code = item.f && item.f.code;
            var codePill = code ? (code.status === 'readme_only'
              ? '<span class="rt-pill rt-pill-warn">⚠ README only</span>'
              : code.status === 'code_available' ? '<span class="rt-pill rt-pill-ok">✓ code</span>' : '') : '';
            var bench = ((item.f && item.f.benchmarks) || []).slice(0, 3).map(function (bm) {
              return '<span class="rt-pill">' + esc(displayText(bm.benchmark)) + ' ' + esc(bm.value + (bm.unit || '')) + marker(bm) + '</span>';
            }).join('');
            return '<div class="rt-result"><div class="rt-result-top">' +
              '<div class="rt-rank"><strong>' + (i + 1) + '</strong><div class="rt-bar" title="' + pct + '%"><span style="width:' + pct + '%"></span></div>' +
              '<div class="rt-dim" style="font-size:.62rem">' + pct + '%</div></div>' +
              '<div style="min-width:0;flex:1"><div class="rt-result-title">' + itemLink(item) + '</div>' +
              '<div class="rt-meta">' + esc(item.d || item.fd) + ' · ' + esc(item.s) + ' · ' + stars(item.i) +
                (tracks[item.tr] ? ' · ' + esc(tracks[item.tr]) : '') + '</div>' +
              '<div class="rt-summary">' + esc(summaryOf(item)) + '</div>' +
              (bench || codePill ? '<div style="margin-top:.3rem">' + codePill + bench + '</div>' : '') +
              '<div class="rt-why">' + BI('일치', 'matched') + ' ' + Math.round(r.coverage * 100) + '% · ' +
                r.why.map(function (w) {
                  return '<b>' + esc(w.concept) + '</b>' + (w.term !== w.concept ? '→' + esc(w.term) : '') + ' (' +
                    w.fields.map(function (f) { return FIELD_LABELS[f][isEnglish() ? 1 : 0]; }).join('·') + ')';
                }).join(', ') + '</div>' +
              '</div></div></div>';
          }).join('') : '<div class="rt-empty">' + BI('일치하는 연구가 없습니다.', 'No matching work.') + '</div>');
        relang();
      }
      document.getElementById('rt-go').addEventListener('click', run);
      q.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); run(); }
      });
      ['rt-days', 'rt-track', 'rt-imp', 'rt-code', 'rt-recency'].forEach(function (id) {
        document.getElementById(id).addEventListener('change', function () { if (q.value.trim()) run(); });
      });
      if (q.value) run();
      relang();
    }).catch(function (error) { failed(panel, error); });
  }
  RENDERERS.search = renderSearch;

  // Other tabs can send a term to the search tab.
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('[data-rt-search]');
    if (!button) return;
    var query = button.getAttribute('data-rt-search');
    rendered.search = false;
    history.replaceState(null, '', window.location.pathname + '#tab=search&q=' + encodeURIComponent(query));
    select('search', false);
  });

  // -------------------------------------------------------------- benchmarks

  function renderBench(panel) {
    loading(panel);
    loadJson('research_index.json').then(function (data) {
      var rows = [];
      var embodiments = {}, backbones = {}, heads = {};
      data.items.forEach(function (item) {
        var f = item.f;
        if (!f) return;
        (f.benchmarks || []).forEach(function (bm) { rows.push({ item: item, b: bm }); });
        (f.embodiments || []).forEach(function (e) {
          if (e.status !== 'verified') return;
          var key = displayText(e.name);
          embodiments[key] = (embodiments[key] || 0) + 1;
        });
        var p = f.policy || {};
        if (p.backbone && p.backbone.status === 'verified') {
          var name = displayText(p.backbone.value);
          backbones[name] = (backbones[name] || 0) + 1;
        }
        if (p.action_head && p.action_head.status === 'verified') {
          heads[p.action_head.value] = (heads[p.action_head.value] || 0) + 1;
        }
      });
      panel.innerHTML =
        '<div class="rt-card"><h3>' + BI('벤치마크별 저자 보고 수치', 'Author-reported results by benchmark') + '</h3>' +
        '<p class="rt-note">' + BI(
          '논문 원문에서 인용구와 함께 추출한 수치입니다. ✓는 인용구가 원문에 실제로 있고 수치가 그 인용구 안에 있음을 프로그램으로 확인했다는 뜻이며, ⚠는 확인되지 않은 값입니다(마우스를 올리면 인용구와 사유가 보입니다). 실험 조건·평가 프로토콜이 논문마다 달라 직접 비교에는 주의하세요.',
          'Numbers extracted with a verbatim quote from each paper. ✓ means a program confirmed the quote occurs in the paper and contains the value; ⚠ marks values that did not pass (hover for the quote and reason). Protocols differ between papers, so compare with care.') + '</p>' +
        '<div class="rt-controls">' +
          '<input class="rt-input" id="rt-bfilter" placeholder="벤치마크·방법 필터 (예: LIBERO, CALVIN)" aria-label="filter">' +
          '<label class="rt-check"><input type="checkbox" id="rt-bunv"> ' + BI('미검증(⚠) 포함', 'include unverified (⚠)') + '</label>' +
        '</div></div>' +
        '<div id="rt-bgroups"></div>' +
        '<div class="rt-grid">' +
          freqCard(BI('실험 로봇 기종 (✓만)', 'Robots used (✓ only)'), embodiments) +
          freqCard(BI('정책 Backbone (✓만)', 'Policy backbones (✓ only)'), backbones) +
          freqCard(BI('Action head (✓만)', 'Action heads (✓ only)'), heads, function (k) { return k.replace(/_/g, ' '); }) +
        '</div>';
      function draw() {
        var filter = document.getElementById('rt-bfilter').value.trim().toLowerCase();
        var withUnverified = document.getElementById('rt-bunv').checked;
        var groups = {};
        rows.forEach(function (row) {
          if (!withUnverified && row.b.status !== 'verified') return;
          var hay = (row.b.benchmark_canonical + ' ' + row.b.benchmark + ' ' + row.b.method + ' ' + row.item.t).toLowerCase();
          if (filter && hay.indexOf(filter) === -1) return;
          var key = displayText(row.b.benchmark_canonical || row.b.benchmark) + ' — ' + row.b.metric.toLowerCase();
          (groups[key] = groups[key] || []).push(row);
        });
        var keys = Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length || a.localeCompare(b); });
        var host = document.getElementById('rt-bgroups');
        if (!keys.length) {
          host.innerHTML = '<div class="rt-card rt-empty">' + BI('표시할 수치가 없습니다. 구조화 결과는 이 기능을 켠 날 이후의 카드부터 쌓입니다.',
            'No results to show. Structured results accumulate from the day this stage was enabled.') + '</div>';
          relang();
          return;
        }
        host.innerHTML = keys.map(function (key) {
          var list = groups[key].slice();
          var lowerBetter = list.every(function (r) { return r.b.higher_is_better === false; });
          list.sort(function (a, b) { return lowerBetter ? (+a.b.value - +b.b.value) : (+b.b.value - +a.b.value); });
          return '<div class="rt-card"><div class="rt-group-head"><h3>' + esc(key) + '</h3><span class="rt-dim" style="font-size:.7rem">' +
            list.length + BI('개 결과', ' results') + (lowerBetter ? ' · ↓ better' : '') + '</span></div>' +
            '<div class="rt-table-wrap"><table class="rt-table"><thead><tr>' +
              '<th>' + BI('값', 'Value') + '</th><th>' + BI('방법', 'Method') + '</th><th>' + BI('논문', 'Paper') + '</th>' +
              '<th class="rt-hide-sm">' + BI('비교 대상', 'Baseline') + '</th><th class="rt-hide-sm">' + BI('환경', 'Setting') + '</th>' +
              '<th class="rt-hide-sm">' + BI('날짜', 'Date') + '</th></tr></thead><tbody>' +
            list.map(function (row, i) {
              var bm = row.b;
              return '<tr class="' + (bm.status === 'verified' ? '' : 'rt-unverified') + '">' +
                '<td class="rt-num' + (i === 0 ? ' rt-best' : '') + '">' + esc(bm.value + (bm.unit || '')) + marker(bm) + '</td>' +
                '<td>' + esc(displayText(bm.method) || '—') + '</td>' +
                '<td>' + itemLink(row.item) + (bm.benchmark !== bm.benchmark_canonical ? '<div class="rt-dim">' + esc(displayText(bm.benchmark)) + '</div>' : '') + '</td>' +
                '<td class="rt-num rt-hide-sm">' + (bm.baseline_value ? esc(displayText(bm.baseline || '')) + ' ' + esc(bm.baseline_value + (bm.unit || '')) : '—') + '</td>' +
                '<td class="rt-hide-sm">' + esc({ real_robot: 'real', simulation: 'sim' }[bm.setting] || '—') + '</td>' +
                '<td class="rt-num rt-hide-sm">' + esc(row.item.d || row.item.fd) + '</td></tr>';
            }).join('') + '</tbody></table></div></div>';
        }).join('');
        relang();
      }
      document.getElementById('rt-bfilter').addEventListener('input', draw);
      document.getElementById('rt-bunv').addEventListener('change', draw);
      draw();
    }).catch(function (error) { failed(panel, error); });
  }
  RENDERERS.bench = renderBench;

  function freqCard(title, counts, label) {
    var keys = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; }).slice(0, 25);
    return '<div class="rt-card"><h3>' + title + '</h3>' + (keys.length ? keys.map(function (k) {
      var text = label ? label(k) : k;
      return '<button class="rt-pill" type="button" data-rt-search="' + esc(text) + '" title="검색 / search">' +
        esc(text) + ' <b>' + counts[k] + '</b></button>';
    }).join('') : '<div class="rt-empty">—</div>') + '</div>';
  }

  // -------------------------------------------------------------------- code

  function renderCode(panel) {
    loading(panel);
    loadJson('research_index.json').then(function (data) {
      var groups = { readme_only: [], code_available: [], not_found: [], unchecked: [] };
      data.items.forEach(function (item) {
        var code = item.f && item.f.code;
        if (code && groups[code.status]) groups[code.status].push(item);
        else if (item.a && item.a.code) groups.unchecked.push(item);
      });
      function list(items, kind) {
        if (!items.length) return '<div class="rt-empty">—</div>';
        return '<div class="rt-table-wrap"><table class="rt-table"><thead><tr><th>' + BI('논문', 'Paper') + '</th><th>' + BI('레포', 'Repository') +
          '</th><th class="rt-hide-sm">' + BI('날짜', 'Date') + '</th></tr></thead><tbody>' +
          items.slice(0, 300).map(function (item) {
            var code = (item.f && item.f.code) || {};
            var url = code.url || (item.a && item.a.code) || '';
            var detail = kind === 'code_available' && code.source_files ? ' <span class="rt-dim">(' + code.source_files + ' src)</span>' : '';
            return '<tr><td>' + itemLink(item) + '</td><td>' + (url ? '<a href="' + esc(url) + '" target="_blank" rel="noopener">' +
              esc(url.replace(/^https?:\/\/(www\.)?github\.com\//, '')) + '</a>' : '—') + detail +
              (code.checked_at ? '<div class="rt-dim">' + BI('확인', 'checked') + ' ' + esc(code.checked_at) + '</div>' : '') +
              '</td><td class="rt-num rt-hide-sm">' + esc(item.d || item.fd) + '</td></tr>';
          }).join('') + '</tbody></table></div>';
      }
      panel.innerHTML =
        '<div class="rt-card"><h3>' + BI('코드 공개 상태', 'Code release status') + '</h3><p class="rt-note">' + BI(
          'GitHub API로 레포 파일 트리를 확인해, 소스 파일(.py, .cpp, .ipynb 등)이 하나도 없으면 "README만 있음"으로 표시합니다. 웹사이트·이미지 폴더(docs, static, assets 등)의 파일은 코드로 세지 않습니다. 발행 당일 기준이므로 이후 코드가 올라왔을 수 있습니다.',
          'The GitHub API tree is checked; a repository with no source files (.py, .cpp, .ipynb, ...) is marked "README only". Website/media folders (docs, static, assets, ...) do not count as code. Status is as of the publication day; code may have appeared since.') + '</p>' +
          '<span class="rt-pill rt-pill-warn">⚠ README only ' + groups.readme_only.length + '</span>' +
          '<span class="rt-pill rt-pill-ok">✓ code ' + groups.code_available.length + '</span>' +
          '<span class="rt-pill">✕ missing/private ' + groups.not_found.length + '</span>' +
          '<span class="rt-pill">? unchecked ' + groups.unchecked.length + '</span></div>' +
        '<div class="rt-card"><h3>⚠ ' + BI('README만 있는 레포 (코드 미공개)', 'README-only repositories (no code yet)') + '</h3>' + list(groups.readme_only, 'readme_only') + '</div>' +
        '<div class="rt-card"><h3>✓ ' + BI('코드 공개', 'Code released') + '</h3>' + list(groups.code_available, 'code_available') + '</div>' +
        (groups.not_found.length ? '<div class="rt-card"><h3>✕ ' + BI('레포 없음/비공개', 'Missing or private') + '</h3>' + list(groups.not_found, 'not_found') + '</div>' : '') +
        (groups.unchecked.length ? '<div class="rt-card"><h3>? ' + BI('확인 전 코드 링크 (기능 도입 이전 카드)', 'Code links not yet checked (cards before this check)') + '</h3>' + list(groups.unchecked, 'unchecked') + '</div>' : '');
      relang();
    }).catch(function (error) { failed(panel, error); });
  }
  RENDERERS.code = renderCode;

  // -------------------------------------------------------------- openreview

  function renderOpenReview(panel) {
    loading(panel);
    loadJson('openreview.json').then(function (data) {
      var status = data.status || 'error';
      var notice = {
        auth_required: ['OpenReview가 비로그인 조회를 막아 이번 수집은 건너뛰었습니다. 서버에 OPENREVIEW_USERNAME/OPENREVIEW_PASSWORD(또는 OPENREVIEW_TOKEN)를 설정하세요.',
          'OpenReview blocked anonymous queries, so this run was skipped. Set OPENREVIEW_USERNAME/OPENREVIEW_PASSWORD (or OPENREVIEW_TOKEN) on the server.'],
        login_failed: ['OpenReview 로그인에 실패했습니다. 서버의 계정 설정을 확인하세요.', 'OpenReview login failed. Check the server credentials.'],
        error: ['OpenReview 수집 중 오류가 발생했습니다.', 'OpenReview collection failed.']
      }[status];
      var items = data.items || [];
      panel.innerHTML =
        '<div class="rt-banner">⚠ ' + BI(
          '심사 중인 투고작입니다. 피어리뷰를 통과한 결과가 아니며 내용·수치가 바뀌거나 철회될 수 있어 본 다이제스트와 분리해 보여줍니다. 점수는 공개된 리뷰가 있을 때만 표시됩니다.',
          'Submissions under review. They have not passed peer review and may change or be withdrawn, so they are kept apart from the digest. Ratings appear only once reviews are public.') + '</div>' +
        (notice ? '<div class="rt-banner">' + BI(notice[0], notice[1]) +
          (data.last_success ? ' <span class="rt-dim">(' + BI('마지막 성공', 'last success') + ' ' + esc(data.last_success) + ')</span>' : '') + '</div>' : '') +
        '<div class="rt-card"><div class="rt-group-head"><h3>' + BI('로봇 관련 투고작', 'Robotics submissions') + ' ' + items.length + '</h3>' +
          '<span class="rt-dim" style="font-size:.7rem">' + (data.venues || []).map(function (v) {
            return esc(v.label) + ': ' + v.robotics + '/' + v.submissions;
          }).join(' · ') + '</span></div>' +
          '<div class="rt-controls"><input class="rt-input" id="rt-orq" placeholder="제목·초록·키워드 필터" aria-label="filter">' +
          '<select class="rt-select" id="rt-ors" aria-label="정렬"><option value="relevance">' + 'Robotics 관련도 / relevance' + '</option>' +
          '<option value="rating">리뷰 점수 / rating</option><option value="reviews">리뷰 수 / reviews</option></select></div>' +
          '<div id="rt-orlist"></div></div>';
      function draw() {
        var q = document.getElementById('rt-orq').value.trim().toLowerCase();
        var sort = document.getElementById('rt-ors').value;
        var list = items.filter(function (it) {
          return !q || (it.title + ' ' + it.abstract + ' ' + (it.keywords || []).join(' ')).toLowerCase().indexOf(q) !== -1;
        });
        list.sort(function (a, b) {
          if (sort === 'rating') return (b.rating_mean || -1) - (a.rating_mean || -1);
          if (sort === 'reviews') return (b.review_count || 0) - (a.review_count || 0);
          return b.relevance - a.relevance;
        });
        document.getElementById('rt-orlist').innerHTML = list.length ? list.slice(0, 300).map(function (it) {
          var rating = it.rating_mean != null
            ? '<span class="rt-pill rt-pill-ok">' + BI('평균 ', 'avg ') + esc(it.rating_mean) + ' (' + esc((it.ratings || []).join('/')) + ')</span>'
            : '<span class="rt-pill">' + BI('리뷰 미공개', 'no public reviews') + '</span>';
          return '<div class="rt-result"><div class="rt-result-title"><a href="' + esc(it.url) + '" target="_blank" rel="noopener">' + esc(it.title) + '</a></div>' +
            '<div class="rt-meta">' + esc(it.venue) + (it.submitted ? ' · ' + esc(it.submitted) : '') + ' · ' + BI('심사 중', 'under review') + '</div>' +
            '<div style="margin-top:.3rem">' + rating + (it.tags || []).map(function (t) { return '<span class="rt-pill">' + esc(t.replace(/_/g, ' ')) + '</span>'; }).join('') + '</div>' +
            '<details class="rt-summary"><summary>' + BI('초록', 'Abstract') + '</summary>' + esc(it.abstract) + '</details></div>';
        }).join('') : '<div class="rt-empty">' + BI('표시할 투고작이 없습니다.', 'No submissions to show.') + '</div>';
        relang();
      }
      document.getElementById('rt-orq').addEventListener('input', draw);
      document.getElementById('rt-ors').addEventListener('change', draw);
      draw();
    }).catch(function (error) { failed(panel, error); });
  }
  RENDERERS.openreview = renderOpenReview;

  // Exposed for tests and the browser console.
  window.GAIL_research = { parseQuery: parseQuery, buildDocs: buildDocs, search: search, displayText: displayText };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', install);
  } else {
    install();
  }
})();
