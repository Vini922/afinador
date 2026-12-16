(function(){
  'use strict';
  /* Pronuncia da letra (15/12/2026).
     Na tela da musica, o botao "Pronúncia" (menu Mais, ao lado de Tradução) mostra, embaixo de cada linha em ingles,
     como ela soa. Dois jeitos de ler: "Em português" (aportuguesada, ex.: "ai uána rrould iór rrénd") e
     "AFI" (alfabeto fonetico internacional, ex.: "aɪ ˈwɑnə hoʊld jɔɹ hænd"), ou os dois.
     A pronuncia vem do dicionario de pronuncia do ingles da Carnegie Mellon (CMUdict, licenca BSD), guardado no
     arquivo pronuncia-en.txt do Palco Offline (GitHub). Nao usa chave, conta nem custo.
     A letra original nao muda: a pronuncia e calculada na hora, no aparelho, e nao vai para o banco.
     No Palco Offline o dicionario fica guardado no aparelho (funciona sem internet).
     15/12/2026 (b): tudo num botao so. "Pronúncia" abre um painel com mostrar/esconder, jeito de ler, e "Ouvir":
     a voz do proprio aparelho (Web Speech, sem chave nem custo) le cada verso em ingles, com pausar, parar e velocidade;
     tocar numa linha verde le so aquele verso. */
  if (window.__cpPron) return;
  var DICT_URL = /(^|\.)github\.io$/.test(location.hostname)
    ? 'pronuncia-en.txt'
    : 'https://vini922.github.io/afinador/CifraPalcoOffline/pronuncia-en.txt';
  var tries = 0;
  function $i(id){ return document.getElementById(id); }
  function log(e){ try { console.error('cpPron', e); } catch (_) {} }
  function on(fn){ return function(){ try { return fn.apply(this, arguments); } catch (e) { log(e); } }; }
  var mem = {};
  function sget(k){ try { var v = localStorage.getItem(k); return v === null ? mem[k] : v; } catch (e) { return mem[k]; } }
  function sset(k, v){ mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }

  /* ---------- nucleo: dicionario CMU -> pronuncia em portugues / AFI ---------- */
  var VOW = { AA:1, AE:1, AH:1, AO:1, AW:1, AY:1, EH:1, ER:1, EY:1, IH:1, IY:1, OW:1, OY:1, UH:1, UW:1 };
  // vogal tonica (palavra com 2+ silabas)
  var PT_TON = { AA:'á', AE:'é', AH:'â', AO:'ó', AW:'áu', AY:'ái', EH:'é', ER:'âr', EY:'êi', IH:'í', IY:'í', OW:'ôu', OY:'ói', UH:'ú', UW:'ú' };
  // vogal atona
  var PT_ATO = { AA:'a', AE:'é', AH:'a', AO:'o', AW:'au', AY:'ai', EH:'e', ER:'er', EY:'ei', IH:'i', IY:'i', OW:'ou', OY:'oi', UH:'u', UW:'u' };
  // palavra de uma silaba: acento so onde muda o som da vogal
  var PT_MONO = { AA:'a', AE:'é', AH:'â', AO:'ó', AW:'au', AY:'ai', EH:'é', ER:'âr', EY:'ei', IH:'i', IY:'i', OW:'ou', OY:'oi', UH:'u', UW:'u' };
  var PT_CON = { B:'b', CH:'tch', D:'d', DH:'d', F:'f', G:'g', HH:'rr', JH:'dj', K:'k', L:'l', M:'m', N:'n', NG:'ng', P:'p', R:'r',
    S:'s', SH:'ch', T:'t', TH:'t', V:'v', W:'u', Y:'i', Z:'z', ZH:'j' };
  var IPA_V = { AA:'ɑ', AE:'æ', AO:'ɔ', AW:'aʊ', AY:'aɪ', EH:'ɛ', EY:'eɪ', IH:'ɪ', IY:'i', OW:'oʊ', OY:'ɔɪ', UH:'ʊ', UW:'u' };
  var IPA_C = { B:'b', CH:'tʃ', D:'d', DH:'ð', F:'f', G:'ɡ', HH:'h', JH:'dʒ', K:'k', L:'l', M:'m', N:'n', NG:'ŋ', P:'p', R:'ɹ',
    S:'s', SH:'ʃ', T:'t', TH:'θ', V:'v', W:'w', Y:'j', Z:'z', ZH:'ʒ' };
  // inicios de silaba possiveis em ingles (para pôr o acento do AFI no lugar certo)
  var ONSET2 = ' pl pr pj bl br bj tr tw dr dw kl kr kw kj ɡl ɡr ɡw fl fr fj θr θw ʃr sp st sk sm sn sl sw mj nj hj vj lj ';
  var ONSET3 = ' spl spr spj str skr skw skl skj ';

  function parseDict(text) {
    var map = Object.create(null), syms = null, lines = text.split('\n');
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (!ln) continue;
      if (ln.charAt(0) === '#') { if (/^#AA0 /.test(ln)) syms = ln.slice(1).trim().split(' '); continue; }
      var sp = ln.indexOf(' ');
      if (sp > 0) map[ln.slice(0, sp)] = ln.slice(sp + 1);
    }
    if (!syms) throw new Error('dicionário de pronúncia sem tabela');
    var chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!$%&*+-./:;<=>?@^_~', dec = {};
    for (var j = 0; j < syms.length; j++) dec[chars.charAt(j)] = syms[j];
    return { map: map, dec: dec, size: Object.keys(map).length };
  }
  function phonesOf(D, w) {
    var c = D.map[w];
    if (c === undefined) return null;
    var out = [];
    for (var i = 0; i < c.length; i++) out.push(D.dec[c.charAt(i)]);
    return out;
  }
  var EXTRA = { "'em": ['AH0', 'M'], "'n'": ['AH0', 'N'], "n'": ['AH0', 'N'], "o'": ['AH0'], "'til": ['T', 'IH1', 'L'], "til": ['T', 'IH1', 'L'],
    "ya": ['Y', 'AH0'], "yeah": ['Y', 'EH1'], "y'all": ['Y', 'AO1', 'L'], "c'mon": ['K', 'M', 'AA1', 'N'], "gotta": ['G', 'AA1', 'T', 'AH0'],
    "outta": ['AW1', 'T', 'AH0'], "kinda": ['K', 'AY1', 'N', 'D', 'AH0'], "sorta": ['S', 'AO1', 'R', 'T', 'AH0'], "lotta": ['L', 'AA1', 'T', 'AH0'],
    "gimme": ['G', 'IH1', 'M', 'IY0'], "lemme": ['L', 'EH1', 'M', 'IY0'], "dunno": ['D', 'AH0', 'N', 'OW1'], "ain't": ['EY1', 'N', 'T'],
    "whoa": ['W', 'OW1'], "woah": ['W', 'OW1'], "ooh": ['UW1'], "oooh": ['UW1'], "ah": ['AA1'], "aah": ['AA1'], "uh": ['AH1'], "hey": ['HH', 'EY1'],
    "na": ['N', 'AA1'], "la": ['L', 'AA1'], "da": ['D', 'AA1'], "sha": ['SH', 'AA1'], "doo": ['D', 'UW1'], "woo": ['W', 'UW1'] };
  // procura a palavra; tenta formas cantadas (lovin', 's, rock-n-roll...) antes de desistir
  function lookup(D, raw) {
    var w = String(raw).toLowerCase().replace(/[’‘`´]/g, "'");
    var p = phonesOf(D, w);
    if (p) return p;
    if (EXTRA[w]) return EXTRA[w].slice();
    var t = w.replace(/^'+|'+$/g, '');
    if (t !== w && t) {
      p = phonesOf(D, t) || (EXTRA[t] && EXTRA[t].slice());
      if (p) return p;
    }
    if (/in'$/.test(w)) {                       // lovin' -> loving, com "n" no fim
      p = phonesOf(D, w.slice(0, -1) + 'g');
      if (p && p[p.length - 1] === 'NG') { p[p.length - 1] = 'N'; return p; }
    }
    if (/[a-z]in$/.test(w) && w.length > 4) {   // lovin (sem apostrofo)
      p = phonesOf(D, w + 'g');
      if (p && p[p.length - 1] === 'NG') { p[p.length - 1] = 'N'; return p; }
    }
    var m = /^(.+)'s$/.exec(t) || /^(.+s)'$/.exec(t);
    if (m) {
      p = phonesOf(D, m[1]);
      if (p) { if (!/s'$/.test(t)) p.push(/^(P|T|K|F|TH)$/.test(p[p.length - 1]) ? 'S' : 'Z'); return p; }
    }
    if (/(.)\1\1/.test(t)) return lookup(D, t.replace(/(.)\1{2,}/g, '$1$1'));   // yeeeah, ooooh
    return null;
  }

  function isVow(ph) { return !!VOW[ph.slice(0, 2)] && /\d$/.test(ph); }
  function base(ph) { return ph.replace(/\d$/, ''); }

  function wordPt(ph) {
    var nV = 0, i;
    for (i = 0; i < ph.length; i++) if (isVow(ph[i])) nV++;
    var seg = [];
    for (i = 0; i < ph.length; i++) {
      var p = ph[i], b = base(p);
      if (isVow(p)) {
        var s = p.slice(-1), v;
        if (nV === 1) v = s === '0' ? PT_ATO[b] : (b === 'UW' && i > 0 && ph[i - 1] === 'Y') ? 'ú' : PT_MONO[b];
        else v = s === '1' ? PT_TON[b] : PT_ATO[b];
        seg.push({ v: true, t: v });
      } else {
        var c = PT_CON[b] || '';
        if (b === 'NG' && i + 1 < ph.length && /^(K|G)$/.test(ph[i + 1])) c = 'n';
        seg.push({ v: false, t: c, b: b });
      }
    }
    for (i = 0; i < seg.length; i++) {
      var g = seg[i];
      if (g.v) continue;
      var nx = seg[i + 1], pv = seg[i - 1];
      if (g.b === 'G' && nx && nx.v && /^[eéêiíy]/.test(nx.t)) g.t = 'gu';
      if (g.b === 'S' && nx && nx.v && pv && pv.v) g.t = 'ss';
      if (g.b === 'R' && pv && !pv.v && pv.b === 'R') g.t = '';
    }
    return seg.map(function (x) { return x.t; }).join('');
  }

  function wordIpa(ph) {
    var out = [], vIdx = [], i, stressAt = -1, nV = 0;
    for (i = 0; i < ph.length; i++) {
      var p = ph[i], b = base(p);
      if (isVow(p)) {
        var s = p.slice(-1);
        nV++;
        if (s === '1' && stressAt < 0) stressAt = out.length;
        if (b === 'AH') out.push(s === '1' ? 'ʌ' : 'ə');
        else if (b === 'ER') out.push(s === '1' ? 'ɝ' : 'ɚ');
        else out.push(IPA_V[b] || '');
        vIdx.push(out.length - 1);
      } else out.push(IPA_C[b] || '');
    }
    if (nV > 1 && stressAt > 0) {
      // recua o acento até o inicio da silaba (as consoantes antes da vogal que podem começar silaba)
      var k = stressAt, cons = [];
      while (k > 0 && vIdx.indexOf(k - 1) < 0) { k--; cons.unshift(out[k]); }
      var take = 0;
      if (cons.length >= 1) take = 1;
      if (cons.length >= 2 && ONSET2.indexOf(' ' + cons.slice(-2).join('') + ' ') >= 0) take = 2;
      if (cons.length >= 3 && ONSET3.indexOf(' ' + cons.slice(-3).join('') + ' ') >= 0) take = 3;
      // primeira silaba da palavra: o acento vai no comeco
      var at = (k === 0) ? 0 : stressAt - take;
      out.splice(at, 0, 'ˈ');
    } else if (nV > 1 && stressAt === 0) out.unshift('ˈ');
    return out.join('');
  }

  var WORD_RE = /[A-Za-zÀ-ÿ’'‘`]+/g;
  // converte uma linha da letra; palavra que o dicionario nao conhece fica como esta escrita
  function convertLine(D, line, fmt) {
    var unknown = 0, known = 0;
    var txt = String(line).replace(WORD_RE, function (w) {
      if (!/[A-Za-z]/.test(w)) return w;
      var lead = (/^['’‘`]+/.exec(w) || [''])[0], core = w.slice(lead.length);
      var ph = lookup(D, w) || (lead ? lookup(D, core) : null);
      if (!ph) {
        var trail = (/['’‘`]+$/.exec(core) || [''])[0];
        if (trail) ph = lookup(D, core.slice(0, -trail.length));
        if (!ph) { unknown++; return w; }
      }
      known++;
      return fmt === 'ipa' ? wordIpa(ph) : wordPt(ph);
    });
    return { text: txt, known: known, unknown: unknown };
  }

  /* ---------- estado ---------- */
  /* 16/12 (b): cada musica guarda a sua pronuncia (ligada, jeito de ler, "Na letra"); nada passa de uma musica para outra.
     Fica neste aparelho, numa lista por musica (cp_pron_songs). */
  var SKEY = 'cp_pron_songs';
  function smap(){ try { var o = JSON.parse(sget(SKEY) || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function sid(){ try { return (typeof viewState === 'object' && viewState.activeSongId) ? String(viewState.activeSongId) : ''; } catch (e) { return ''; } }
  function sgetS(k){ var id = sid(); if (!id) return ''; var e = smap()[id]; return e && typeof e[k] === 'string' ? e[k] : ''; }
  function ssetS(k, v){
    var id = sid(); if (!id || id === '__proto__') return;
    var m = smap(), e = (m[id] && typeof m[id] === 'object') ? m[id] : {};
    if (v) e[k] = v; else delete e[k];
    if (Object.keys(e).length) m[id] = e; else delete m[id];
    sset(SKEY, JSON.stringify(m));
  }
  function isOn(){ return sgetS('on') === '1'; }
  function fmt(){ var f = sgetS('fmt'); return f === 'ipa' || f === 'both' ? f : 'pt'; }
  var dict = null, loading = null, failedAt = 0, cache = Object.create(null);

  function loadDict(){
    if (dict) return Promise.resolve(dict);
    if (loading) return loading;
    loading = fetch(DICT_URL, { cache: 'force-cache' }).then(function(r){
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function(t){ dict = parseDict(t); loading = null; return dict; })
      .catch(function(e){ loading = null; failedAt = Date.now(); throw e; });
    return loading;
  }

  function convert(line, f){
    var k = f + '\u0001' + line;
    if (cache[k] === undefined) cache[k] = convertLine(dict, line, f);
    return cache[k];
  }

  /* ---------- desenho: linha de pronuncia embaixo da linha da letra ---------- */
  function sideTr(){
    try {
      return !!(appState.showTranslation && localStorage.getItem('cp_tr_side') === '1' && window.innerWidth >= 900 &&
        !(typeof colsOn === 'function' && colsOn()));
    } catch (e) { return false; }
  }
  var LYR = /<div data-line="(\d+)">((?:(?!<\/?div)[\s\S])*)<\/div>/g;
  function addPron(html, content){
    if (!isOn() || !dict || !html) return html;
    var lines = sanitizeCifraText(content).split('\n'), f = fmt(), side = sideTr();
    var out = '', last = 0, m;
    LYR.lastIndex = 0;
    while ((m = LYR.exec(html))) {
      var inner = m[2], raw = lines[Number(m[1])];
      if (raw == null || /^<span class="section-tag"/.test(inner) || !isLyricLine(raw) || !isLikelyEnglish(raw)) continue;
      var indent = (raw.match(/^\s*/) || [''])[0], body = raw.trim().replace(/\s+/g, ' ');
      var add = '';
      if (f !== 'ipa') { var p = convert(body, 'pt'); if (p.known && p.text.toLowerCase() !== body.toLowerCase()) add += '<div class="pron-line" data-pl="' + m[1] + '">' + esc(indent + p.text) + '</div>'; }
      if (f !== 'pt') { var q = convert(body, 'ipa'); if (q.known) add += '<div class="pron-line pron-ipa" data-pl="' + m[1] + '">' + esc(indent + q.text) + '</div>'; }
      if (!add) continue;
      var end = LYR.lastIndex;
      if (side) {
        var TR = '<div class="translation-line">';
        if (html.substr(end, TR.length) === TR) { var e2 = html.indexOf('</div>', end); if (e2 > 0) end = e2 + 6; }
      }
      out += html.slice(last, end) + add;
      last = end;
      LYR.lastIndex = end;
    }
    return last ? out + html.slice(last) : html;
  }

  function redraw(){
    if (typeof viewState !== 'object' || viewState.currentView !== 'stage') return;
    var a = typeof captureScrollAnchor === 'function' ? captureScrollAnchor() : null;
    renderStageView();
    if (typeof restoreScrollAnchor === 'function') restoreScrollAnchor(a);
  }

  function englishLines(){
    var s = findSong(viewState.activeSongId); if (!s) return 0;
    var ver = getActiveVersionData(s); if (!ver) return 0;
    return sanitizeCifraText(ver.content).split('\n').filter(function(l){ return isLyricLine(l) && isLikelyEnglish(l); }).length;
  }

  function ensure(fromToggle, quiet){
    if (!isOn() || dict) return;
    if (!fromToggle && Date.now() - failedAt < 60000) return;
    if (fromToggle) showToast('Carregando o dicionário de pronúncia…');
    loadDict().then(function(){
      redraw();
      if (fromToggle) {
        var n = englishLines();
        if (!n) showToast('Esta letra está em português: não há pronúncia em inglês para mostrar.');
        else if (!quiet) showToast(onMsg());
        if (pop) renderPop();
      }
    }).catch(function(e){
      log(e);
      showToast(navigator.onLine === false
        ? 'Sem internet: abra uma vez com internet para guardar o dicionário de pronúncia neste aparelho.'
        : 'Não foi possível carregar o dicionário de pronúncia (' + (e && e.message || 'erro') + '). Tente de novo.');
    });
  }

  /* ---------- ouvir: voz do Google (com internet), voz do aparelho como reserva ---------- */
  /* Mesma voz do Google Tradutor, sem chave e sem custo. Sem internet, ou se o Google nao responder,
     usa a voz do proprio aparelho (Web Speech), escolhendo uma voz natural em ingles. */
  var synth = window.speechSynthesis || null;
  var RATES = { '0.6': 'Bem devagar', '0.8': 'Devagar', '1': 'Normal' };
  function rate(){ var r = sget('cp_pron_rate'); return RATES[r] ? r : '1'; }
  function vozPref(){ return sget('cp_pron_voz') === 'aparelho' ? 'aparelho' : 'google'; }
  var gDown = 0;                       // quando o Google falhou (tenta de novo depois de 2 min)
  function offline(){ return navigator.onLine === false; }
  function useGoogle(){ return vozPref() === 'google' && !offline() && (Date.now() - gDown > 120000); }
  // o mesmo servico do Google que ja traduz as linhas (translate.googleapis.com); o outro endereco e reserva
  var G_URLS = ['https://translate.googleapis.com/translate_tts?client=gtx&ie=UTF-8&tl=en&q=',
                'https://translate.google.com/translate_tts?ie=UTF-8&tl=en&client=tw-ob&q='];
  var gHost = 0;
  function gUrl(t){ return G_URLS[gHost] + encodeURIComponent(t); }
  function gNext(){ if (gHost < G_URLS.length - 1) { gHost++; return true; } gHost = 0; return false; }
  var gEl = null;
  // o Google recusa a voz quando a pagina manda o proprio endereco junto (Referer); sem ele, toca
  function noRef(){
    try {
      var m = document.querySelector('meta[name="referrer"]');
      if (m && m.getAttribute('content') === 'no-referrer') return;
      if (!m) { m = document.createElement('meta'); m.setAttribute('name', 'referrer'); (document.head || document.documentElement).appendChild(m); }
      m.setAttribute('content', 'no-referrer');
    } catch (e) {}
  }
  function gAudio(){
    noRef();
    if (!gEl) { gEl = new Audio(); gEl.preload = 'auto'; try { gEl.setAttribute('playsinline', ''); } catch (e) {} }
    return gEl;
  }
  function gSet(a, t, r){
    a.src = gUrl(t);
    try { a.defaultPlaybackRate = r; a.playbackRate = r; a.preservesPitch = true; a.webkitPreservesPitch = true; } catch (e) {}
  }

  var NOVELTY = /^(albert|bad news|bahh|bells|boing|bubbles|cellos|deranged|good news|hysterical|jester|junior|organ|pipe organ|ralph|superstar|trinoids|whisper|wobble|zarvox|fred|kathy|princess|bruce|agnes|vicki|victoria)\b/i;
  var GOOD = /^(google us english|google uk english|samantha|ava|allison|susan|alex|karen|daniel|moira|tessa|serena|evan|nathan|joelle|zoe|microsoft (aria|jenny|guy|zira|david))/i;
  var voice = null;
  function pickVoice(){
    if (!synth || voice) return voice;
    var vs = [];
    try { vs = synth.getVoices() || []; } catch (e) {}
    var en = vs.filter(function(v){ return /^en([-_]|$)/i.test(v.lang || '') && !NOVELTY.test(v.name || ''); });
    function pick(re){ var l = en.filter(function(v){ return re.test(v.lang); }); return l.filter(function(v){ return GOOD.test(v.name || ''); })[0] || l.filter(function(v){ return v.localService; })[0] || l[0]; }
    voice = pick(/^en[-_]US/i) || pick(/^en[-_]GB/i) || en[0] || null;
    return voice;
  }
  if (synth && synth.addEventListener) synth.addEventListener('voiceschanged', function(){ voice = null; });
  function devSay(text, r, cb){
    if (!synth) { showToast('Este navegador não tem leitura em voz alta.'); return null; }
    var v = pickVoice(), u = new SpeechSynthesisUtterance(text);
    u.lang = v ? v.lang : 'en-US'; if (v) u.voice = v; u.rate = r; u.pitch = 1;
    if (cb) { u.onstart = cb.start; u.onend = cb.end; u.onerror = cb.error; }
    synth.speak(u);
    return u;
  }

  var play = { state: 'idle', list: [], i: 0, single: false, song: null, token: 0, dog: 0, eng: null,
    loop: false, rep: 0, gapT: 0, inGap: false, t0: 0, lastN: null, scrollWas: false, keepT: 0 };

  function songLines(){
    if (typeof viewState !== 'object') return [];
    var s = findSong(viewState.activeSongId); if (!s) return [];
    var ver = getActiveVersionData(s); if (!ver) return [];
    var out = [];
    sanitizeCifraText(ver.content).split('\n').forEach(function(l, n){
      if (!isLyricLine(l) || !isLikelyEnglish(l)) return;
      var t = l.replace(/\(?\s*\b(?:x\s*\d+|\d+\s*x)\b\s*\)?/gi, ' ').replace(/[\[\]{}|_*~]/g, ' ').replace(/\s+/g, ' ').trim();
      if (!/[a-z]/i.test(t)) return;
      // o Google le no maximo ~200 letras por vez: verso longo vira pedacos
      while (t.length > 180) { var cut = t.lastIndexOf(' ', 180); if (cut < 60) cut = 180; out.push({ n: n, t: t.slice(0, cut) }); t = t.slice(cut).trim(); }
      if (t) out.push({ n: n, t: t });
    });
    return out;
  }

  function mark(n){
    var body = $i('stage-cifra-body');
    Array.prototype.forEach.call(document.querySelectorAll('.cp-pron-now'), function(el){ el.classList.remove('cp-pron-now'); });
    if (n == null || !body) return;
    var lyr = body.querySelector('[data-line="' + n + '"]');
    if (lyr) lyr.classList.add('cp-pron-now');
    Array.prototype.forEach.call(body.querySelectorAll('.pron-line[data-pl="' + n + '"]'), function(el){ el.classList.add('cp-pron-now'); });
    if (lyr && !play.single && lyr.getBoundingClientRect) {
      var r = lyr.getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight - 130) { try { lyr.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { lyr.scrollIntoView(); } }
    }
  }
  function curLine(){ var it = play.list[play.i]; return it ? it.n : null; }

  function halt(){
    play.token++; clearTimeout(play.dog); clearTimeout(play.gapT); play.inGap = false;
    try { if (synth) synth.cancel(); } catch (e) {}
    if (gEl) { try { gEl.pause(); } catch (e) {} }
  }
  function speakFrom(i){
    halt();
    try { if (window.__cpSayStop) window.__cpSayStop(); } catch (e) {}
    play.i = i; play.state = 'playing';
    if (useGoogle()) gFrom(i); else devFrom(i);
    sync();
  }

  // Google: um verso por vez no mesmo player (o iPhone so deixa tocar o mesmo player depois do primeiro toque)
  function gFrom(i){
    var t = play.token, a = gAudio(), it = play.list[i];
    play.eng = 'google'; play.i = i;
    if (!it) { finish(); return; }
    gSet(a, it.t, Number(rate()));
    var started = false;
    a.onplaying = function(){ if (t !== play.token) return; if (!started) play.t0 = Date.now(); started = true; mark(it.n); sync(); };
    a.onended = function(){ if (t !== play.token) return; if (i >= play.list.length - 1) done(); else gFrom(i + 1); };
    a.onerror = function(){ if (t !== play.token) return; gFail(i); };
    clearTimeout(play.dog);
    play.dog = setTimeout(function(){ if (t === play.token && !started && play.state === 'playing') gFail(i); }, 8000);
    var p; try { p = a.play(); } catch (e) { gFail(i); return; }
    if (p && p.catch) p.catch(function(err){
      if (t !== play.token) return;
      if (err && err.name === 'AbortError') return;
      gFail(i);
    });
    mark(it.n); sync();
  }
  function gFail(i){
    if (gNext() && play.state === 'playing') { halt(); play.state = 'playing'; gFrom(i); return; }
    gDown = Date.now();
    showToast(offline() ? 'Sem internet: usando a voz do aparelho.' : 'A voz do Google não respondeu agora: usando a voz do aparelho.');
    halt(); play.state = 'playing';
    devFrom(i); sync(); if (pop) renderPop();
  }

  function devFrom(i){
    play.eng = 'aparelho';
    if (!synth) { play.state = 'idle'; mark(null); sync(); showToast('Este navegador não tem leitura em voz alta.'); return; }
    var t = play.token;
    var r = Number(rate()), started = false;
    play.list.slice(i).forEach(function(it, k){
      devSay(it.t, r, {
        start: function(){ if (t !== play.token) return; if (!started || k === 0) play.t0 = Date.now(); started = true; play.i = i + k; mark(it.n); sync(); },
        end: function(){ if (t !== play.token) return; if (i + k >= play.list.length - 1) done(); },
        error: function(e){
          if (t !== play.token) return;
          var er = e && e.error;
          if (er === 'interrupted' || er === 'canceled') return;
          stop(); showToast('A leitura em voz alta não funcionou neste aparelho (' + (er || 'erro') + ').');
        }
      });
    });
    clearTimeout(play.dog);
    play.dog = setTimeout(function(){
      if (t !== play.token || started || play.state !== 'playing') return;
      stop();
      showToast('A voz não começou. Confira o volume e se o aparelho não está no silencioso, e toque de novo.');
    }, 6000);
  }
  function scrolling(){ try { return !!(viewState && viewState.isScrolling); } catch (e) { return false; } }
  function holdScroll(){ if (scrolling() && typeof stopAutoScroll === 'function') { try { stopAutoScroll(); return true; } catch (e) { log(e); } } return false; }
  function listen(){
    var l = songLines();
    if (!l.length) { showToast('Esta letra não tem linhas em inglês para ouvir.'); return; }
    clearTimeout(play.keepT);
    holdScroll(); play.scrollWas = false;        // a leitura inteira leva a letra junto; a rolagem fica parada
    play.list = l; play.single = false; play.loop = false; play.rep = 0; play.song = viewState.activeSongId;
    speakFrom(0);
  }
  // ouvir um verso (toque na linha verde ou na traducao); loop = ensaio: repete com uma pausa para cantar junto
  function listenLine(n, loop){
    var l = songLines().filter(function(it){ return it.n === n; });
    if (!l.length) return;
    clearTimeout(play.keepT);
    var was = play.state !== 'idle' && play.single ? play.scrollWas : false;
    play.scrollWas = holdScroll() || was;        // a rolagem para enquanto ouve e volta sozinha no fim
    play.list = l; play.single = true; play.loop = !!loop; play.rep = 1; play.lastN = n; play.song = viewState.activeSongId;
    speakFrom(0);
  }
  // fim do que estava tocando: no ensaio, espera o tempo do verso (sua vez de cantar) e repete
  function done(){
    if (!(play.single && play.loop && play.state === 'playing')) { finish(); return; }
    var t = play.token, dur = play.t0 ? Date.now() - play.t0 : 2500;
    var gap = Math.max(1500, Math.min(12000, Math.round(dur * 1.1 + 700)));
    clearTimeout(play.dog);
    play.inGap = true; sync();
    play.gapT = setTimeout(function(){
      if (t !== play.token || !play.loop || play.state !== 'playing') return;
      play.rep++; speakFrom(0);
    }, gap);
  }
  function backScroll(){
    var go = play.scrollWas; play.scrollWas = false;
    if (!go || scrolling()) return;
    try { if (viewState.currentView === 'stage' && viewState.activeSongId === play.song && typeof startAutoScroll === 'function') startAutoScroll(); } catch (e) { log(e); }
  }
  function pause(){
    if (play.state !== 'playing') return;
    if (play.eng === 'google' && gEl) {            // o Google pausa no meio do verso e continua dali
      play.token++; clearTimeout(play.dog);
      try { gEl.pause(); } catch (e) {}
    } else halt();
    play.state = 'paused'; sync();
  }
  function resume(){
    if (play.state !== 'paused') return;
    if (play.eng === 'google' && gEl && gEl.src && !gEl.ended && useGoogle()) {
      var t = ++play.token, i = play.i, a = gEl;
      play.state = 'playing';
      a.onplaying = function(){ if (t !== play.token) return; mark(curLine()); sync(); };
      a.onended = function(){ if (t !== play.token) return; if (i >= play.list.length - 1) done(); else gFrom(i + 1); };
      a.onerror = function(){ if (t !== play.token) return; gFail(i); };
      var p; try { p = a.play(); } catch (e) { gFail(i); return; }
      if (p && p.catch) p.catch(function(err){ if (t === play.token && !(err && err.name === 'AbortError')) gFail(i); });
      sync(); return;
    }
    speakFrom(play.i);
  }
  function stop(){
    var single = play.single;
    halt();
    play.state = 'idle'; play.single = false; play.loop = false; mark(null);
    clearTimeout(play.keepT); play.keepT = 0;
    if (single) backScroll(); else play.scrollWas = false;
    sync();
  }
  function finish(){
    clearTimeout(play.dog); clearTimeout(play.gapT); play.inGap = false;
    var single = play.single;
    play.state = 'idle'; play.single = false; play.loop = false; mark(null);
    if (single) {                                   // deixa a barrinha alguns segundos para repetir o verso
      clearTimeout(play.keepT);
      play.keepT = setTimeout(function(){ play.keepT = 0; sync(); }, 7000);
      backScroll();
    }
    sync();
  }
  function quit(){ clearTimeout(play.keepT); play.keepT = 0; stop(); }

  /* os botoes de ouvir da traducao (Palavra, Linha, Devagar e o vocabulario) usam a mesma voz */
  var sayTok = 0;
  function say(text, r){
    text = String(text || '').trim(); if (!text) return;
    r = Number(r) || 1;
    if (play.state !== 'idle') stop();
    var t = ++sayTok;
    try { if (synth) synth.cancel(); } catch (e) {}
    var dev = function(){ if (t !== sayTok) return; try { if (synth) synth.cancel(); } catch (e) {} devSay(text.slice(0, 600), r); };
    if (!useGoogle()) { dev(); return; }
    var a = gAudio(), ok = false;
    halt();
    gSet(a, text.slice(0, 190), r);
    a.onplaying = function(){ ok = true; };
    a.onended = null;
    a.onerror = function(){ if (t !== sayTok) return; if (gNext()) { say(text, r); return; } gDown = Date.now(); dev(); };
    var p; try { p = a.play(); } catch (e) { dev(); return; }
    if (p && p.catch) p.catch(function(err){ if (t === sayTok && !(err && err.name === 'AbortError')) { gDown = Date.now(); dev(); } });
    setTimeout(function(){ if (t === sayTok && !ok && a.paused) { gDown = Date.now(); try { a.pause(); } catch (e) {} dev(); } }, 8000);
  }
  window.__cpSayStop = function(){ sayTok++; };

  /* barrinha: na leitura inteira pausa/continua; num verso, repete (ensaio) e muda a velocidade */
  var bar = null, barTxt = null, barBtn = null, barRate = null, lastState = 'idle';
  var RSHORT = { '0.6': '0,6×', '0.8': '0,8×', '1': '1×' };
  function nextRate(){ var r = rate(); return r === '1' ? '0.6' : (r === '0.6' ? '0.8' : '1'); }
  function sync(){
    syncBtn();
    if (pop && play.state !== lastState) renderPop();   // so redesenha o painel quando muda o estado (nao a cada verso)
    lastState = play.state;
    var keep = play.state === 'idle' && play.keepT && play.lastN != null;
    var show = play.state !== 'idle' || keep;
    if (!show) { if (bar) bar.style.display = 'none'; return; }
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'cp-pron-bar'; bar.className = 'no-print';
      bar.innerHTML = '<button type="button" class="tap" data-pa="main"></button><span></span>' +
        '<button type="button" class="tap cp-pb-rate" data-pa="rate"></button><button type="button" class="tap" data-pa="stop" aria-label="Parar">■</button>';
      barBtn = bar.firstChild; barTxt = bar.children[1]; barRate = bar.children[2];
      bar.addEventListener('click', on(function(e){
        var b = e.target && e.target.closest ? e.target.closest('[data-pa]') : null; if (!b) return;
        var a = b.getAttribute('data-pa');
        if (a === 'stop') { quit(); return; }
        if (a === 'rate') {
          sset('cp_pron_rate', nextRate());
          if (play.state === 'playing' && !play.inGap) speakFrom(play.single ? 0 : play.i); else sync();
          if (pop) renderPop();
          return;
        }
        if (play.single || keep2()) {                 // repetir: liga/desliga o ensaio do verso
          if (play.state === 'idle') { if (play.lastN != null) listenLine(play.lastN, true); return; }
          play.loop = !play.loop;
          if (!play.loop && play.inGap) { finish(); return; }
          sync(); return;
        }
        if (play.state === 'playing') pause(); else resume();
      }));
      document.body.appendChild(bar);
    }
    var playing = play.state === 'playing';
    barRate.textContent = RSHORT[rate()] || '1×';
    barRate.setAttribute('aria-label', 'Velocidade: ' + (RATES[rate()] || 'Normal') + '. Toque para mudar');
    if (play.single || keep) {
      barBtn.textContent = '🔁';
      barBtn.setAttribute('aria-pressed', String(!!play.loop));
      barBtn.setAttribute('aria-label', play.loop ? 'Parar de repetir o verso' : 'Repetir o verso para ensaiar');
      barBtn.classList.toggle('cp-pb-on', !!play.loop);
      barTxt.textContent = keep ? 'Repetir este verso?' :
        (play.loop ? (play.inGap ? 'Sua vez: cante o verso' : 'Ensaio · ' + play.rep + 'ª vez') : 'Ouvindo o verso');
    } else {
      barBtn.classList.remove('cp-pb-on'); barBtn.removeAttribute('aria-pressed');
      barBtn.textContent = playing ? '❚❚' : '▶';
      barBtn.setAttribute('aria-label', playing ? 'Pausar' : 'Continuar');
      barTxt.textContent = (playing ? 'Ouvindo' : 'Pausado') + ' · linha ' + (play.i + 1) + ' de ' + play.list.length;
    }
    bar.style.display = 'flex';
  }
  function keep2(){ return play.state === 'idle' && play.keepT && play.lastN != null; }

  /* ---------- botao unico "Pronúncia" e seu painel ---------- */
  var btn = null, pop = null, bd = null;
  function syncBtn(){ if (btn) btn.setAttribute('aria-pressed', String(isOn() || play.state !== 'idle')); }
  function setOn(v, quiet){
    ssetS('on', v ? '1' : ''); syncBtn();
    if (v) {
      if (dict) { redraw(); if (!englishLines()) showToast('Esta letra está em português: não há pronúncia em inglês para mostrar.'); else if (!quiet) showToast(onMsg()); }
      else ensure(true, quiet);
    } else { if (play.state !== 'idle' || play.keepT) quit(); redraw(); if (!quiet) showToast('Pronúncia desligada nesta música.'); }
    if (pop) renderPop();
  }
  function onMsg(){
    var n = Number(sget('cp_pron_hint') || 0);
    if (n < 3) { sset('cp_pron_hint', String(n + 1)); return 'Pronúncia ligada nesta música. Para ouvir e mudar o jeito de ler: Ajustes › Pronúncia.'; }
    return 'Pronúncia ligada nesta música.';
  }
  function closePop(){ if (pop && pop.id === 'cp-pron-opts') return; if (pop) { pop.remove(); pop = null; } if (bd) { bd.remove(); bd = null; } }
  var LEGEND = '<details class="cp-pron-leg"><summary><b>Como ler a pronúncia em português</b></summary>' +
    '<span><i>â</i> a fechado, como em “cama” (love = lâv)</span>' +
    '<span><i>é ó</i> abertos; <i>ê ô</i> fechados</span>' +
    '<span><i>rr</i> como em “carro” (o h do inglês: hand = rrénd)</span>' +
    '<span><i>r</i> r do inglês, com a língua enrolada, como o r caipira</span>' +
    '<span><i>ch</i> como em “chuva”; <i>tch</i> e <i>dj</i> como em “tchau” e “Djavan”</span>' +
    '<span><i>t d</i> também no lugar do “th” (think = tink, the = da). No AFI o th aparece como θ e ð.</span>' +
    '<span>A sílaba forte leva acento: bêibi, tanáit. Palavra que o dicionário não conhece fica como está escrita.</span></details>';
  function renderPop(){
    if (!pop) return;
    var f = fmt(), shown = isOn(), r = rate(), st = play.state;
    var open = pop.querySelector('details.cp-pron-leg'), legOpen = !!(open && open.open);
    function seg(attr, v, cur, label){ return '<button type="button" ' + attr + '="' + v + '" aria-pressed="' + (cur === v) + '">' + label + '</button>'; }
    var listenBtns = st === 'idle'
      ? '<button type="button" class="tap cp2-mi cp-pron-go" data-act="listen">▶ Ouvir a letra em inglês</button>'
      : '<span class="cp-pron-ctl">' +
          (st === 'playing' ? '<button type="button" class="tap cp2-mi" data-act="pause">❚❚ Pausar</button>' : '<button type="button" class="tap cp2-mi cp-pron-go" data-act="resume">▶ Continuar</button>') +
          '<button type="button" class="tap cp2-mi" data-act="stop">■ Parar</button></span>';
    var embedded = pop.id === 'cp-pron-opts';
    pop.innerHTML = (embedded ? '' : '<div class="cp2-ph"><b>Pronúncia</b><span>ver e ouvir como a letra soa</span><button type="button" class="tap cp2-x" data-act="x" aria-label="Fechar">✕</button></div>') +
      '<div class="cp2-mrow cp2-seg-row"><span>Mostrar nesta música</span><span class="cp2-seg">' + seg('data-show', '1', shown ? '1' : '0', 'Sim') + seg('data-show', '0', shown ? '1' : '0', 'Não') + '</span></div>' +
      (shown ? '<div class="cp2-mrow cp2-seg-row"><span>Jeito de ler</span><span class="cp2-seg">' + seg('data-fmt', 'pt', f, 'Em português') + seg('data-fmt', 'ipa', f, 'AFI') + seg('data-fmt', 'both', f, 'Os dois') + '</span></div>' : '') +
      '<div class="cp-pron-sec"><b>Ouvir</b><span>' + (st === 'idle' ? 'lê cada verso em inglês' : 'tocando com a voz ' + (play.eng === 'google' ? 'do Google' : 'do aparelho')) + '</span></div>' +
      listenBtns +
      '<div class="cp2-mrow cp2-seg-row"><span>Voz</span><span class="cp2-seg">' + seg('data-voz', 'google', vozPref(), 'Google') + seg('data-voz', 'aparelho', vozPref(), 'Do aparelho') + '</span></div>' +
      '<div class="cp-pron-tip">A voz do Google precisa de internet. Sem internet, usa a voz do aparelho.</div>' +
      '<div class="cp2-mrow cp2-seg-row"><span>Velocidade</span><span class="cp2-seg">' + seg('data-rate', '0.6', r, 'Bem devagar') + seg('data-rate', '0.8', r, 'Devagar') + seg('data-rate', '1', r, 'Normal') + '</span></div>' +
      (shown ? '<div class="cp-pron-tip">Toque numa linha verde da letra para ouvir só aquele verso.</div>' : '') +
      LEGEND;
    if (legOpen) { var d = pop.querySelector('details.cp-pron-leg'); if (d) d.open = true; }
  }
  function placePop(anchor){
    var w = Math.min(380, window.innerWidth - 16);
    pop.style.width = w + 'px';
    var hdr = $i('stage-top-header');
    var r = anchor && anchor.offsetParent && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : null;
    if (!r || !r.width) r = hdr && hdr.offsetParent ? hdr.getBoundingClientRect() : { bottom: 60, right: window.innerWidth - 8 };
    var left = window.innerWidth < 480 ? 8 : Math.min(Math.max(8, r.right - w), window.innerWidth - w - 8);
    pop.style.left = left + 'px';
    var top = Math.max(8, Math.round((r.bottom || 60) + 6));
    if (top > window.innerHeight * 0.55) top = 8;
    pop.style.top = top + 'px';
    pop.style.maxHeight = (window.innerHeight - top - 12) + 'px';
  }
  function openPop(anchor){
    closePop();
    bd = document.createElement('div'); bd.id = 'cp-pron-bd'; bd.className = 'no-print';
    bd.addEventListener('click', on(closePop));
    pop = document.createElement('div'); pop.id = 'cp-pron-pop'; pop.className = 'cp2-pop no-print'; pop.setAttribute('role', 'menu');
    document.body.appendChild(bd); document.body.appendChild(pop);
    renderPop();
    placePop(anchor);
    pop.addEventListener('click', on(popClick));
  }
  function popAct(t){
      var act = t.getAttribute('data-act');
      if (act === 'x') { closePop(); return; }
      if (act === 'listen') { listen(); return; }
      if (act === 'pause') { pause(); return; }
      if (act === 'resume') { resume(); return; }
      if (act === 'stop') { stop(); return; }
      if (t.hasAttribute('data-show')) { var v = t.getAttribute('data-show') === '1'; if (v !== isOn()) setOn(v, true); return; }
      if (t.hasAttribute('data-voz')) {
        sset('cp_pron_voz', t.getAttribute('data-voz')); gDown = 0; gHost = 0;
        if (play.state === 'playing') speakFrom(play.i); else { if (play.state === 'paused') stop(); renderPop(); }
        return;
      }
      if (t.hasAttribute('data-rate')) {
        sset('cp_pron_rate', t.getAttribute('data-rate'));
        if (play.state === 'playing') speakFrom(play.i); else renderPop();
        return;
      }
      ssetS('fmt', t.getAttribute('data-fmt') === 'pt' ? '' : t.getAttribute('data-fmt'));
      renderPop(); redraw();
  }
  function popClick(e){
      var t = e.target && e.target.closest ? e.target.closest('[data-fmt],[data-act],[data-show],[data-rate],[data-voz]') : null; if (!t) return;
      popAct(t);
  }
  function click(e){
    // 16/12 (b): um toque liga ou desliga a pronuncia so nesta musica; as opcoes e o Ouvir ficam em Ajustes > Pronuncia
    if (!sid()) return;
    setOn(!isOn());
  }
  /* secao "Pronúncia" dentro de Ajustes (jeito de ler, ouvir, voz, velocidade) */
  function secInstall(){
    var sheet = $i('stage-sheet'); if (!sheet || $i('cp-pron-sec')) return !!$i('cp-pron-sec');
    var secs = sheet.querySelectorAll('.sheet-sec'), after = null;
    for (var i = 0; i < secs.length; i++) { var h = secs[i].querySelector('h3'); if (h && /Leitura/i.test(h.textContent)) after = secs[i]; }
    if (!after) after = secs.length ? secs[secs.length - 1] : null;
    var sec = document.createElement('section'); sec.className = 'sheet-sec collapsed no-print'; sec.id = 'cp-pron-sec';
    sec.innerHTML = '<h3>Pronúncia</h3><div id="cp-pron-opts"></div>';
    if (after && after.parentNode) after.parentNode.insertBefore(sec, after.nextSibling); else sheet.appendChild(sec);
    pop = $i('cp-pron-opts');
    pop.addEventListener('click', on(popClick));
    renderPop();
    return true;
  }
  // toque numa linha verde: ouve aquele verso
  // toque numa linha verde (ou na traducao azul): ouve aquele verso
  function verseOfTr(el){
    for (var p = el.previousElementSibling, k = 0; p && k < 6; p = p.previousElementSibling, k++) {
      if (p.hasAttribute && p.hasAttribute('data-line')) return Number(p.getAttribute('data-line'));
    }
    return null;
  }
  function tapLine(e){
    var t = e.target && e.target.closest ? e.target.closest('.pron-line[data-pl],.translation-line') : null;
    if (!t || !t.closest('#stage-cifra-body')) return;
    var n = t.hasAttribute('data-pl') ? Number(t.getAttribute('data-pl')) : verseOfTr(t);
    if (n == null || !songLines().some(function(it){ return it.n === n; })) return;
    e.stopPropagation(); e.preventDefault();
    listenLine(n, window.cpModoLoop === true); // modo Ensaiar: o verso se repete
  }

  /* ---------- ajuda na letra com um toque: tudo / so a pronuncia / so a letra (para o palco) ---------- */
  var aj = null, ajLbl = null;
  function trShown(){ try { return !!(appState && appState.showTranslation); } catch (e) { return false; } }
  function ajModes(){ var m = ['tudo']; if (trShown() && isOn()) m.push('pron'); m.push('letra'); return m; }
  function ajMode(){ var v = sgetS('aj'), m = ajModes(); return m.indexOf(v) >= 0 ? v : 'tudo'; }
  function ajApply(){
    var v = ajMode(), h = document.documentElement;
    h.classList.toggle('cp-aj-pron', v === 'pron'); h.classList.toggle('cp-aj-letra', v === 'letra');
  }
  function ajLabel(v){
    if (v === 'letra') return 'Só a letra';
    if (v === 'pron') return 'Só pronúncia';
    return trShown() && isOn() ? 'Tudo' : (isOn() ? 'Com pronúncia' : 'Com tradução');
  }
  function ajTap(){
    var m = ajModes(), v = m[(m.indexOf(ajMode()) + 1) % m.length];
    var a = typeof captureScrollAnchor === 'function' ? captureScrollAnchor() : null;
    ssetS('aj', v === 'tudo' ? '' : v); ajApply();
    if (typeof restoreScrollAnchor === 'function') restoreScrollAnchor(a);
    ajSync();
    showToast(v === 'letra' ? 'Só a letra e os acordes. Toque de novo para ver a ajuda.'
      : v === 'pron' ? 'Só a pronúncia embaixo de cada verso, sem a tradução.'
      : 'Tradução e pronúncia de volta embaixo de cada verso.');
  }
  function ajSync(){
    try {
      ajApply();
      if (!aj) return;
      var dp = $i('dock-play'), vis = false;
      if (typeof viewState === 'object' && viewState.currentView === 'stage' && (trShown() || isOn()) && dp && dp.offsetParent) {
        var cs = getComputedStyle(dp), r = dp.getBoundingClientRect();
        if (cs.display !== 'none' && cs.visibility !== 'hidden' && r.width > 0) {
          vis = true;
          aj.style.right = Math.max(4, Math.round(window.innerWidth - r.right)) + 'px';
          aj.style.bottom = Math.round(window.innerHeight - r.top + 10) + 'px';
        }
      }
      aj.style.display = vis ? 'flex' : 'none';
      if (vis) {
        var v = ajMode();
        ajLbl.textContent = ajLabel(v);
        aj.setAttribute('aria-label', 'Ajuda na letra: ' + ajLabel(v) + '. Toque para mudar');
        aj.classList.toggle('cp-aj-off', v !== 'tudo');
      }
    } catch (e) { log(e); }
  }
  function ajInstall(){
    aj = document.createElement('button'); aj.type = 'button'; aj.id = 'cp-aj'; aj.className = 'tap no-print';
    aj.title = 'Mostrar ou esconder a tradução e a pronúncia na letra';
    aj.innerHTML = '<small>Na letra</small><b></b>';
    ajLbl = aj.lastChild;
    aj.addEventListener('click', on(ajTap));
    document.body.appendChild(aj);
    window.addEventListener('resize', on(ajSync));
    setInterval(ajSync, 700);
    ajSync();
  }

  var CSS = '.pron-line{white-space:pre-wrap;font-size:.86em;line-height:1.3;margin:-.05em 0 .3em;font-style:normal;letter-spacing:.01em}' +
    'html.dark .pron-line{color:#bbf7d0}html:not(.dark) .pron-line{color:#166534}html.theme-sunlight .pron-line{color:#14532d!important}' +
    '.pron-line.pron-ipa{font-family:"Charis SIL","Doulos SIL","Gentium Plus","Segoe UI","Noto Sans",system-ui,sans-serif;opacity:.85}' +
    '#stage-cifra-body.cp2-trside>.pron-line{grid-column:1/-1}' +
    '#cp-pron-bd{position:fixed;inset:0;z-index:58;background:transparent}' +
    '.cp-pron-leg{display:flex;flex-direction:column;gap:4px;margin:4px 4px 8px;padding:10px 12px;border-radius:12px;background:rgba(148,163,184,.12);font-size:12.5px;line-height:1.35}' +
    '.cp-pron-leg b{font-size:13px;margin-bottom:2px}.cp-pron-leg i{font-style:normal;font-weight:800;margin-right:4px}' +
    '#cp-pron-btn[aria-pressed="true"]{color:#22c55e}' +
    '.cp-pron-leg>summary{cursor:pointer;list-style:none}.cp-pron-leg>summary::-webkit-details-marker{display:none}.cp-pron-leg>summary b:after{content:" ▾";opacity:.6}.cp-pron-leg[open]>summary b:after{content:" ▴"}' +
    '.cp-pron-sec{display:flex;flex-direction:column;margin:10px 6px 4px;font-size:12.5px;line-height:1.3}.cp-pron-sec b{font-size:14px}.cp-pron-sec span{opacity:.7}' +
    '.cp-pron-go{font-weight:800!important;color:#22c55e!important}.cp-pron-ctl{display:flex;gap:6px}.cp-pron-ctl>.cp2-mi{flex:1}' +
    '.cp-pron-tip{margin:2px 6px 8px;font-size:12px;opacity:.75}' +
    '#stage-cifra-body .pron-line[data-pl]{cursor:pointer;border-radius:6px}' +
    '#stage-cifra-body .cp-pron-now{background:rgba(34,197,94,.18);border-radius:6px;box-shadow:0 0 0 3px rgba(34,197,94,.18)}' +
    '#cp-pron-bar{position:fixed;left:12px;bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:59;display:none;align-items:center;gap:8px;max-width:calc(100% - 110px);' +
      'padding:6px 8px;border-radius:999px;background:#14532d;color:#ecfdf5;box-shadow:0 6px 20px rgba(0,0,0,.35);font:600 13px/1.2 system-ui,sans-serif}' +
    '#cp-pron-bar span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#cp-pron-bar button{width:36px;height:36px;flex:0 0 36px;border-radius:999px;border:0;background:rgba(255,255,255,.16);color:inherit;font-size:14px;cursor:pointer}' +
    '#cp-pron-bar span{flex:1 1 auto;min-width:0}#cp-pron-bar .cp-pb-rate{width:auto;flex:0 0 auto;padding:0 10px;font:700 12px/1 system-ui,sans-serif}' +
    '#cp-pron-bar .cp-pb-on{background:#22c55e;color:#052e16}' +
    '#stage-cifra-body .translation-line{cursor:pointer}' +
    'html.cp-aj-letra #stage-cifra-body .pron-line,html.cp-aj-letra #stage-cifra-body .translation-line,html.cp-aj-pron #stage-cifra-body .translation-line{display:none!important}' +
    '#cp-aj{position:fixed;z-index:34;display:none;flex-direction:column;align-items:center;justify-content:center;gap:1px;min-width:64px;max-width:96px;padding:6px 10px;' +
      'border-radius:14px;border:1px solid rgba(56,189,248,.55);background:rgba(15,23,42,.92);color:#e0f2fe;box-shadow:0 4px 14px rgba(0,0,0,.35);cursor:pointer;line-height:1.1;text-align:center}' +
    '#cp-aj small{font:600 10px/1.1 system-ui,sans-serif;opacity:.7}#cp-aj b{font:800 12px/1.15 system-ui,sans-serif}' +
    '#cp-aj.cp-aj-off{border-color:rgba(250,204,21,.7);color:#fde68a}' +
    'html:not(.dark) #cp-aj{background:rgba(255,255,255,.95);color:#075985}html:not(.dark) #cp-aj.cp-aj-off{color:#92400e}' +
    '@media print{.pron-line{color:#14532d!important}#cp-aj{display:none!important}}';

  function ready(){
    return typeof renderCifraBodyHtml === 'function' && typeof renderStageView === 'function' && typeof sanitizeCifraText === 'function' &&
      typeof isLyricLine === 'function' && typeof isLikelyEnglish === 'function' && typeof showToast === 'function' &&
      typeof viewState === 'object' && typeof findSong === 'function' && typeof getActiveVersionData === 'function' && !!$i('dock-translate');
  }
  var lastSid = null;
  /* tamanho da letra: sempre so desta musica (A-/A+ e o gesto de pinca); a opcao "Todas as músicas" sai de Ajustes */
  function fontPerSong(){
    if (sget('cp_font_scope') !== 'song') sset('cp_font_scope', 'song');
    var bs = document.querySelectorAll('[data-cp-scope]');
    for (var i = 0; i < bs.length; i++) { var row = bs[i].closest('.sheet-row'); if (row && row.style.display !== 'none') row.style.display = 'none'; }
    var lab = $i('cp-fs-lab'); if (lab && !/desta/.test(lab.textContent)) lab.textContent = lab.textContent.replace(/^Tamanho da letra/, 'Tamanho da letra desta música');
  }
  function install(){
    if (window.__cpPron) return;
    window.__cpPron = '2026.12.16c';
    var st = document.createElement('style'); st.id = 'cp-pron-css'; st.textContent = CSS; document.head.appendChild(st);
    var orig = renderCifraBodyHtml;
    renderCifraBodyHtml = function(content, semitones, preferFlat, lyricsOnly, opts){
      var html = orig.apply(this, arguments);
      try { return addPron(html, content); } catch (e) { log(e); return html; }
    };
    var tr = $i('dock-translate');
    btn = document.createElement('button');
    btn.type = 'button'; btn.id = 'cp-pron-btn'; btn.className = 'tap hb cursor-pointer';
    btn.title = 'Pronúncia: ver e ouvir como cada linha em inglês soa'; btn.setAttribute('aria-label', 'Pronúncia');
    btn.innerHTML = '<svg class="hb-i" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" viewBox="0 0 24 24">' +
      '<path d="M4 9v6h3l4 4V5L7 9H4z"/><path d="M15 9.5a3.5 3.5 0 0 1 0 5"/><path d="M17.8 7a7 7 0 0 1 0 10"/></svg><span>Pronúncia</span>';
    btn.addEventListener('click', on(click));
    var origStage = renderStageView;
    renderStageView = function(){
      var r = origStage.apply(this, arguments);
      try {
        var other = typeof viewState !== 'object' || viewState.currentView !== 'stage' || viewState.activeSongId !== play.song;
        if (play.state !== 'idle') { if (other) stop(); else mark(curLine()); }
        if (other && play.keepT) { clearTimeout(play.keepT); play.keepT = 0; play.lastN = null; sync(); }   // a barrinha de repetir nao segue para outra musica
        if (sid() !== lastSid) { lastSid = sid(); syncBtn(); if (isOn() && !dict) ensure(false); }
        if (!$i('cp-pron-sec')) secInstall();
        if (pop) renderPop();
        fontPerSong();
      } catch (e) { log(e); }
      try { ajSync(); } catch (e) {}
      return r;
    };
    document.addEventListener('click', on(tapLine), true);
    ajInstall();
    tr.parentNode.insertBefore(btn, tr.nextSibling);
    syncBtn();
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape') closePop(); }, true);
    // os botoes de ouvir da traducao (Palavra, Linha, Devagar, vocabulario) passam a usar a mesma voz
    if (typeof speak === 'function') { try { speak = say; } catch (e) { log(e); } }
    window.cpSay = say;
    window.cpPron = { on: isOn, fmt: fmt, setOn: setOn, load: loadDict, listen: listen, stop: stop, state: function(){ return play.state; }, songs: smap, convertLine: function(l, f){ return dict ? convertLine(dict, l, f || 'pt') : null; } };
    secInstall(); fontPerSong();
    lastSid = sid(); syncBtn();
    if (isOn()) ensure(false);
  }
  function boot(){
    if (window.__cpPron) return;
    tries++;
    if (ready() && (window.__cpUx || tries > 100)) { install(); return; }
    if (tries < 600) setTimeout(boot, 100);
  }
  boot();
})();

/* Pedido 11 (15/12/2026): o botao de rolagem automatica usava o mesmo ▶ dos botoes de ouvir e confundia.
   Agora ele mostra um icone de rolar (folha com seta para baixo) e a palavra "Rolar"; rolando, mostra pausa e "Pausar".
   Vale para os dois apps (o principal carrega este mesmo arquivo). */
(function(){
  'use strict';
  if (window.__cpRolarIcon) return;
  var ICO_ROLAR = '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 4h9"/><path d="M5 8h9"/><path d="M5 12h5"/><path d="M17 5v13"/><path d="M13 14.5l4 4 4-4"/></svg>';
  var ICO_PAUSA = '<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>';
  function css(){
    if (document.getElementById('cp-rolar-css')) return;
    var st = document.createElement('style'); st.id = 'cp-rolar-css';
    st.textContent = '#dock-play{flex-direction:column;gap:1px;line-height:1}#dock-play .cp-rl{font:800 10px/1 system-ui,-apple-system,sans-serif;letter-spacing:.02em}' +
      '#dock-play svg,.cp-rolar-ico svg{display:block}.cp-rolar-ico{display:inline-flex;align-items:center;justify-content:center}' +
      '#floating-autoscroll-btn svg,#autoscroll-toggle-btn svg,#scroll-bar-play svg{width:18px;height:18px}';
    (document.head || document.documentElement).appendChild(st);
  }
  function paint(on){
    on = !!on;
    var dp = document.getElementById('dock-play');
    if (dp) dp.innerHTML = (on ? ICO_PAUSA : ICO_ROLAR) + '<span class="cp-rl">' + (on ? 'Pausar' : 'Rolar') + '</span>';
    ['autoscroll-toggle-btn', 'scroll-bar-play', 'floating-autoscroll-icon'].forEach(function(id){
      var el = document.getElementById(id); if (!el) return;
      el.innerHTML = '<span class="cp-rolar-ico">' + (on ? ICO_PAUSA : ICO_ROLAR) + '</span>';
    });
  }
  function running(){
    var dp = document.getElementById('dock-play');
    return !!(dp && dp.classList.contains('playing'));
  }
  var tries = 0;
  function boot(){
    tries++;
    if (typeof updateAutoScrollButtonsUI !== 'function' || !document.body) { if (tries < 600) setTimeout(boot, 100); return; }
    if (window.__cpRolarIcon) return;
    window.__cpRolarIcon = '2026.12.15';
    css();
    var orig = updateAutoScrollButtonsUI;
    try {
      updateAutoScrollButtonsUI = function(isRunning){
        var r = orig.apply(this, arguments);
        try { paint(isRunning); } catch (e) {}
        return r;
      };
    } catch (e) {}
    paint(running());
  }
  boot();
})();

/* Desenho do acorde ao tocar nele (16/12/2026, pedido do Vinicius: "como no Cifra Club").
   Tocar ou clicar num acorde da letra abre um cartao pequeno com o desenho, feito pelo proprio app
   (o mesmo desenhista da faixa "Acordes"), entao funciona sem internet no Palco Offline.
   - Usa o instrumento desta musica (violao, 12 cordas, ukulele ou teclado) e da para trocar ali mesmo.
   - Com capo e "formas" ligado, a letra ja mostra a forma tocada; o desenho e dessa forma.
   - Setas mudam a posicao; "Usar nesta cifra" guarda a posicao como a faixa "Acordes" ja fazia.
   - Fecha ao tocar fora, no x ou com Esc. O toque que fecha nao passa a tela. */
(function(){
  'use strict';
  if (window.__cpAcordePop) return;
  var tries = 0, pop = null, cur = null, closedAt = 0;
  function $i(id){ return document.getElementById(id); }
  function ready(){
    return typeof chordVariations === 'function' && typeof buildChordSvgDiagram === 'function' &&
      typeof chordFromToken === 'function' && typeof diagInst === 'function' && typeof findSong === 'function' &&
      typeof getActiveVersionData === 'function' && typeof renderStageView === 'function' && !!$i('stage-cifra-body');
  }
  function esc(s){ return String(s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function song(){ try { return findSong(viewState.activeSongId); } catch (e) { return null; } }
  function ver(){ try { return getActiveVersionData(song()); } catch (e) { return null; } }
  function inst(){ try { return diagInst(song()); } catch (e) { return 'guitar'; } }
  var INST = { guitar: 'Violão', guitar12: 'Violão 12 cordas', ukulele: 'Ukulele', piano: 'Teclado' };

  function css(){
    if ($i('cp-acorde-css')) return;
    var st = document.createElement('style');
    st.id = 'cp-acorde-css';
    st.textContent =
      '#stage-cifra-body .cpa-ch{cursor:pointer;border-radius:4px}' +
      '#stage-cifra-body .cpa-ch.cpa-on{background:rgba(34,211,238,.25);box-shadow:0 0 0 2px rgba(34,211,238,.25)}' +
      '#cp-acorde-pop{position:fixed;z-index:9990;width:212px;max-width:calc(100vw - 16px);box-sizing:border-box;padding:8px 10px 10px;border-radius:14px;' +
        'background:#0f172a;color:#e2e8f0;border:1px solid rgba(34,211,238,.45);box-shadow:0 12px 32px rgba(0,0,0,.45);font-family:Inter,system-ui,sans-serif}' +
      'html:not(.dark) #cp-acorde-pop,html.theme-sunlight #cp-acorde-pop{background:#fff;color:#0f172a;border-color:rgba(8,145,178,.5);box-shadow:0 12px 32px rgba(15,23,42,.25)}' +
      '#cp-acorde-pop .cpa-top{display:flex;align-items:center;gap:6px;margin-bottom:2px}' +
      '#cp-acorde-pop select{flex:1;min-width:0;font-size:12px;font-weight:600;padding:4px 6px;border-radius:8px;border:1px solid rgba(148,163,184,.45);background:transparent;color:inherit}' +
      '#cp-acorde-pop select option{color:#0f172a}' +
      '#cp-acorde-pop button{font:inherit;color:inherit;cursor:pointer;touch-action:manipulation}' +
      '#cp-acorde-pop .cpa-x{width:32px;height:32px;border-radius:9px;border:0;background:rgba(148,163,184,.16);font-size:20px;line-height:1}' +
      '#cp-acorde-pop .cpa-svg{display:flex;justify-content:center;margin:2px 0}' +
      '#cp-acorde-pop .cpa-nav{display:flex;align-items:center;justify-content:space-between;gap:6px}' +
      '#cp-acorde-pop .cpa-nav button{width:40px;height:36px;border-radius:10px;border:1px solid rgba(148,163,184,.4);background:transparent;font-size:22px;line-height:1}' +
      '#cp-acorde-pop .cpa-nav button:disabled{opacity:.3;cursor:default}' +
      '#cp-acorde-pop .cpa-pos{flex:1;text-align:center;font-size:12px;font-weight:700}' +
      '#cp-acorde-pop .cpa-pos small{display:block;font-weight:600;opacity:.7}' +
      '#cp-acorde-pop .cpa-note{font-size:11.5px;opacity:.8;text-align:center;margin-top:6px;line-height:1.35}' +
      '#cp-acorde-pop .cpa-use{display:block;width:100%;margin-top:8px;padding:8px;border-radius:10px;border:0;background:#22D3EE;color:#083344;font-weight:800;font-size:13px}' +
      '#cp-acorde-pop .cpa-ok{display:block;margin-top:8px;text-align:center;font-size:12px;font-weight:700;color:#22c55e}';
    document.head.appendChild(st);
  }

  /* qual acorde esta embaixo do dedo: mede cada palavra da linha de acordes */
  function hitChord(line, x, y){
    var w = document.createTreeWalker(line, NodeFilter.SHOW_TEXT, null), n, best = null;
    while ((n = w.nextNode())) {
      var par = n.parentNode;
      if (par && par.closest && par.closest('.chord-note,.section-tag-inline,.section-tag')) continue;
      var re = /\S+/g, m;
      while ((m = re.exec(n.data))) {
        var c = null;
        try { c = chordFromToken(m[0]); } catch (e) {}
        if (!c) continue;
        var r = document.createRange();
        r.setStart(n, m.index); r.setEnd(n, m.index + m[0].length);
        var rs = r.getClientRects();
        for (var k = 0; k < rs.length; k++) {
          var b = rs[k];
          if (x < b.left - 8 || x > b.right + 8 || y < b.top - 10 || y > b.bottom + 10) continue;
          var d = Math.abs(x - (b.left + b.right) / 2) + Math.abs(y - (b.top + b.bottom) / 2) / 2;
          if (!best || d < best.d) best = { d: d, chord: c, rect: b, node: n };
        }
      }
    }
    return best;
  }

  /* cada acorde da letra vira um pedacinho tocavel (o texto e o alinhamento nao mudam) */
  function wrapLine(line){
    if (line.getAttribute('data-cpa') === '1') return;
    line.setAttribute('data-cpa', '1');
    var w = document.createTreeWalker(line, NodeFilter.SHOW_TEXT, null), n, nodes = [];
    while ((n = w.nextNode())) {
      var par = n.parentNode;
      if (par && par.closest && par.closest('.chord-note,.section-tag-inline,.section-tag,.cpa-ch')) continue;
      nodes.push(n);
    }
    nodes.forEach(function(t){
      var s = t.data, re = /\S+/g, m, last = 0, frag = null;
      while ((m = re.exec(s))) {
        var c = null;
        try { c = chordFromToken(m[0]); } catch (e) {}
        if (!c) continue;
        frag = frag || document.createDocumentFragment();
        if (m.index > last) frag.appendChild(document.createTextNode(s.slice(last, m.index)));
        var sp = document.createElement('span');
        sp.className = 'cpa-ch';
        sp.setAttribute('role', 'button');
        sp.setAttribute('aria-label', 'Acorde ' + c + ': ver o desenho');
        sp.textContent = m[0];
        frag.appendChild(sp);
        last = m.index + m[0].length;
      }
      if (!frag) return;
      if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
      t.parentNode.replaceChild(frag, t);
    });
  }
  var wrapPending = false;
  function wrapAll(){
    wrapPending = false;
    var body = $i('stage-cifra-body');
    if (!body) return;
    var ls = body.querySelectorAll('.chord-line:not([data-cpa])');
    for (var i = 0; i < ls.length; i++) { try { wrapLine(ls[i]); } catch (e) {} }
  }
  function wrapSoon(){
    if (wrapPending) return;
    wrapPending = true;
    (window.requestAnimationFrame || setTimeout)(wrapAll);
  }

  function list(){ try { return chordVariations(cur.chord, inst()); } catch (e) { return []; } }
  function savedIdx(){
    var L = list(), v = null;
    try { v = getVoicing(ver(), cur.chord, inst()); } catch (e) {}
    if (!v) return 0;
    var key = v.frets.join(',');
    for (var i = 0; i < L.length; i++) if (L[i].frets.join(',') === key) return i;
    return 0;
  }
  function posName(sh){
    if (!sh) return '';
    return sh.baseFret > 1 ? sh.baseFret + 'ª casa' : (sh.frets.some(function(x){ return x === 0; }) ? 'Posição aberta' : '1ª casa');
  }
  function capoNote(){
    var v = ver(), f = 0;
    try { f = capoFretOf(v); } catch (e) {}
    if (!f) return '';
    return v.capoShapes ? 'Capo na ' + f + 'ª casa: este é o desenho que a mão faz.' : 'Capo na ' + f + 'ª casa: o desenho está no tom real, sem o capo.';
  }

  function paint(){
    if (!pop || !cur) return;
    var i = inst(), L = i === 'piano' ? [] : list(), sv = i === 'piano' ? 0 : savedIdx();
    if (cur.idx == null || cur.idx >= L.length) cur.idx = sv;
    var sh = L[cur.idx] || null;
    var name = cur.chord, pianoNote = '';
    if (i === 'piano') { /* teclado nao usa capo: mostra o acorde que soa */
      var vv = ver(), cf = 0;
      try { cf = vv && vv.capoShapes ? capoFretOf(vv) : 0; } catch (e) {}
      if (cf) { try { name = transposeChordToken(cur.chord, cf); pianoNote = 'Com o capo na ' + cf + 'ª casa, ' + cur.chord + ' no violão soa como ' + name + '. O teclado toca ' + name + '.'; } catch (e) { name = cur.chord; } }
    }
    var svg = '';
    try { svg = buildChordSvgDiagram(name, i, sh ? { scale: 1.75, shape: sh } : { scale: 1.75 }); } catch (e) { svg = '<b>' + esc(name) + '</b>'; }
    var opts = Object.keys(INST).map(function(k){ return '<option value="' + k + '"' + (k === i ? ' selected' : '') + '>' + INST[k] + '</option>'; }).join('');
    var h = '<div class="cpa-top"><select data-a="inst" aria-label="Instrumento do desenho">' + opts + '</select>' +
      '<button type="button" class="cpa-x" data-a="x" aria-label="Fechar">×</button></div>' +
      '<div class="cpa-svg">' + svg + '</div>';
    if (L.length > 1) {
      h += '<div class="cpa-nav"><button type="button" data-a="prev" aria-label="Posição anterior"' + (cur.idx <= 0 ? ' disabled' : '') + '>‹</button>' +
        '<span class="cpa-pos">' + posName(sh) + '<small>' + (cur.idx + 1) + ' de ' + L.length + (cur.idx === sv ? ' · em uso' : '') + '</small></span>' +
        '<button type="button" data-a="next" aria-label="Próxima posição"' + (cur.idx >= L.length - 1 ? ' disabled' : '') + '>›</button></div>';
      if (cur.idx !== sv) h += '<button type="button" class="cpa-use" data-a="use">Usar esta posição nesta cifra</button>';
      else if (cur.justSaved) h += '<span class="cpa-ok">Posição guardada nesta cifra</span>';
    } else if (sh) {
      h += '<div class="cpa-note">' + posName(sh) + '</div>';
    }
    var cn = i === 'piano' ? pianoNote : capoNote();
    if (cn) h += '<div class="cpa-note">' + cn + '</div>';
    pop.innerHTML = h;
    pop.setAttribute('aria-label', 'Desenho do acorde ' + cur.chord);
    place();
  }
  function place(){
    if (!pop || !cur) return;
    var vw = window.innerWidth, vh = window.innerHeight, r = cur.rect;
    var pw = pop.offsetWidth, ph = pop.offsetHeight;
    var left = Math.max(8, Math.min(vw - pw - 8, (r.left + r.right) / 2 - pw / 2));
    var top = r.bottom + 8;
    if (top + ph > vh - 8) top = r.top - ph - 8;
    if (top < 8) top = Math.max(8, vh - ph - 8);
    pop.style.left = Math.round(left) + 'px';
    pop.style.top = Math.round(top) + 'px';
  }
  var onSpan = null;
  function mark(sp){
    if (onSpan && onSpan !== sp) onSpan.classList.remove('cpa-on');
    onSpan = sp || null;
    if (onSpan) onSpan.classList.add('cpa-on');
  }
  function open(chord, rect, sp){
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'cp-acorde-pop';
      pop.setAttribute('role', 'dialog');
      pop.addEventListener('click', onPopClick);
      pop.addEventListener('change', onPopChange);
      document.body.appendChild(pop);
    }
    cur = { chord: chord, rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }, idx: null, sid: viewState.activeSongId };
    pop.style.display = 'block';
    mark(sp);
    paint();
  }
  function close(){
    mark(null);
    if (!pop || !cur) return;
    pop.style.display = 'none';
    pop.innerHTML = '';
    cur = null;
    closedAt = Date.now();
  }
  window.cpAcordeFechar = close;

  function onPopClick(e){
    e.stopPropagation();
    var b = e.target.closest ? e.target.closest('[data-a]') : null;
    if (!b || !cur) return;
    var a = b.getAttribute('data-a');
    if (a === 'x') { close(); return; }
    if (a === 'prev' && cur.idx > 0) { cur.idx--; cur.justSaved = false; paint(); }
    else if (a === 'next') { cur.idx++; cur.justSaved = false; paint(); }
    else if (a === 'use') {
      var keep = cur;
      var okName = false;
      try { voicingChord = cur.chord; okName = (voicingChord === cur.chord); } catch (err) {}
      if (!okName || typeof pickVoicing !== 'function') { try { showToast('Para guardar a posição, use a faixa Acordes.'); } catch (_) {} return; }
      try { pickVoicing(cur.idx); } catch (err) { try { console.error('cpAcorde', err); } catch (_) {} }
      if (!cur && keep) { cur = keep; pop.style.display = 'block'; }
      if (cur) { cur.justSaved = true; paint(); }
    }
  }
  function onPopChange(e){
    var s = e.target;
    if (!s || s.getAttribute('data-a') !== 'inst' || !cur) return;
    var keep = cur;
    try { changeDiagramInstrument(s.value); } catch (err) {}
    if (!cur) { cur = keep; pop.style.display = 'block'; }
    cur.idx = null; cur.justSaved = false;
    paint();
  }

  function onClick(e){
    if (pop && pop.contains(e.target)) return;
    var inBody = e.target && e.target.closest && e.target.closest('#stage-cifra-body');
    var line = inBody && e.target.closest('.chord-line');
    try { if (viewState.currentView !== 'stage' || viewState.touchLocked) line = null; } catch (er) {}
    var sel = window.getSelection && window.getSelection();
    if (sel && String(sel).length > 0) line = null;
    var hit = null;
    var sp = line && e.target.closest('.cpa-ch');
    if (sp) {
      var c0 = null;
      try { c0 = chordFromToken(sp.textContent); } catch (er) {}
      var rr = sp.getBoundingClientRect();
      if (c0) hit = { chord: c0, rect: rr, sp: sp };
    }
    if (!hit && line) hit = hitChord(line, e.clientX, e.clientY);
    if (hit) {
      e.stopPropagation(); e.preventDefault();
      if (cur && cur.chord === hit.chord && Math.abs(cur.rect.top - hit.rect.top) < 2 && Math.abs(cur.rect.left - hit.rect.left) < 2) { close(); return; }
      open(hit.chord, hit.rect, hit.sp || (hit.node && hit.node.parentNode && hit.node.parentNode.classList && hit.node.parentNode.classList.contains('cpa-ch') ? hit.node.parentNode : null));
      return;
    }
    if (cur) {
      close();
      if (e.target.closest && e.target.closest('#stage-scroll-container,#stage-cifra-body')) { e.stopPropagation(); e.preventDefault(); }
      return;
    }
    if (Date.now() - closedAt < 450 && e.target.closest && e.target.closest('#stage-scroll-container,#stage-cifra-body')) { e.stopPropagation(); e.preventDefault(); }
  }
  /* tocar fora fecha ja no inicio do toque (como no Cifra Club) */
  function onDown(e){
    if (!cur || (pop && pop.contains(e.target))) return;
    var line = e.target && e.target.closest && e.target.closest('#stage-cifra-body .chord-line');
    if (line && hitChord(line, e.clientX, e.clientY)) return; /* outro acorde: o clique troca o desenho */
    close();
  }

  function install(){
    if (window.__cpAcordePop) return;
    window.__cpAcordePop = '2026.12.16';
    css();
    try { new MutationObserver(wrapSoon).observe($i('stage-cifra-body'), { childList: true, subtree: true }); } catch (e) {}
    wrapAll();
    document.addEventListener('click', onClick, true);
    document.addEventListener('pointerdown', onDown, true);
    document.addEventListener('keydown', function(e){ if (cur && e.key === 'Escape') { close(); e.stopPropagation(); } }, true);
    window.addEventListener('resize', function(){ if (cur) close(); });
    var orig = renderStageView;
    try {
      renderStageView = function(){
        var r = orig.apply(this, arguments);
        try { if (cur && (viewState.currentView !== 'stage' || viewState.activeSongId !== cur.sid)) close(); } catch (e) {}
        return r;
      };
    } catch (e) {}
  }
  function boot(){
    if (window.__cpAcordePop) return;
    tries++;
    if (ready()) { install(); return; }
    if (tries < 600) setTimeout(boot, 100);
  }
  boot();
})();

/* Nomes e uso (16/12/2026): as 19 propostas do teste de uso, nos dois apps.
   Só muda nomes, dicas e onde as coisas aparecem; nenhuma função nova e nenhuma removida.
   1 repertório: botão ✎ com nome e dica certa da duração; 2 diagramas na afinação da cifra;
   5 Pedidos com lupa; 6 "+ Adicionar cifra"; 7 aba "Cifra Club"; 8 status do Drive em palavras simples;
   9 Mais só liga/desliga (tamanho da letra e ajustar ficam em Ajustes); 10 "Esconder botões" e "Modo show";
   11 metrônomo; 12 salvar o tom e ouvir a nota; 13 "Só acorde básico"; 14 botão "Na letra" menor;
   15 tom com o original; 16 vocabulário; 17 botões de Esta música; 18 "Nenhum repertório criado."; 19 dicas. */
(function(){
  'use strict';
  if (window.__cpNomes) return;
  var tries = 0;
  function $i(id){ return document.getElementById(id); }
  function log(e){ try { console.error('cpNomes', e); } catch (_) {} }
  function safe(fn){ try { return fn(); } catch (e) { log(e); } }
  function setText(el, txt){ if (el && el.textContent !== txt) el.textContent = txt; }
  function setAttr(el, k, v){ if (el && el.getAttribute(k) !== v) el.setAttribute(k, v); }
  var LUPA = '<path d="M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z"/>';

  /* 2) diagramas na afinação escrita na cifra: cada música já guarda a sua afinação de diagrama (song.view);
     quando a música ainda não tem uma escolhida, abre na afinação do campo "Afinação" da cifra. */
  var TUNE_MAP = { 'Drop D': 'D A D G B E', 'Meio tom abaixo': 'Eb Ab Db Gb Bb Eb', 'Um tom abaixo': 'D G C F A D' };

  function apply(){
    /* 1) repertório */
    var ren = document.querySelector('#setlist-view [onclick="openRenameSetlistModal()"]') || document.querySelector('[onclick="openRenameSetlistModal()"]');
    if (ren) { setText(ren, '✎ Renomear'); setAttr(ren, 'aria-label', 'Renomear repertório'); }
    var tot = $i('cp2-sl-total');
    if (tot && tot.textContent.indexOf('(preencha em Editar)') >= 0) setText(tot, tot.textContent.replace('(preencha em Editar)', '(abra a música e toque em Ajustes › Editar)'));
    /* 5) Pedidos com lupa */
    Array.prototype.forEach.call(document.querySelectorAll('[onclick="openPicker()"]'), function(b){
      var sp = b.querySelector('span'); if (sp) setText(sp, 'Pedidos');
      var p = b.querySelector('svg path'); if (p && p.getAttribute('d') !== 'M21 21l-4.35-4.35M11 18a7 7 0 100-14 7 7 0 000 14z') p.parentNode.innerHTML = LUPA;
      setAttr(b, 'title', 'Pedidos: achar uma música rápido (tecla /)');
      setAttr(b, 'aria-label', 'Pedidos: achar uma música rápido');
    });
    /* 6) um nome só para adicionar cifra */
    var hp = document.querySelector('#home-view header [onclick="openImportModal(\'online\')"]');
    if (hp && /^\+\s*Cifra$/.test(hp.textContent.trim())) setText(hp, '+ Adicionar cifra');
    var h3 = document.querySelector('#import-modal h3');
    if (h3 && h3.textContent.trim() === 'Importar Cifra') setText(h3, 'Adicionar cifra');
    /* 7) aba da internet diz de onde vem */
    setText($i('tab-import-online'), 'Cifra Club');
    /* 8) status do Drive */
    var cs = $i('cloud-status-text');
    if (cs) {
      if (cs.textContent === 'Banco Protegido') setText(cs, 'Carregando do Drive…');
      else if (cs.textContent === 'Sincronizado no Drive') setText(cs, 'Salvo no Drive');
    }
    /* 10) esconder botões */
    var fs = $i('header-hide-buttons-btn');
    if (fs) {
      var fsp = fs.querySelector('span'); if (fsp) setText(fsp, 'Esconder botões');
      setAttr(fs, 'title', 'Esconder os botões e deixar só a letra (tecla F)'); setAttr(fs, 'aria-label', 'Esconder os botões');
    }
    var show = document.querySelector('#stage-sheet [onclick="startShowMode()"]') || document.querySelector('[onclick="startShowMode()"]');
    if (show && show.textContent !== 'Ligar') setText(show, 'Ligar');
    /* 11) metrônomo */
    var tap = document.querySelector('[onclick="tapTempo()"]');
    if (tap) { setText(tap, 'Bater o tempo'); setAttr(tap, 'title', 'Bata no ritmo da música (3 vezes ou mais) para achar o andamento'); }
    metroText();
    /* 12) tom e nota */
    var pin = $i('pin-key-btn'), ck = $i('stage-current-key');
    if (pin && ck) setText(pin, 'Salvar ' + ck.textContent + ' como tom desta música');
    var note = document.querySelector('[onclick="playPitchCue()"]');
    if (note) setText(note, '♪ Ouvir a nota');
    /* 13) acordes simples */
    var sc = $i('simple-chip'); if (sc) setText(sc, 'Só acorde básico');
    /* 15) tom com o original */
    keyText();
    /* 16) vocabulário */
    Array.prototype.forEach.call(document.querySelectorAll('.qa-t'), function(el){
      var m = el.textContent.match(/^(\d+) p\/ revisar$/);
      if (m) setText(el, m[1] + (m[1] === '1' ? ' palavra para revisar' : ' palavras para revisar'));
    });
    /* 17) botões de Esta música */
    var ab = $i('cp2-add-to-sl'), abs = ab && ab.querySelector('span'); if (abs) setText(abs, 'Pôr no repertório');
    var sh = document.querySelector('#stage-sheet [onclick="shareCurrentSong()"] span'); if (sh) setText(sh, 'Compartilhar');
    var ct = document.querySelector('[onclick="cleanTabsActiveVersion()"]');
    if (ct) { var cts = ct.querySelector('span'); if (cts) setText(cts, 'Tirar tablatura'); setAttr(ct, 'title', 'Tirar as linhas de tablatura desta versão (pede confirmação)'); }
    /* 18) repertório no menu lateral */
    Array.prototype.forEach.call(document.querySelectorAll('#sidebar p'), function(p){ if (p.textContent === 'Nenhuma lista criada.') setText(p, 'Nenhum repertório criado.'); });
    /* 19) dicas dos botões */
    var tt = $i('stage-tools-toggle');
    if (tt) { setAttr(tt, 'title', 'Ajustes da música: tom, leitura, pronúncia, tradução, metrônomo, compartilhar'); setAttr(tt, 'aria-label', 'Ajustes da música: tom, leitura, pronúncia, tradução, metrônomo, compartilhar'); }
    var mb = $i('cp-more-btn');
    if (mb) { setAttr(mb, 'title', 'Mais: início, pedidos, acordes, tradução, pronúncia, esconder botões'); setAttr(mb, 'aria-label', 'Mais: início, pedidos, acordes, tradução, pronúncia, esconder botões'); }
  }
  function metroText(){
    var go = $i('metro-toggle-btn'); if (!go) return;
    var t = go.textContent.trim();
    if (t === '■ Parar') setText(go, '■ Parar metrônomo');
    else if (t === '▶ Tocar') setText(go, '▶ Ligar metrônomo');
  }
  function keyText(){
    var dk = $i('dock-key'), badge = $i('stage-original-key-badge'); if (!dk || !badge) return;
    var lab = dk.querySelector('span:not(.hb-key)'); if (!lab) return;
    var m = badge.textContent.match(/\(original ([^)]+)\)/);
    setText(lab, m ? 'original ' + m[1] : 'Tom');
    dk.classList.toggle('cp-nk-moved', !!m);
    var ck = $i('stage-current-key'), lab2 = ck && ck.parentNode;
    if (ck && lab2) {
      var extra = $i('cp-nk-orig');
      if (!extra) { extra = document.createElement('span'); extra.id = 'cp-nk-orig'; ck.parentNode.insertBefore(extra, ck.nextSibling); }
      setText(extra, m ? ' (original ' + m[1] + ')' : '');
    }
  }

  var queued = false;
  function soon(){ if (queued) return; queued = true; (window.requestAnimationFrame || setTimeout)(function(){ queued = false; safe(apply); }); }

  var CSS = '#cp-more .cp-font,#cp-more .cp-fit{display:none!important}' +
    '#dock-key.cp-nk-moved span:not(.hb-key){font-size:9.5px;letter-spacing:-.01em;white-space:nowrap}' +
    '#cp-nk-orig{opacity:.75;font-weight:600}' +
    '#cp-aj{min-width:0!important;max-width:84px!important;padding:3px 8px!important;border-radius:11px!important;opacity:.85}' +
    '#cp-aj small{display:none!important}#cp-aj b{font-size:11px!important}';

  function install(){
    window.__cpNomes = '2026.12.16';
    var st = document.createElement('style'); st.id = 'cp-nomes-css'; st.textContent = CSS; document.head.appendChild(st);
    /* 2) */
    var oRender = renderStageView;
    renderStageView = function(){ var r = oRender.apply(this, arguments); soon(); return r; };
    /* numa música com afinação Drop D / meio tom / um tom, o "padrão" da afinação dos diagramas passa a ser a dela:
       sem escolha guardada abre nela, e escolher "Padrão" fica guardado só nessa música */
    var STD = 'E A D G B E';
    function hasTune(song){ return !!(song && song.view && Object.prototype.hasOwnProperty.call(song.view, 'tuning')); }
    if (typeof applySongView === 'function') {
      var oApply = applySongView;
      applySongView = function(song){
        var r = oApply.apply(this, arguments);
        var t = song && TUNE_MAP[song.tuning];
        if (t && !hasTune(song)) appState.tuning = t;
        return r;
      };
    }
    if (typeof captureSongView === 'function') {
      var oCap = captureSongView;
      captureSongView = function(){
        var song = null;
        try { song = viewState.viewSongId ? findSong(viewState.viewSongId) : null; } catch (e) {}
        var t = song && TUNE_MAP[song.tuning];
        if (!t) return oCap.apply(this, arguments);
        var cur = appState.tuning;
        if (cur === t && !hasTune(song)) {
          /* está na afinação da própria música: nada a guardar */
          appState.tuning = STD;
          try { return oCap.apply(this, arguments); } finally { appState.tuning = cur; }
        }
        if (cur === STD) {
          /* escolheu "Padrão" numa música com outra afinação: guardar a escolha só nela */
          var had = hasTune(song) && song.view.tuning === STD;
          if (had) delete song.view.tuning;
          var r = oCap.apply(this, arguments);
          var v = song.view || (song.view = {});
          if (!hasTune(song)) v.tuning = STD;
          if (!had) { try { touch(song); } catch (e) {} }
          return r;
        }
        return oCap.apply(this, arguments);
      };
    }
    /* 8) */
    var oCloud = updateCloudStatus;
    updateCloudStatus = function(text, color){
      if (text === 'Sincronizado no Drive') text = 'Salvo no Drive';
      else if (text === 'Sincronizando Drive…') text = 'Carregando do Drive…';
      return oCloud.call(this, text, color);
    };
    /* 6) e 10): avisos com os nomes novos */
    var oToast = showToast;
    showToast = function(msg){
      if (typeof msg === 'string') {
        msg = msg.replace(/"\+ Cifra"/g, '"+ Adicionar cifra"').replace(/\+ Cifra ›/g, '+ Adicionar cifra ›')
          .replace(/^Tela cheia: os controles/, 'Botões escondidos: os controles');
        var a = Array.prototype.slice.call(arguments); a[0] = msg;
        return oToast.apply(this, a);
      }
      return oToast.apply(this, arguments);
    };
    /* 11) e 15) */
    if (typeof updateMetroUi === 'function') { var oMetro = updateMetroUi; updateMetroUi = function(){ var r = oMetro.apply(this, arguments); safe(metroText); return r; }; }
    if (typeof syncDock === 'function') { var oDock = syncDock; syncDock = function(){ var r = oDock.apply(this, arguments); safe(keyText); return r; }; }
    try { new MutationObserver(soon).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    safe(apply);
  }
  function ready(){
    return typeof renderStageView === 'function' &&
      typeof updateCloudStatus === 'function' && typeof showToast === 'function' && typeof findSong === 'function' &&
      typeof appState === 'object' && !!$i('stage-dock') && !!window.__cpUx;
  }
  function boot(){
    if (window.__cpNomes) return;
    tries++;
    if (ready()) { safe(install); return; }
    if (tries < 600) setTimeout(boot, 100);
  }
  boot();
})();

/* Busca do início (16/12): o campo "O que você vai tocar hoje?" procura só nas cifras salvas.
   Importar da internet fica no botão "+ Adicionar cifra" (e no atalho no fim da lista). */
(function () {
  if (window.__cpBusca) return;
  var CSS = '#cp-hs-res{margin-top:8px;max-width:36rem;border-radius:14px;background:#fff;color:#0f172a;border:1px solid #e2e8f0;box-shadow:0 10px 30px rgba(0,0,0,.18);max-height:55vh;overflow:auto;padding:6px;position:relative;z-index:30}' +
    'html.dark #cp-hs-res{background:#0f172a;color:#e2e8f0;border-color:#334155}' +
    '#cp-hs-res .cp-hs-lab{font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;opacity:.6;padding:8px 10px 4px}' +
    '#cp-hs-res .cp-hs-empty{font-size:13px;padding:10px;opacity:.85}' +
    '#cp-hs-res .cp-hs-art{display:flex;width:100%;align-items:center;gap:8px;padding:8px 12px;border-radius:12px;font-size:13px;font-weight:700;text-align:left}' +
    '#cp-hs-res .cp-hs-art:hover{background:rgba(148,163,184,.15)}' +
    '#cp-hs-res .cp-hs-art small{font-weight:600;opacity:.6;margin-left:auto}' +
    '#cp-hs-res .cp-hs-more,#cp-hs-res .cp-hs-web{display:block;width:100%;text-align:left;padding:10px 12px;border-radius:12px;font-size:13px;font-weight:700}' +
    '#cp-hs-res .cp-hs-web{border-top:1px solid rgba(148,163,184,.3);margin-top:4px;border-radius:0 0 12px 12px}';
  var MAX_ART = 5, MAX_SONG = 8, MAX_LYR = 5, timer = 0;

  function $(id) { return document.getElementById(id); }
  function esc(s) { try { return escapeHtml(s); } catch (e) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); } }
  function jsA(s) { try { return jsArg(s); } catch (e) { return JSON.stringify(String(s)).replace(/"/g, '&quot;'); } }
  function input() { return $('home-hero-search-input'); }
  function box() {
    var b = $('cp-hs-res'); if (b) return b;
    var inp = input(); var f = inp && inp.closest('form'); if (!f) return null;
    b = document.createElement('div'); b.id = 'cp-hs-res'; b.className = 'hidden'; b.setAttribute('role', 'listbox'); b.setAttribute('aria-label', 'Resultados nas suas cifras');
    f.parentNode.insertBefore(b, f.nextSibling);
    return b;
  }
  function hide() { var b = $('cp-hs-res'); if (b) { b.classList.add('hidden'); b.innerHTML = ''; } }
  function find(q) {
    var split = { artists: [], songs: [], lyrics: [] };
    try { split = splitLibrarySearch(appState.songs, q); } catch (e) {
      var n = String(q).toLowerCase();
      split.songs = (appState.songs || []).filter(function (s) { return (s.title + ' ' + s.artist).toLowerCase().indexOf(n) >= 0; });
    }
    split.lyrics = split.lyrics || [];
    return split;
  }
  function songRow(s) {
    try { return sideSongRowHtml(s, currentKeyOf(getActiveVersionData(s))); } catch (e) {
      return '<button type="button" onclick="selectSong(' + jsA(s.id) + ', null)" class="cp-hs-art">' + esc(s.title) + '<small>' + esc(s.artist) + '</small></button>';
    }
  }
  function lyrRow(r) {
    try { return lyricRowHtml('side', r.song, r.match); } catch (e) { return songRow(r.song); }
  }
  function render(q, fromSubmit) {
    var b = box(); if (!b) return null;
    if (!q) { hide(); return null; }
    var sp = find(q), h = '';
    var nA = sp.artists.length, nS = sp.songs.length, nL = sp.lyrics.length, total = nA + nS + nL;
    if (nA) h += '<p class="cp-hs-lab">Artistas</p>' + sp.artists.slice(0, MAX_ART).map(function (g) {
      return '<button type="button" class="tap cp-hs-art" onclick="cpHomeArtist(' + jsA(g.key) + ')"><span>' + esc(g.name) + '</span><small>' + g.songs.length + ' ' + (g.songs.length > 1 ? 'cifras' : 'cifra') + ' ›</small></button>';
    }).join('');
    if (nS) h += '<p class="cp-hs-lab">Músicas</p>' + sp.songs.slice(0, MAX_SONG).map(songRow).join('');
    if (nL) h += '<p class="cp-hs-lab">Na letra</p>' + sp.lyrics.slice(0, MAX_LYR).map(lyrRow).join('');
    var shown = Math.min(nA, MAX_ART) + Math.min(nS, MAX_SONG) + Math.min(nL, MAX_LYR);
    if (total > shown) h += '<button type="button" class="tap cp-hs-more text-amber-600 dark:text-amber-400" onclick="cpHomeAll()">Ver os ' + total + ' resultados</button>';
    if (!total) h += '<p class="cp-hs-empty">Nenhuma cifra sua com “' + esc(q) + '”.</p>';
    h += '<button type="button" class="tap cp-hs-web text-amber-600 dark:text-amber-400" onclick="cpHomeWeb()">' + (total ? 'Não é nenhuma dessas? ' : '') + 'Buscar “' + esc(q) + '” na internet para adicionar</button>';
    b.innerHTML = h; b.classList.remove('hidden');
    return sp;
  }
  window.cpHomeArtist = function (key) {
    hide();
    try { openLibraryArtist('home', key); } catch (e) {}
    setTimeout(function () { var hf = $('home-library-filter'); if (hf) hf.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 60);
  };
  window.cpHomeAll = function () {
    var q = (input() && input().value || '').trim(); hide();
    var hf = $('home-library-filter');
    if (hf) { hf.value = q; try { libShowAll.home = false; } catch (e) {} try { renderHomeLibrary(); } catch (e) {} hf.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  };
  window.cpHomeWeb = function () {
    var q = (input() && input().value || '').trim(); hide();
    try { openImportModal('online'); } catch (e) { return; }
    var o = $('online-search-input');
    if (o && q) { o.value = q; try { searchOnlineCifras(); } catch (e) {} }
  };
  function submit() {
    var inp = input(); var q = (inp && inp.value || '').trim();
    if (!q) { if (inp) inp.focus(); return; }
    var sp = render(q, true);
    if (sp && !sp.artists.length && sp.songs.length + sp.lyrics.length === 1) {
      var s = sp.songs[0] || sp.lyrics[0].song; hide();
      try { selectSong(s.id, null); } catch (e) {}
    }
  }
  function boot(tries) {
    var inp = input();
    if (!inp || typeof appState === 'undefined' || !window.__cpUx) { if (tries < 200) setTimeout(function () { boot(tries + 1); }, 150); return; }
    window.__cpBusca = '2026.12.16b';
    var st = document.createElement('style'); st.id = 'cp-busca-css'; st.textContent = CSS; document.head.appendChild(st);
    try { triggerHomeHeroSearch = submit; } catch (e) {}
    window.triggerHomeHeroSearch = submit;
    // Busca no Cifra Club direto pelo navegador (JSONP do próprio site), sem depender de serviços intermediários.
    // Se não responder em 8 s, volta ao caminho antigo.
    try {
      if (typeof solrDocsFromBrowser === 'function' && !solrDocsFromBrowser.__cpJsonp) {
        var oSolr = solrDocsFromBrowser, nJ = 0;
        var viaJsonp = function (q) {
          return new Promise(function (res) {
            var cb = '__cpSolr' + (++nJ) + 'x' + Date.now(), s = document.createElement('script'), done = false;
            var fin = function (v) { if (done) return; done = true; clearTimeout(t); try { delete window[cb]; } catch (e) { window[cb] = undefined; } if (s.parentNode) s.parentNode.removeChild(s); res(v); };
            var t = setTimeout(function () { fin(null); }, 8000);
            window[cb] = function (d) { fin(d && d.response && Array.isArray(d.response.docs) ? d.response.docs : null); };
            s.onerror = function () { fin(null); };
            s.async = true;
            s.src = 'https://solr.sscdn.co/cc/h2/?q=' + encodeURIComponent(String(q || '')) + '&callback=' + cb;
            (document.head || document.body).appendChild(s);
          });
        };
        var nova = async function (q) {
          var docs = await viaJsonp(q);
          if (!docs) return oSolr(q);
          return docs.filter(function (d) { return d && d.m && d.a && d.u && d.d; });
        };
        nova.__cpJsonp = 1;
        solrDocsFromBrowser = nova; window.solrDocsFromBrowser = nova;
      }
    } catch (e) {}
    function wire() {
      var inp = input(); if (!inp || inp.__cpBusca) return; inp.__cpBusca = 1;
      inp.placeholder = 'Buscar nas suas cifras: música, artista ou letra';
      inp.setAttribute('aria-label', 'Buscar nas suas cifras');
      inp.setAttribute('autocomplete', 'off');
      var f = inp.closest('form');
      if (f) {
        f.onsubmit = function (e) { e.preventDefault(); submit(); return false; };
        var btn = f.querySelector('button'); if (btn) { btn.setAttribute('aria-label', 'Buscar nas suas cifras'); btn.title = 'Buscar nas suas cifras'; }
      }
      inp.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { render((inp.value || '').trim()); }, 160); });
      inp.addEventListener('keydown', function (e) { if (e.key === 'Escape') { hide(); } });
    }
    wire();
    new MutationObserver(function () { if (input() && !input().__cpBusca) wire(); }).observe(document.body, { childList: true, subtree: true });
    document.addEventListener('click', function (e) {
      var b = $('cp-hs-res'); if (!b || b.classList.contains('hidden')) return;
      if (b.contains(e.target) && e.target.closest('button')) { setTimeout(hide, 0); return; }
      if (!b.contains(e.target) && !(input() && input().closest('form') && input().closest('form').contains(e.target))) hide();
    }, true);
  }
  if (typeof document !== 'undefined') boot(0);
})();

/* Tradução no mesmo formato da Pronúncia (16/12/2026), nos dois apps.
   Pedido: "quero que a opção de tradução e pronuncia fique mais parecidas, o formato da pronuncia é muito bom".
   - O botão Tradução (menu Mais) liga e desliga com um toque, só nesta música, como o botão Pronúncia.
     Antes o segundo toque abria um menu e era preciso entrar nele para desligar.
   - As opções (Palavra, Lacunas, Vocabulário, Onde aparece) ficam em Ajustes › Tradução, logo abaixo de Ajustes › Pronúncia.
   - A linha azul da tradução fica do mesmo tamanho e no mesmo espaçamento da linha verde da pronúncia, colada no verso.
   - O cartão da palavra (modo Palavra) mostra também como a palavra soa, no mesmo formato da pronúncia (em português e/ou AFI).
   Nada da letra muda; a tradução continua guardada em cada música como antes. */
(function(){
  'use strict';
  if (window.__cpTradIgual) return;
  var tries = 0;
  function $i(id){ return document.getElementById(id); }
  function log(e){ try { console.error('cpTradIgual', e); } catch (_) {} }
  function on(fn){ return function(){ try { return fn.apply(this, arguments); } catch (e) { log(e); } }; }
  var mem = {};
  function sget(k){ try { var v = localStorage.getItem(k); return v === null ? mem[k] : v; } catch (e) { return mem[k]; } }
  function sset(k, v){ mem[k] = v; try { localStorage.setItem(k, v); } catch (e) {} }
  function esc(s){ return String(s).replace(/[&<>"]/g, function(c){ return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;' }[c]; }); }
  function trOn(){ try { return !!appState.showTranslation; } catch (e) { return false; } }
  function inStage(){ try { return viewState.currentView === 'stage' && !!viewState.activeSongId; } catch (e) { return false; } }
  function wide(){ return window.innerWidth >= 900; }
  function sideOn(){ return sget('cp_tr_side') === '1'; }

  /* ---------- 1) um toque liga/desliga ---------- */
  function hint(){
    var n = Number(sget('cp_tr_hint') || 0);
    if (n < 3) { sset('cp_tr_hint', String(n + 1)); return 'Tradução ligada nesta música. Palavra, Lacunas e Vocabulário: Ajustes › Tradução.'; }
    return 'Tradução ligada nesta música.';
  }
  function setTr(v){
    if (!inStage() || v === trOn()) return;
    if (v) showToast(hint());            // se faltar traduzir, o aviso "Traduzindo…" toma o lugar deste
    else showToast('Tradução desligada nesta música.');
    toggleTranslation();
  }
  window.cpTrTap = on(function(e){
    if (e && e.preventDefault) e.preventDefault();
    try { if (typeof cp2ClosePop === 'function') cp2ClosePop(); } catch (x) {}
    setTr(!trOn());
  });
  var TAP = 'cpTrTap(event)';
  function wireBtn(){
    var dt = $i('dock-translate'); if (!dt) return;
    if (dt.getAttribute('onclick') !== TAP) dt.setAttribute('onclick', TAP);
    var t = 'Tradução: um toque mostra ou esconde o português de cada linha nesta música. Opções em Ajustes › Tradução';
    if (dt.title !== t) dt.title = t;
  }

  /* ---------- 2) Ajustes › Tradução ---------- */
  var box = null;
  function seg(attr, v, cur, label){ return '<button type="button" class="tap" ' + attr + '="' + v + '" aria-pressed="' + (cur === v) + '">' + label + '</button>'; }
  function render(){
    if (!box) return;
    var shown = trOn(), study = false, gaps = false, due = 0;
    try { study = !!appState.studyMode; gaps = !!appState.gapsMode; } catch (e) {}
    try { due = vocabDue().length; } catch (e) {}
    var yn = function(attr, val){ return '<span class="cp2-seg">' + seg(attr, '1', val ? '1' : '0', 'Sim') + seg(attr, '0', val ? '1' : '0', 'Não') + '</span>'; };
    box.innerHTML =
      '<div class="cp2-mrow cp2-seg-row"><span>Mostrar nesta música</span>' + yn('data-tshow', shown) + '</div>' +
      (shown
        ? '<div class="cp2-mrow cp2-seg-row"><span>Palavra<small class="cp-tr-sub">toque numa palavra: significado e pronúncia</small></span>' + yn('data-tword', study) + '</div>' +
          '<div class="cp2-mrow cp2-seg-row"><span>Lacunas<small class="cp-tr-sub">esconde palavras para treinar</small></span>' + yn('data-tgaps', gaps) + '</div>' +
          (gaps ? '<button type="button" class="tap cp2-mi" data-tact="reveal">Mostrar todas as lacunas</button>' : '') +
          (wide() ? '<div class="cp2-mrow cp2-seg-row"><span>Onde aparece</span><span class="cp2-seg">' + seg('data-tside', '0', sideOn() ? '1' : '0', 'Abaixo da linha') + seg('data-tside', '1', sideOn() ? '1' : '0', 'Ao lado') + '</span></div>' : '')
        : '') +
      '<button type="button" class="tap cp2-mi" data-tact="vocab">Vocabulário' + (due ? ' · ' + due + (due === 1 ? ' palavra para revisar' : ' palavras para revisar') : '') + '</button>' +
      (shown ? '<div class="cp-pron-tip">Toque numa linha azul da letra para ouvir aquele verso. A voz e a velocidade são as mesmas da Pronúncia.</div>'
             : '<div class="cp-pron-tip">A tradução precisa de internet na primeira vez; depois fica guardada nesta música.</div>');
  }
  function redraw(){
    var a = typeof captureScrollAnchor === 'function' ? captureScrollAnchor() : null;
    renderStageView();
    if (typeof restoreScrollAnchor === 'function') restoreScrollAnchor(a);
  }
  function act(t){
    if (t.hasAttribute('data-tshow')) { setTr(t.getAttribute('data-tshow') === '1'); render(); return; }
    if (t.hasAttribute('data-tword')) { var w = t.getAttribute('data-tword') === '1'; if (w !== !!appState.studyMode) toggleStudyMode(); render(); return; }
    if (t.hasAttribute('data-tgaps')) { var g = t.getAttribute('data-tgaps') === '1'; if (g !== !!appState.gapsMode) toggleGapsMode(); render(); return; }
    if (t.hasAttribute('data-tside')) {
      var s = t.getAttribute('data-tside') === '1';
      if (typeof cp2TrSide === 'function') cp2TrSide(s ? 1 : 0); else { sset('cp_tr_side', s ? '1' : '0'); redraw(); }
      render(); return;
    }
    var a = t.getAttribute('data-tact');
    if (a === 'reveal') { revealAllGaps(); return; }
    if (a === 'vocab') { openVocab(); return; }
  }
  function secInstall(){
    if ($i('cp-tr-sec')) return true;
    var sheet = $i('stage-sheet'); if (!sheet) return false;
    var after = $i('cp-pron-sec');
    if (!after) { var secs = sheet.querySelectorAll('.sheet-sec'); for (var i = 0; i < secs.length; i++) { var h = secs[i].querySelector('h3'); if (h && /Leitura/i.test(h.textContent)) after = secs[i]; } }
    if (!after) return false;
    var sec = document.createElement('section'); sec.className = 'sheet-sec collapsed no-print'; sec.id = 'cp-tr-sec';
    sec.innerHTML = '<h3>Tradução</h3><div id="cp-tr-opts"></div>';
    after.parentNode.insertBefore(sec, after.nextSibling);
    box = $i('cp-tr-opts');
    box.addEventListener('click', on(function(e){
      var t = e.target && e.target.closest ? e.target.closest('[data-tshow],[data-tword],[data-tgaps],[data-tside],[data-tact]') : null;
      if (t) act(t);
    }));
    render();
    return true;
  }

  /* ---------- 3) cartão da palavra com a pronúncia ---------- */
  function wordPron(term){
    var P = window.cpPron; if (!P || !term) return Promise.resolve('');
    return P.load().then(function(){
      var f = P.on() ? P.fmt() : 'pt', parts = [];
      if (f !== 'ipa') { var a = P.convertLine(term, 'pt'); if (a && a.known && a.text.toLowerCase() !== term.toLowerCase()) parts.push('<span>' + esc(a.text) + '</span>'); }
      if (f !== 'pt') { var b = P.convertLine(term, 'ipa'); if (b && b.known) parts.push('<span class="cp-wp-ipa">' + esc(b.text) + '</span>'); }
      return parts.join(' · ');
    }).catch(function(){ return ''; });
  }
  function addWordPron(){
    var pop = $i('word-pop'); if (!pop || pop.classList.contains('hidden')) return;
    var term = viewState && viewState.popWord && viewState.popWord.word; if (!term) return;
    var head = pop.querySelector('p.text-lg'); if (!head) return;
    wordPron(term).then(function(html){
      if (!html || !viewState.popWord || viewState.popWord.word !== term) return;
      var old = pop.querySelector('.cp-wp-pron'); if (old) old.remove();
      var p = document.createElement('p'); p.className = 'cp-wp-pron'; p.innerHTML = html;
      p.title = 'Como a palavra soa';
      head.parentNode.insertBefore(p, head.nextSibling);
    });
  }

  var CSS =
    '#stage-cifra-body .translation-line{font-size:.86em!important;line-height:1.3!important;margin:-.05em 0 .3em!important;letter-spacing:.01em}' +
    '#stage-cifra-body:not(.cp2-trside) .pron-line+.translation-line{margin-top:-.24em!important}' +
    '#stage-cifra-body.cp2-trside .translation-line{margin:0!important}' +
    '.cp-tr-sub{display:block;font-size:11.5px;font-weight:500;opacity:.65;margin-top:1px}' +
    '.cp-wp-pron{margin-top:2px;font:600 14px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;color:#166534}' +
    'html.dark .cp-wp-pron{color:#bbf7d0}.cp-wp-pron .cp-wp-ipa{font-family:"Charis SIL","Doulos SIL","Segoe UI","Noto Sans",system-ui,sans-serif;opacity:.85}' +
    '#dock-translate[aria-pressed="true"]{color:#38bdf8}';

  function ready(){
    return typeof renderStageView === 'function' && typeof toggleTranslation === 'function' && typeof toggleStudyMode === 'function' &&
      typeof toggleGapsMode === 'function' && typeof openWordPop === 'function' && typeof showToast === 'function' &&
      typeof viewState === 'object' && typeof appState === 'object' && !!$i('dock-translate') && !!window.cpPron;
  }
  function install(){
    if (window.__cpTradIgual) return;
    window.__cpTradIgual = '2026.12.16';
    var st = document.createElement('style'); st.id = 'cp-tr-igual-css'; st.textContent = CSS; document.head.appendChild(st);
    wireBtn();
    var oRSV = renderStageView;
    renderStageView = function(){
      var r = oRSV.apply(this, arguments);
      try { wireBtn(); if (!secInstall()) {} else render(); } catch (e) { log(e); }
      return r;
    };
    var oWP = openWordPop;
    openWordPop = function(){
      var p = oWP.apply(this, arguments);
      try { addWordPron(); } catch (e) { log(e); }
      return p;
    };
    secInstall();
    // o botao pode ser religado por outra camada depois desta: confere de vez em quando
    var n = 0, iv = setInterval(function(){ wireBtn(); if (++n > 40) clearInterval(iv); }, 500);
  }
  function boot(){
    if (window.__cpTradIgual) return;
    tries++;
    if (ready()) { install(); return; }
    if (tries < 600) setTimeout(boot, 100);
  }
  boot();
})();

/* ===== Cinco ideias (16/12): 2 Tom num botão só, 5 Começar show, 3 Gestos na letra, 1 Modos Tocar/Ensaiar/Aprender.
   Vale para os dois apps (o principal carrega este mesmo arquivo). Tudo funciona sem internet.
   Para desligar tudo de uma vez: localStorage.setItem('cp-cinco-off','1') e recarregar. */
(function(){
  'use strict';
  if (window.__cpCinco) return;
  try { if (localStorage.getItem('cp-cinco-off') === '1') return; } catch (e) {}
  function $i(id){ return document.getElementById(id); }
  function log(e){ try { console.warn('[cp-cinco]', e); } catch (x) {} }
  function safe(fn){ try { return fn(); } catch (e) { log(e); } }
  function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function lget(k){ try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }
  function lset(k, v){ try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function toast(m){ try { showToast(m); } catch (e) {} }
  function inStage(){ try { return viewState.currentView === 'stage'; } catch (e) { return false; } }
  function song(){ try { return findSong(viewState.activeSongId); } catch (e) { return null; } }
  function ver(){ try { return getActiveVersionData(song()); } catch (e) { return null; } }

  function css(){
    if ($i('cp5-css')) return;
    var st = document.createElement('style'); st.id = 'cp5-css';
    st.textContent =
      '.cp5-gone{display:none!important}' +
      '#cp5-bd{position:fixed;inset:0;z-index:58;background:transparent}' +
      '#cp5-tom .cp5-row{display:flex;align-items:center;gap:8px;padding:4px 4px 8px}' +
      '#cp5-tom .cp5-st{flex:1;min-height:56px;border:0;border-radius:14px;background:rgba(148,163,184,.18);color:inherit;font-size:16px;font-weight:800;cursor:pointer}' +
      '#cp5-tom .cp5-k{min-width:86px;text-align:center;font-size:28px;font-weight:900;line-height:1.05}' +
      '#cp5-tom .cp5-k small{display:block;font-size:11px;font-weight:700;opacity:.65}' +
      '#cp5-tom .cp2-mi[disabled]{opacity:.45}' +
      '#cp5-tom select{width:100%;min-height:46px;border-radius:12px;border:1px solid rgba(148,163,184,.4);background:transparent;color:inherit;font:inherit;font-size:14px;font-weight:600;padding:0 10px}' +
      '#cp5-tom select option{color:#0f172a}' +
      '#cp5-tom .cp5-lab{display:block;font-size:12px;font-weight:700;opacity:.7;padding:6px 12px 4px}' +
      '#cp5-tom .cp5-sel{padding:0 8px 6px}' +
      '#cp5-dbd{position:fixed;inset:0;z-index:9998;background:rgba(2,6,23,.55)}' +
      '#cp5-dbox{position:fixed;z-index:9999;left:50%;top:50%;transform:translate(-50%,-50%);width:min(420px,calc(100vw - 28px));max-height:85vh;overflow:auto;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:18px;padding:20px;font:15px/1.45 system-ui,-apple-system,sans-serif;box-shadow:0 20px 50px rgba(0,0,0,.5)}' +
      '#cp5-dbox h3{margin:0 0 8px;font-size:17px;font-weight:800}#cp5-dbox p{margin:0 0 10px}#cp5-dbox .cp5-sub{font-size:13px;opacity:.8}' +
      '#cp5-dcode{width:100%;box-sizing:border-box;margin:4px 0 10px;padding:10px;border-radius:10px;border:1px solid #475569;background:#020617;color:#e2e8f0;font:13px ui-monospace,monospace}' +
      '.cp5-drow{display:flex;gap:8px;margin-bottom:8px}.cp5-db{flex:1;min-height:44px;border:0;border-radius:12px;background:#0ea5e9;color:#0f172a;font-weight:800;font-size:15px;cursor:pointer}.cp5-db.sec{background:#1e293b;color:#e2e8f0;border:1px solid #334155;font-weight:700}' +
      '#cp5-drive:disabled{opacity:.6}' +
      '#cp5-show{margin-left:0;height:44px!important;min-height:44px;flex-shrink:0;white-space:nowrap;padding:0 14px;border-radius:12px;display:inline-flex;align-items:center;gap:6px}' +
      '#cp5-modo-row{padding-top:8px}body.stage-ctrl-hidden #cp5-modo-row{display:none}#cp5-modo{display:inline-flex;flex:none}' +
      '#cp5-modo button{min-height:32px;padding:0 10px;font-size:12px}' +
      '.cp2-seg button.on,#cp5-modo button.on{background:#f59e0b;color:#0f172a}' +
      '#cp5-ens{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding-top:6px}' +
      '#cp5-ens button{min-height:36px;padding:0 12px;border:0;border-radius:12px;background:rgba(148,163,184,.18);color:inherit;font-size:13px;font-weight:700;cursor:pointer}' +
      '#cp5-ens button.on{background:#f59e0b;color:#0f172a}' +
      '#cp5-ens .cp5-dica{flex-basis:100%;font-size:12px;opacity:.75;line-height:1.35}' +
      'body.cp5-tocar #stage-cifra-body .pron-line,body.cp5-tocar #stage-cifra-body .translation-line,body.cp5-tocar #english-tools,body.cp5-tocar #cp-aj,body.cp5-tocar #cp-pron-bar{display:none!important}' +
      'body.cp5-tocar #stage-tools-row>*{display:none!important}' +
      '#cp5-vel{position:fixed;z-index:70;pointer-events:none;padding:6px 10px;border-radius:12px;background:#0f172a;color:#fde68a;font:800 13px/1.2 system-ui,-apple-system,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.4);white-space:nowrap}' +
      '#cp5-vel.hidden{display:none}' +
      '#dock-play{touch-action:none}' +
      '#cp5-gest{position:fixed;left:50%;top:42%;transform:translate(-50%,-50%);z-index:70;pointer-events:none;padding:10px 16px;border-radius:16px;background:rgba(15,23,42,.88);color:#fff;font:800 16px/1.2 system-ui,-apple-system,sans-serif;opacity:0;transition:opacity .18s}' +
      '#cp5-gest.show{opacity:1}';
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------- 2) Tom num botão só ---------- */
  var pop = null, bd = null;
  function closeTom(){ if (pop) { pop.remove(); pop = null; } if (bd) { bd.remove(); bd = null; } }
  function keyNow(){ var ck = $i('stage-current-key'); return ck ? ck.textContent.trim() : ''; }
  function keyOrig(){ var b = $i('stage-original-key-badge'); var m = b && b.textContent.match(/\(original ([^)]+)\)/); return m ? m[1] : ''; }
  function capoTxt(){ var v = ver(); var c = v && v.capo ? String(v.capo) : ''; return c ? c : 'sem capo'; }
  function renderTom(){
    if (!pop) return;
    var k = keyNow(), o = keyOrig();
    var vs = $i('voice-select'), opts = vs ? vs.innerHTML : '';
    var pin = $i('pin-key-btn'), canPin = !!(pin && !pin.classList.contains('hidden'));
    pop.innerHTML =
      '<div class="cp2-ph"><b>Tom</b><span>' + (o ? 'original ' + esc(o) : 'tom original') + '</span><button type="button" class="tap cp2-x" data-a="x" aria-label="Fechar">✕</button></div>' +
      '<div class="cp5-row"><button type="button" class="tap cp5-st" data-a="down" aria-label="Baixar meio tom">− ½ tom</button>' +
      '<span class="cp5-k" aria-live="polite">' + esc(k || '—') + '<small>' + (o ? 'mudado' : 'original') + '</small></span>' +
      '<button type="button" class="tap cp5-st" data-a="up" aria-label="Subir meio tom">+ ½ tom</button></div>' +
      '<button type="button" class="tap cp2-mi" data-a="orig"' + (o ? '' : ' disabled') + '>Voltar ao tom original' + (o ? ' (' + esc(o) + ')' : '') + '</button>' +
      '<button type="button" class="tap cp2-mi" data-a="capo">Capotraste<span style="opacity:.7">' + esc(capoTxt()) + ' ›</span></button>' +
      '<button type="button" class="tap cp2-mi" data-a="nota">♪ Ouvir a nota do tom</button>' +
      (canPin ? '<button type="button" class="tap cp2-mi" data-a="pin">Salvar ' + esc(k) + ' como tom desta música</button>' : '') +
      (opts ? '<label class="cp5-lab" for="cp5-voz">Cantor</label><div class="cp5-sel"><select id="cp5-voz" aria-label="Tom de cada cantor">' + opts + '</select></div>' : '');
    var sel = $i('cp5-voz'); if (sel && vs) sel.value = vs.value;
  }
  function placeTom(){
    var w = Math.min(380, window.innerWidth - 16), dk = $i('dock-key');
    var r = dk && dk.getBoundingClientRect ? dk.getBoundingClientRect() : null;
    if (!r || !r.width) { var h = $i('stage-top-header'); r = h && h.offsetParent ? h.getBoundingClientRect() : { bottom: 60, left: 8 }; }
    pop.style.width = w + 'px';
    pop.style.left = (window.innerWidth < 480 ? 8 : Math.min(Math.max(8, r.left - 40), window.innerWidth - w - 8)) + 'px';
    var top = Math.max(8, Math.round((r.bottom || 60) + 6)); if (top > window.innerHeight * 0.55) top = 8;
    pop.style.top = top + 'px'; pop.style.maxHeight = (window.innerHeight - top - 12) + 'px';
  }
  function openTom(){
    if (pop) { closeTom(); return; }
    try { if (typeof cp2ClosePop === 'function') cp2ClosePop(); } catch (e) {}
    bd = document.createElement('div'); bd.id = 'cp5-bd'; bd.className = 'no-print';
    bd.addEventListener('click', closeTom);
    pop = document.createElement('div'); pop.id = 'cp5-tom'; pop.className = 'cp2-pop no-print'; pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', 'Tom');
    document.body.appendChild(bd); document.body.appendChild(pop);
    renderTom(); placeTom();
    pop.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('[data-a]') : null; if (!b || b.disabled) return;
      var a = b.getAttribute('data-a');
      safe(function(){
        if (a === 'x') closeTom();
        else if (a === 'down' || a === 'up') { transposeActiveSong(a === 'up' ? 1 : -1); setTimeout(renderTom, 30); }
        else if (a === 'orig') { resetTranspose(); setTimeout(renderTom, 30); }
        else if (a === 'capo') { closeTom(); openCapoSheet(); }
        else if (a === 'nota') playPitchCue();
        else if (a === 'pin') { pinCurrentTransposedKey(); setTimeout(renderTom, 30); }
      });
    });
    pop.addEventListener('change', function(e){
      if (!e.target || e.target.id !== 'cp5-voz') return;
      var v = e.target.value; if (!v) return;
      safe(function(){
        var vs = $i('voice-select'); if (vs) vs.value = v;
        if (v === '__save' || v === '__remove') { closeTom(); applyVoice(v); return; }
        applyVoice(v); setTimeout(renderTom, 30);
      });
    });
  }
  window.cpTomPainel = openTom;
  function dockTom(){
    var dock = $i('stage-dock'); if (!dock) return;
    Array.prototype.forEach.call(dock.querySelectorAll('button[onclick]'), function(b){
      var oc = b.getAttribute('onclick') || '';
      if (/transposeActiveSong\(\s*-?1\s*\)/.test(oc)) b.classList.add('cp5-gone');
    });
    var cap = $i('dock-capo'); if (cap) cap.classList.add('cp5-gone');
    var dk = $i('dock-key');
    if (dk) {
      var t = 'Tom: toque para mudar o tom, o capo e o cantor';
      if (dk.title !== t) dk.title = t;
      if (dk.getAttribute('aria-label') !== 'Tom: mudar o tom, o capo e o cantor') dk.setAttribute('aria-label', 'Tom: mudar o tom, o capo e o cantor');
      dk.setAttribute('aria-haspopup', 'dialog');
    }
    var sheet = $i('stage-sheet');
    if (sheet) Array.prototype.forEach.call(sheet.querySelectorAll('.sheet-sec'), function(sec){
      var h = sec.querySelector('h3'); var n = h ? h.textContent.trim() : '';
      if (n === 'Tom e cantores' || n === 'Tom') sec.classList.add('cp5-gone');
    });
    if (pop) renderTom();
  }
  function wireTom(){
    // o toque em Tom abre a faixa (antes voltava ao tom original direto)
    window.addEventListener('click', function(e){
      var dk = e.target && e.target.closest ? e.target.closest('#dock-key') : null;
      if (!dk) return;
      e.preventDefault(); e.stopImmediatePropagation();
      safe(openTom);
    }, true);
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && pop) { e.stopImmediatePropagation(); closeTom(); } }, true);
    window.addEventListener('resize', function(){ if (pop) placeTom(); });
  }

  /* ---------- 5) Começar show ---------- */
  function startShow(){
    var sl = null, ids = [];
    try { sl = findSetlist(viewState.activeSetlistId); ids = sl ? validSongIdsOf(sl) : []; } catch (e) { log(e); }
    if (!sl || !ids.length) { try { playSetlistDirectly(viewState.activeSetlistId); } catch (e) { toast('Adicione músicas a este repertório antes de tocar.'); } return; }
    try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e) {}
    selectSong(ids[0], sl.id);
    var n = 0;
    (function go(){
      if (inStage()) {
        safe(function(){ document.documentElement.scrollTop = 0; var c = $i('stage-scroll-container'); if (c) c.scrollTop = 0; });
        safe(startShowMode);
        setTimeout(function(){ toast('Show começou: ' + ids.length + (ids.length === 1 ? ' música' : ' músicas') + '. Pedal pronto. Para mexer na tela, segure “Segure para liberar”.'); }, 60);
        return;
      }
      if (++n < 30) setTimeout(go, 50);
    })();
  }
  window.cpComecarShow = startShow;
  function showBtn(){
    var play = $i('play-setlist-btn'); if (!play || $i('cp5-show')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'cp5-show';
    b.className = play.className; b.style.background = '#0ea5e9'; b.style.color = '#0f172a';
    b.title = 'Começar show: abre a primeira música com os botões escondidos, a tela sempre acesa e o pedal pronto';
    b.setAttribute('aria-label', 'Começar show');
    b.innerHTML = '🎤 <span>Começar show</span>';
    b.addEventListener('click', function(e){ e.preventDefault(); safe(startShow); });
    play.parentNode.insertBefore(b, play);
  }

  /* ---------- 3) Gestos na letra ---------- */
  var gt = null;
  function flash(msg){
    var g = $i('cp5-gest'); if (!g) { g = document.createElement('div'); g.id = 'cp5-gest'; g.className = 'no-print'; g.setAttribute('aria-hidden', 'true'); document.body.appendChild(g); }
    g.textContent = msg; g.classList.add('show'); clearTimeout(gt); gt = setTimeout(function(){ g.classList.remove('show'); }, 650);
  }
  var SKIP = 'button, a, select, input, textarea, label, .w, .gap, #word-pop, #stage-chords-strip, #stage-song-meta-header, #stage-next-song-card, #same-key-suggestions, #english-tools, #stage-notes, .pron-line, .translation-line, .cpa-ch, [data-chord]';
  function colsAtivas(){ try { return colsOn(); } catch (e) { return false; } }
  function gestures(){
    var sc = $i('stage-scroll-container'); if (!sc || sc.__cp5) return; sc.__cp5 = true;
    var s = null;
    sc.addEventListener('touchstart', function(e){
      if (e.touches.length !== 1) { s = null; return; }
      var t = e.touches[0];
      s = { x: t.clientX, y: t.clientY, t: Date.now(), ok: !(e.target.closest && e.target.closest('#stage-chords-strip, #stage-next-song-card, #same-key-suggestions, input, textarea, select')) };
    }, { passive: true });
    sc.addEventListener('touchmove', function(e){ if (s && e.touches.length !== 1) s = null; }, { passive: true });
    sc.addEventListener('touchend', function(e){
      var a = s; s = null;
      if (!a || !a.ok || !inStage() || viewState.touchLocked) return;
      var t = e.changedTouches && e.changedTouches[0]; if (!t) return;
      var dx = t.clientX - a.x, dy = t.clientY - a.y, dt = Date.now() - a.t;
      if (dt > 700 || Math.abs(dx) < 80 || Math.abs(dy) > Math.abs(dx) * 0.5) return;
      if (a.x < 24 || a.x > window.innerWidth - 24) return; // borda: gesto do próprio iPhone para voltar
      if (colsAtivas()) return; // em colunas o deslizar rola a letra para o lado
      var sel = window.getSelection && window.getSelection(); if (sel && String(sel).length) return;
      var step = dx < 0 ? 1 : -1;
      flash(step > 0 ? 'Próxima música ›' : '‹ Música anterior');
      safe(function(){ navigateSong(step); });
    }, { passive: true });
    // toque duplo: pausa ou retoma a rolagem (quando "Toque na letra" está desligado)
    var last = null;
    sc.addEventListener('click', function(e){
      if (!inStage() || viewState.touchLocked) return;
      try { if (appState.tapNavigation) { last = null; return; } } catch (x) {}
      if (e.target.closest && e.target.closest(SKIP)) { last = null; return; }
      var sel = window.getSelection && window.getSelection(); if (sel && String(sel).length) { last = null; return; }
      var now = Date.now();
      if (last && now - last.t < 380 && Math.abs(e.clientX - last.x) < 40 && Math.abs(e.clientY - last.y) < 40) {
        last = null;
        safe(function(){ try { if (sel && sel.removeAllRanges) sel.removeAllRanges(); } catch (x) {} toggleAutoScroll(); });
        setTimeout(function(){ var on = false; try { on = !!viewState.isScrolling; } catch (x) {} flash(on ? '▶ Rolando' : '❚❚ Pausado'); }, 30);
        return;
      }
      last = { t: now, x: e.clientX, y: e.clientY };
    });
    sc.addEventListener('dblclick', function(e){ if (inStage() && !(e.target.closest && e.target.closest(SKIP))) e.preventDefault(); });
  }
  // arrastar o botão Rolar para cima (mais rápido) ou para baixo (mais devagar)
  function dragSpeed(){
    var dp = $i('dock-play'); if (!dp || dp.__cp5) return; dp.__cp5 = true;
    var d = null, swallow = false;
    function bubble(){
      var v = $i('cp5-vel'); if (!v) { v = document.createElement('div'); v.id = 'cp5-vel'; v.className = 'no-print hidden'; document.body.appendChild(v); }
      var r = dp.getBoundingClientRect();
      var txt = ''; try { txt = 'Velocidade ' + fmtLps(effectiveLps()); } catch (e) {}
      v.textContent = txt + '  ↑ mais rápido · ↓ mais devagar';
      v.classList.remove('hidden');
      v.style.top = Math.max(8, r.top - 44) + 'px';
      v.style.left = Math.max(8, Math.min(window.innerWidth - v.offsetWidth - 8, r.left + r.width / 2 - v.offsetWidth / 2)) + 'px';
    }
    dp.addEventListener('pointerdown', function(e){
      if (e.button && e.button !== 0) return;
      d = { y: e.clientY, x: e.clientX, acc: 0, on: false, id: e.pointerId };
    });
    dp.addEventListener('pointermove', function(e){
      if (!d || e.pointerId !== d.id) return;
      var dy = e.clientY - d.y;
      if (!d.on) {
        if (Math.abs(dy) < 14 || Math.abs(dy) < Math.abs(e.clientX - d.x)) return;
        d.on = true; d.y = e.clientY; dy = 0;
        try { dp.setPointerCapture(e.pointerId); } catch (x) {}
        safe(bubble);
      }
      var steps = Math.trunc(-dy / 16);
      if (steps) {
        d.y -= steps * 16;
        safe(function(){ setScrollPos(posFromLps(effectiveLps()) + steps, true); });
        safe(bubble);
      }
    });
    function end(){
      if (d && d.on) { swallow = true; setTimeout(function(){ swallow = false; }, 400); var v = $i('cp5-vel'); if (v) setTimeout(function(){ v.classList.add('hidden'); }, 900); }
      d = null;
    }
    dp.addEventListener('pointerup', end); dp.addEventListener('pointercancel', end);
    dp.addEventListener('click', function(e){ if (swallow) { swallow = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    var t = 'Rolar: toque para rolar ou pausar; arraste para cima ou para baixo para mudar a velocidade';
    dp.setAttribute('data-cp5', '1'); if (!dp.title || dp.title.indexOf('arraste') < 0) dp.title = t;
  }

  /* ---------- 1) Modos Tocar / Ensaiar / Aprender ---------- */
  var MODOS = { tocar: 'Tocar', ensaiar: 'Ensaiar', aprender: 'Aprender' };
  function modo(){ var m = lget('cp-modo'); return MODOS[m] ? m : ''; }
  var lastApplied = null;
  function ingles(){
    try {
      var v = ver(); if (!v) return 0;
      return sanitizeCifraText(v.content).split('\n').filter(function(l){ return isLyricLine(l) && isLikelyEnglish(l); }).length;
    } catch (e) { return 0; }
  }
  function aprender(){
    var s = song(); if (!s) return;
    if (ingles() < 2) return; // letra em português: não há o que traduzir nem pronunciar
    try { if (window.cpPron && !cpPron.on()) cpPron.setOn(true, true); } catch (e) { log(e); }
    try { if (!appState.showTranslation) toggleTranslation(); } catch (e) { log(e); }
  }
  function ensaioBar(){
    var row = modoRow(); if (!row) return;
    var bar = $i('cp5-ens');
    if (modo() !== 'ensaiar' || !inStage()) { if (bar) bar.remove(); window.cpModoLoop = false; return; }
    window.cpModoLoop = true;
    if (!bar) { bar = document.createElement('div'); bar.id = 'cp5-ens'; bar.className = 'no-print'; }
    if (bar.parentNode !== row) row.appendChild(bar);
    var mOn = false, bpm = ''; try { mOn = !!metro.on; } catch (e) {}
    var mb = $i('stage-metro-bpm'); if (mb) bpm = mb.textContent.trim();
    var temVerso = !!document.querySelector('#stage-cifra-body .pron-line[data-pl], #stage-cifra-body .translation-line');
    var html = '<button type="button" class="tap' + (mOn ? ' on' : '') + '" data-e="metro" aria-pressed="' + mOn + '">🥁 Metrônomo' + (bpm && bpm !== '—' ? ' ' + esc(bpm) : '') + '</button>' +
      '<span class="cp5-dica">' + (temVerso
        ? '🔁 Toque numa linha verde ou azul: o verso se repete, com uma pausa para você cantar junto.'
        : '🔁 Para repetir um verso, ligue a Pronúncia ou a Tradução em Mais e toque na linha.') + '</span>';
    if (bar.__h !== html) { bar.innerHTML = html; bar.__h = html; }
  }
  function modoRow(){
    var meta = $i('stage-song-meta-header'); if (!meta) return null;
    var row = $i('cp5-modo-row');
    if (!row) { row = document.createElement('div'); row.id = 'cp5-modo-row'; row.className = 'no-print'; }
    if (row.parentNode !== meta) meta.appendChild(row);
    return row;
  }
  function seg(){
    var row = modoRow(); if (!row) return;
    var box = $i('cp5-modo');
    if (!box) {
      box = document.createElement('span'); box.id = 'cp5-modo'; box.className = 'cp2-seg no-print'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Jeito da tela');
      box.addEventListener('click', function(e){
        var b = e.target.closest ? e.target.closest('[data-m]') : null; if (!b) return;
        e.stopPropagation(); setModo(b.getAttribute('data-m'));
      });
      row.appendChild(box);
    }
    var m = modo();
    var html = Object.keys(MODOS).map(function(k){ return '<button type="button" class="tap' + (k === m ? ' on' : '') + '" data-m="' + k + '" aria-pressed="' + (k === m) + '">' + MODOS[k] + '</button>'; }).join('');
    if (box.__h !== html) { box.innerHTML = html; box.__h = html; }
  }
  function setModo(m){
    if (m === modo()) { lset('cp-modo', ''); applyModo(true); toast('Modo ' + MODOS[m] + ' desligado: a tela volta ao seu jeito de sempre.'); return; }
    lset('cp-modo', m); lastApplied = null; applyModo(true);
    toast(m === 'tocar' ? 'Tocar: só a cifra e o Rolar. Pronúncia e tradução ficam escondidas.'
      : m === 'ensaiar' ? 'Ensaiar: metrônomo à mão e toque num verso para repetir.'
      : (ingles() >= 2 ? 'Aprender: pronúncia e tradução ligadas.' : 'Aprender: nas músicas em inglês, liga a pronúncia e a tradução.'));
  }
  function applyModo(fromTap){
    var m = modo();
    document.body.classList.toggle('cp5-tocar', m === 'tocar' && inStage());
    seg(); ensaioBar();
    if (m === 'aprender' && inStage()) {
      var id = null; try { id = viewState.activeSongId; } catch (e) {}
      if (fromTap || id !== lastApplied) { lastApplied = id; setTimeout(function(){ safe(aprender); }, 0); }
    }
  }
  function patchMetro(){
    try {
      var o = toggleMetronome;
      toggleMetronome = function(){ var r = o.apply(this, arguments); setTimeout(function(){ safe(ensaioBar); }, 0); return r; };
    } catch (e) { log(e); }
    document.addEventListener('click', function(e){
      var b = e.target.closest ? e.target.closest('#cp5-ens [data-e="metro"]') : null; if (!b) return;
      safe(function(){ toggleMetronome(); });
    });
  }


  /* ---------- 20) Atualizar o Palco Offline pelo Drive ---------- */
  var CP5_APP = 'https://script.google.com/macros/s/AKfycbwieVS82JwxULzQb9pxqOXrLu6tYmMlGUyqILKdQ3hwFzKjyNEATbbXe0eH249He6qF1Q/exec';
  var CP5_CODE = 'cp-palco-codigo';
  function isMain(){ return !!(window.google && google.script && google.script.run); }
  function cleanCode(c){ return String(c || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 128); }
  function box5(html){
    close5();
    var bd = document.createElement('div'); bd.id = 'cp5-dbd'; bd.addEventListener('click', close5);
    var b = document.createElement('div'); b.id = 'cp5-dbox'; b.className = 'no-print'; b.setAttribute('role', 'dialog'); b.innerHTML = html;
    document.body.appendChild(bd); document.body.appendChild(b); return b;
  }
  function close5(){ ['cp5-dbd', 'cp5-dbox'].forEach(function(id){ var x = $i(id); if (x) x.remove(); }); }
  window.cp5FecharDrive = close5;
  /* App principal: o dono pega o código do Palco */
  function ownerKey5(){ try { return localStorage.getItem('cifrapalco_owner_key') || ''; } catch (e) { return ''; } }
  function openCodeBox(trocar){
    var b = box5('<h3>Palco Offline pelo Drive</h3><p class="cp5-sub">Buscando o código…</p>');
    google.script.run.withSuccessHandler(function(r){
      var c = cleanCode(r && r.codigo);
      if (!c) { b.innerHTML = '<h3>Palco Offline pelo Drive</h3><p>Não consegui pegar o código agora.</p><button type="button" class="cp5-db sec" data-x="1">Fechar</button>'; return; }
      b.innerHTML = '<h3>Palco Offline pelo Drive</h3>' +
        '<p>No Palco Offline, toque em <b>Atualizar do Drive</b> e cole este código uma vez. Depois disso, com internet, um toque traz a biblioteca mais nova.</p>' +
        '<input id="cp5-dcode" readonly value="' + esc(c) + '" aria-label="Código do Palco Offline">' +
        '<p class="cp5-sub">Quem tiver este código lê a sua biblioteca inteira, então não mande para ninguém. Se ele vazar, toque em Trocar código: o antigo para de funcionar na hora.</p>' +
        '<div class="cp5-drow"><button type="button" class="cp5-db" data-c="1">Copiar código</button><button type="button" class="cp5-db sec" data-t="1">Trocar código</button></div>' +
        '<button type="button" class="cp5-db sec" data-x="1" style="width:100%">Fechar</button>';
    }).withFailureHandler(function(e){
      b.innerHTML = '<h3>Palco Offline pelo Drive</h3><p>Só o dono do app pega este código.</p><p class="cp5-sub">' + esc(String(e && e.message || e).slice(0, 160)) + '</p><button type="button" class="cp5-db sec" data-x="1">Fechar</button>';
    }).cpPalcoCodigo(ownerKey5(), trocar === true);
  }
  function ownerBtn(){
    var am = $i('cp-am-open'); if (!am || $i('cp5-dopen')) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'cp5-dopen'; b.className = am.className;
    b.innerHTML = '<span class="text-slate-600 dark:text-slate-300">Palco Offline pelo Drive</span><span class="text-[11px] font-bold text-sky-500">Código</span>';
    b.addEventListener('click', function(){ try { if (typeof toggleMobileSidebar === 'function') toggleMobileSidebar(false); } catch (e) {} openCodeBox(false); });
    am.parentNode.insertBefore(b, am.nextSibling);
  }
  /* Palco Offline: botão Atualizar do Drive */
  function askCode(then){
    var b = box5('<h3>Atualizar do Drive</h3>' +
      '<p>Cole o código do Palco. Ele fica no app principal: menu › <b>Palco Offline pelo Drive</b> › Copiar código. Só o seu aparelho de dono mostra esse código.</p>' +
      '<input id="cp5-dcode" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Cole o código aqui" aria-label="Código do Palco">' +
      '<div class="cp5-drow"><button type="button" class="cp5-db" data-ok="1">Atualizar</button><button type="button" class="cp5-db sec" data-x="1">Cancelar</button></div>');
    var inp = $i('cp5-dcode'); setTimeout(function(){ try { inp.focus(); } catch (e) {} }, 50);
    b.querySelector('[data-ok]').addEventListener('click', function(){
      var c = cleanCode(inp.value);
      if (c.length < 32) { inp.style.borderColor = '#ef4444'; toast('Esse código não está completo. Copie de novo no app principal.'); return; }
      try { localStorage.setItem(CP5_CODE, c); } catch (e) {}
      close5(); then(c);
    });
  }
  var busy5 = false;
  function updateFromDrive(){
    if (busy5) return;
    if (navigator.onLine === false) { toast('Sem internet agora. Atualizar do Drive precisa de internet; as músicas deste aparelho continuam abrindo.'); return; }
    var c = ''; try { c = localStorage.getItem(CP5_CODE) || ''; } catch (e) {}
    if (!c) { askCode(go); return; }
    go(c);
    function go(code){
      busy5 = true; toast('Buscando a biblioteca no Drive…');
      var btn = $i('cp5-drive'); if (btn) btn.disabled = true;
      var done = function(){ busy5 = false; var x = $i('cp5-drive'); if (x) x.disabled = false; };
      var ctl = window.AbortController ? new AbortController() : null;
      var tm = setTimeout(function(){ try { ctl && ctl.abort(); } catch (e) {} }, 60000);
      fetch(CP5_APP + '?palco=' + encodeURIComponent(code) + '&t=' + Date.now(), { cache: 'no-store', credentials: 'omit', redirect: 'follow', signal: ctl ? ctl.signal : undefined })
        .then(function(r){ return r.text(); })
        .then(function(t){
          clearTimeout(tm); done();
          var j = null; try { j = JSON.parse(String(t).replace(/^﻿/, '')); } catch (e) {}
          if (j && j.erro === 'codigo') { try { localStorage.removeItem(CP5_CODE); } catch (e) {} toast('Esse código não vale mais. Pegue o novo no app principal (menu › Palco Offline pelo Drive) e toque de novo.'); return; }
          if (j && j.erro) { toast('O Drive não respondeu agora (' + String(j.erro).slice(0, 80) + '). Tente de novo daqui a pouco.'); return; }
          if (!j || !Array.isArray(j.songs)) { toast('Não consegui ler a resposta do Drive. Tente de novo com internet boa.'); return; }
          if (typeof window.cpPalcoLoadText === 'function') window.cpPalcoLoadText(t, 'Drive (Atualizar do Drive)');
        })
        .catch(function(){ clearTimeout(tm); done(); toast('Não consegui falar com o Drive agora. Confira a internet e tente de novo.'); });
    }
  }
  window.cpAtualizarDoDrive = updateFromDrive;
  function palcoBtn(){
    var card = $i('cp-palco-card'); if (!card || $i('cp5-drive')) return;
    var row = card.querySelector('.cpp-row'); if (!row) return;
    var b = document.createElement('button'); b.type = 'button'; b.id = 'cp5-drive'; b.className = 'tap cpp-btn cpp-main';
    b.textContent = '☁️ Atualizar do Drive';
    b.title = 'Com internet: traz a biblioteca mais nova do app principal, sem arquivo';
    b.addEventListener('click', function(){ safe(updateFromDrive); });
    row.appendChild(b);
  }
  function driveUi(){ if (isMain()) safe(ownerBtn); else safe(palcoBtn); }
  document.addEventListener('click', function(e){
    var t = e.target; if (!t || !t.closest || !t.closest('#cp5-dbox')) return;
    if (t.closest('[data-x]')) { close5(); return; }
    if (t.closest('[data-t]')) { if (t.getAttribute('data-sure') !== '1') { t.setAttribute('data-sure', '1'); t.textContent = 'Confirmar troca'; return; } openCodeBox(true); return; }
    if (t.closest('[data-c]')) { var i = $i('cp5-dcode'); if (!i) return; try { i.select(); } catch (x) {} var ok = false; try { if (navigator.clipboard) { navigator.clipboard.writeText(i.value); ok = true; } } catch (x) {} if (!ok) { try { ok = document.execCommand('copy'); } catch (x) {} } toast(ok ? 'Código copiado. Cole no Palco Offline em Atualizar do Drive.' : 'Selecione o código e copie.'); }
  });

  /* ---------- ligar ---------- */
  function after(){ safe(dockTom); safe(showBtn); safe(gestures); safe(dragSpeed); safe(function(){ applyModo(false); }); }
  function install(){
    window.__cpCinco = '2026.12.16';
    css(); wireTom(); patchMetro();
    var oR = renderStageView;
    renderStageView = function(){ var r = oR.apply(this, arguments); after(); return r; };
    try {
      var oS = renderSetlistView;
      renderSetlistView = function(){ var r = oS.apply(this, arguments); safe(showBtn); return r; };
    } catch (e) { log(e); }
    try {
      var oV = switchMainView;
      switchMainView = function(){ var r = oV.apply(this, arguments); safe(function(){ applyModo(false); }); if (!inStage()) closeTom(); return r; };
    } catch (e) { log(e); }
    after(); driveUi();
    var n = 0, iv = setInterval(function(){ after(); if (++n > 20) clearInterval(iv); }, 500);
    setInterval(driveUi, 1500);
  }
  var tries = 0;
  function ready(){
    return typeof renderStageView === 'function' && typeof transposeActiveSong === 'function' && typeof navigateSong === 'function' &&
      typeof toggleAutoScroll === 'function' && typeof startShowMode === 'function' && typeof setScrollPos === 'function' &&
      !!document.body && !!$i('stage-dock');
  }
  function boot(){
    if (window.__cpCinco) return;
    tries++;
    if (ready() && ((window.__cpUx2 && window.__cpNomes) || tries > 100)) { install(); return; }
    if (tries < 600) setTimeout(boot, 100);
  }
  boot();
})();
