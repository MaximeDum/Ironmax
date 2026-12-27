/* Ironmax · analyse d'une séance par répétition.
   Même code utilisé par l'appli (navigateur) et par Claude pour les mises à jour manuelles (node).
   Entrées :
     plan    = {sport:"velo"|"course", n, repSec, recSec, target}  target en W (vélo) ou m/s (course)
               (n=0 → séance continue : analyse de dérive uniquement)
     st      = {time:[s], hr:[bpm], watts:[W]?, speed:[m/s]?}  (1 point par seconde de préférence)
     prof    = {fcmax, fcrest}
   Sortie : {reps:[], recs:[], sum:{}, verdict:"ok"|"up"|"warn", comment:"..."} */
(function (root) {
  "use strict";
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN;
  const median = a => { if (!a.length) return NaN; const b = a.slice().sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
  const fmtT = s => { s = Math.round(s); return Math.floor(s / 60) + "'" + (s % 60 ? String(s % 60).padStart(2, "0") + "\"" : ""); };
  const pace = v => { if (!v) return "—"; const s = Math.round(1000 / v); return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0") + "/km"; };

  // Rééchantillonne à 1 Hz (les fichiers peuvent avoir des trous).
  function resample(st) {
    const t = st.time || st.hr.map((_, i) => i), T = Math.round(t[t.length - 1]) + 1, out = { hr: new Array(T), val: new Array(T), dist: st.distance ? new Array(T) : null };
    const val = st.watts || st.speed || [];
    let j = 0;
    for (let s = 0; s < T; s++) { while (j < t.length - 1 && t[j + 1] <= s) j++; const gap = j < t.length - 1 && t[j + 1] - t[j] > 3 && s > t[j] + 1;   // trou dans l'enregistrement (pause montre) : immobile, pas la dernière vitesse recopiée
      out.hr[s] = st.hr ? st.hr[j] : null; out.val[s] = gap ? 0 : (val[j] != null ? val[j] : 0); if (out.dist) out.dist[s] = st.distance[j] != null ? st.distance[j] : (s ? out.dist[s - 1] : 0); }
    // Sauts GPS (sous un pont, le long des berges…) : la distance « rattrape » d'un coup des centaines de mètres alors que la vitesse
    // de la montre reste normale. S'il y en a, la distance est reconstruite à partir de la vitesse (bornée à 7 m/s).
    if (out.dist && !st.watts && st.speed) {
      let n = 0, extra = 0;
      let prevJ = -99;
      for (let s = 1; s < T; s++) { const inc = out.dist[s] - out.dist[s - 1], v = out.val[s] || 0; if (inc > Math.max(10, 3 * v + 3)) { if (s - prevJ > 15) n++; prevJ = s; extra += inc - v; } }
      if (n) { const raw = out.dist[T - 1]; let c = 0; const cum = new Array(T); for (let s = 0; s < T; s++) { c += Math.min(7, Math.max(0, out.val[s] || 0)); cum[s] = c; }
        // on ne corrige que si l'écart est net (≥ 300 m et ≥ 4 %) : un GPS qui décroche puis rattrape sans rien inventer est laissé tel quel
        if (raw - c > Math.max(300, 0.04 * raw)) { out.dist = cum; out.gps = { n, raw, fix: c }; } }
    }
    return out;
  }
  // FC nettoyée : un point qui s'écarte de plus de 10 bpm de la médiane sur 15 s est remplacé par cette médiane (pics de capteur).
  function cleanHR(hr) {
    const out = hr.slice();
    for (let i = 0; i < hr.length; i++) {
      if (hr[i] == null) continue;
      const w = []; for (let k = Math.max(0, i - 7); k <= Math.min(hr.length - 1, i + 7); k++) if (hr[k] != null && hr[k] > 30) w.push(hr[k]);
      const m = median(w); if (!isNaN(m) && Math.abs(hr[i] - m) > 10) out[i] = m;
    }
    return out;
  }
  const smooth = (a, w) => { const o = new Array(a.length); let s = 0; const q = []; for (let i = 0; i < a.length; i++) { q.push(a[i] || 0); s += a[i] || 0; if (q.length > w) s -= q.shift(); o[i] = s / q.length; } return o; };

  // Over-under : dans un bloc, la puissance alterne entre un « under » (sous le seuil) et un « over » (au-dessus).
  // La moyenne du bloc ne dit pas l'essentiel : on relève le pic de FC à la fin de chaque over (la FC suit avec ~10–20 s de retard)
  // et le creux à la fin de chaque under. Bon signe : la FC redescend dans les unders et les pics plafonnent.
  function ouCycles(val, hr, s0, s1) {
    if (s1 - s0 < 360) return null;
    const sm = smooth(val.slice(s0, s1), 10).map((_, i, a) => a[Math.min(a.length - 1, i + 5)]);   // moyenne 10 s recentrée
    const srt = sm.filter(v => v > 0).sort((x, y) => x - y); if (srt.length < 300) return null;
    const p20 = srt[Math.floor(srt.length * .2)], p80 = srt[Math.floor(srt.length * .8)];
    if (!(p20 > 0) || p80 / p20 < 1.06) return null;
    const thr = (p20 + p80) / 2; let seg = [], st = -1;
    for (let i = 0; i < sm.length; i++) { if (sm[i] >= thr && st < 0) st = i; if ((sm[i] < thr || i === sm.length - 1) && st >= 0) { seg.push([st, i]); st = -1; } }
    const mg = []; seg.forEach(q => { const l = mg[mg.length - 1]; if (l && q[0] - l[1] < 8) l[1] = q[1]; else mg.push(q.slice()); });
    const ov = mg.filter(q => q[1] - q[0] >= 25 && q[1] - q[0] <= 200).map(q => [q[0] + s0, q[1] + s0]);
    if (ov.length < 3) return null;
    const hmax = (x, y) => { const w = hr.slice(Math.max(0, x), Math.min(hr.length, y)).filter(h => h > 30); return w.length ? Math.max(...w) : null; };
    const hmin = (x, y) => { const w = hr.slice(Math.max(0, x), Math.min(hr.length, y)).filter(h => h > 30); return w.length ? Math.min(...w) : null; };
    const pk = [], tr = [];
    ov.forEach((o, k) => { const nx = ov[k + 1]; pk.push(hmax(o[0], Math.min(o[1] + 25, nx ? nx[0] + 5 : s1 + 20)));
      if (nx) tr.push(hmin(o[1] + 15, nx[0] + 10)); });
    const pO = mean(ov.flatMap(o => val.slice(o[0], o[1]))), inO = new Uint8Array(s1 - s0); ov.forEach(o => { for (let k = o[0]; k < o[1]; k++) inO[k - s0] = 1; });
    const pU = mean(val.slice(s0, s1).filter((v, k) => !inO[k] && v > 0));
    return { pk: pk.map(Math.round), tr: tr.map(Math.round), pO: Math.round(pO), pU: Math.round(pU), oDur: Math.round(mean(ov.map(o => o[1] - o[0]))) };
  }

  function detectReps(val, plan) {
    const tMin = plan.tg ? Math.min(...plan.tg) : plan.target, rMin = plan.rs ? Math.min(...plan.rs) : plan.repSec;
    const sm = smooth(val, plan.sport === "velo" ? 30 : 20), thr = tMin * 0.88;
    let segs = [], start = -1;
    for (let i = 0; i < sm.length; i++) {
      if (sm[i] >= thr && start < 0) start = i;
      if ((sm[i] < thr || i === sm.length - 1) && start >= 0) { segs.push([start, i]); start = -1; }
    }
    // fusionne les coupures de moins de 20 s (feu rouge, virage, relance)
    const merged = [];
    segs.forEach(s => { const l = merged[merged.length - 1]; if (l && s[0] - l[1] < 20) l[1] = s[1]; else merged.push(s.slice()); });
    // le lissage décale les bords : on recale de la moitié de la fenêtre
    const off = plan.sport === "velo" ? 15 : 10;
    let reps = merged.map(s => [Math.max(0, s[0] - off), Math.max(0, s[1] - off)]).filter(s => s[1] - s[0] >= rMin * 0.5);
    if (reps.length > plan.n) reps = reps.map((s, i) => [s, i]).sort((a, b) => (b[0][1] - b[0][0]) - (a[0][1] - a[0][0])).slice(0, plan.n).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    return reps;
  }

  function analyze(plan, st, prof) {
    const TG = i => (plan.tg && plan.tg[i]) || plan.target, RS = i => (plan.rs && plan.rs[i]) || plan.repSec;
    const R = prof.fcmax - prof.fcrest, z1 = Math.round(prof.fcrest + 0.6 * R);
    const r = resample(st), hr = cleanHR(r.hr), val = r.val, isBike = plan.sport === "velo";
    // allure d'un passage = distance parcourue / temps en mouvement (comme Strava), plus juste que la moyenne de la vitesse lissée
    const spd = (x, y, ix) => { if (!isBike && r.dist && ix.length >= 30) { const d = r.dist[Math.min(y, r.dist.length) - 1] - r.dist[x]; if (d > 0) return d / ix.length; } return mean(ix.map(i => val[i])); };
    const fmtV = v => isBike ? Math.round(v) + " W" : pace(v);
    const res = { reps: [], recs: [], sum: {}, verdict: "ok", comment: "", gpsJ: r.gps || null };
    if (!val.some(v => v > 0)) {
      const h = hr.filter(x => x > 30), m = mean(h);
      res.sum = { avgHR: m };
      res.comment = isNaN(m) ? "Ni puissance ni FC exploitables sur cette séance." : `Pas de ${isBike ? "puissance" : "vitesse"} enregistrée (${isBike ? "vélo hors Zwift, ex. Technogym" : "capteur absent"}) : FC moyenne ${Math.round(m)} bpm, max ${Math.round(Math.max(...h))} bpm. Analyse des répétitions impossible.`;
      return res;
    }
    // --- séance continue : dérive cardiaque (efficacité 1re moitié vs 2e moitié, hors 10 premières minutes)
    if (!plan.n) {
      const a = 600; let b = val.length; if (b - a < 1200) { res.comment = "Séance trop courte pour mesurer la dérive."; return res; }
      // bloc plus soutenu en fin de séance (ex. « 1h Z2 + 20' tempo ») : repéré par la FC qui monte et reste haute
      // jusqu'à la fin (pauses tolérées). Il est sorti du calcul de dérive et affiché à part.
      const med = x => { const y = x.filter(v => v > 0).sort((p, q) => p - q); return y.length ? y[y.length >> 1] : 0; };
      const h60 = []; for (let i = 0; i < hr.length; i++) { const w = hr.slice(Math.max(0, i - 60), i + 1).filter(x => x > 30); h60.push(w.length ? mean(w) : 0); }
      const baseH = med(hr.slice(a, Math.floor(val.length * .55)));
      let tStart = null, gap = 0;
      for (let i = val.length - 1; i > a + 1200; i--) {
        if (!(val[i] > 0.5)) { if (++gap > 300) break; continue; }
        if (h60[i] >= baseH + 7) { tStart = i; gap = 0; } else if (++gap > 90) break;
      }
      const moveIdx = (x, y) => { const r = []; for (let i = x; i < y; i++) if (val[i] > .5) r.push(i); return r; };
      let tempo = null;
      // la FC suit l'allure avec 1 à 3 min de retard : on recule le début du tempo tant que l'allure y est déjà plus rapide
      if (tStart != null) { const baseV = med(val.slice(a, Math.floor(val.length * .55))), mv = (x, y) => mean(val.slice(Math.max(0, x), y).filter(v => v > .5));
        let s0 = tStart; while (s0 > tStart - 180 && mv(s0 - 60, s0) >= baseV * 1.06) s0 -= 10; tStart = s0; }
      // fin du tempo : la dernière minute où l'allure (moyenne 60 s) est encore nettement au-dessus de l'endurance.
      // Un arrêt court (feu, regroupement) est toléré ; un retour au trot après le bloc ne compte plus dans le tempo.
      let tEnd = val.length;
      if (tStart != null) { const baseV = med(val.slice(a, Math.floor(val.length * .55))), v60 = i => { const w = val.slice(Math.max(0, i - 59), i + 1).filter(v => v > .5); return w.length >= 20 ? mean(w) : null; };
        let last = null; for (let i = tStart; i < val.length; i++) { const v = v60(i); if (v != null && v >= baseV * 1.06) last = i; else if (last != null && i - last > 75) break; }
        if (last != null && last - tStart >= 300) tEnd = Math.min(val.length, last + 1); }
      if (tStart != null) { const ix = moveIdx(tStart, tEnd); if (ix.length >= 300) { tempo = { s: tStart, dur: ix.length, v: spd(tStart, tEnd, ix), hr: mean(ix.map(i => hr[i]).filter(h => h > 30)), cool: Math.round(moveIdx(tEnd, val.length).length / 60) }; b = tStart; } }
      // un tour de montre en fin de séance nettement plus rapide que l'endurance = le tempo, tel que l'athlète l'a découpé
      if (st.laps && st.laps.length) { const baseV = med(val.slice(a, Math.floor(val.length * .55))), L = st.laps.filter(l => l[1] - l[0] >= (st.forced ? 60 : 300));
        const lt = L.length ? L[L.length - 1] : null;
        if (lt && (st.forced || (lt[0] > a + 1200 && val.length - lt[1] <= 240))) { const ix = moveIdx(lt[0], Math.min(lt[1], val.length)), v = spd(lt[0], Math.min(lt[1], val.length), ix);
          if (ix.length >= (st.forced ? 60 : 300) && (st.forced || v >= baseV * 1.06)) { tempo = { s: lt[0], dur: ix.length, v, hr: mean(ix.map(i => hr[i]).filter(h => h > 30)), cool: Math.round(moveIdx(lt[1], val.length).length / 60), lap: 1 }; b = lt[0]; } } }
      const m = a + ((b - a) >> 1), ef = (x, y) => mean(val.slice(x, y).filter(v => v > 0)) / mean(hr.slice(x, y).filter(h => h > 30));
      const d = (ef(a, m) / ef(m, b) - 1) * 100;
      const zi = moveIdx(0, b);
      res.sum = { drift: d, avgHR: mean(zi.map(i => hr[i]).filter(h => h > 30)), avgV: mean(zi.map(i => val[i])) };
      res.verdict = d <= 5 ? "ok" : "warn";
      const dTxt = `dérive cardiaque ${d.toFixed(1).replace(".", ",")} % (${d <= 3 ? "très stable" : d <= 5 ? "correcte" : "marquée : chaleur, hydratation ou fatigue"})`;
      if (tempo) {
        res.reps = [{ dur: zi.length, v: res.sum.avgV, hr: res.sum.avgHR, label: "Z2" }, { s: tempo.s, dur: tempo.dur, v: tempo.v, hr: tempo.hr, label: "Tempo" }];
        res.comment = `Z2 : ${fmtV(res.sum.avgV)} pour ${Math.round(res.sum.avgHR)} bpm · ${dTxt} · tempo final ${Math.round(tempo.dur / 60)}' à ${fmtV(tempo.v)}, ${Math.round(tempo.hr)} bpm${tempo.cool >= 2 ? ` · puis ${tempo.cool}' de retour au calme` : ""}.`;
      } else res.comment = `${fmtV(res.sum.avgV)} pour ${Math.round(res.sum.avgHR)} bpm de moyenne · ${dTxt}.`;
      if (res.gpsJ) res.comment = res.comment.replace(/\.$/, "") + (res.gpsJ ? ` · distance corrigée : ${res.gpsJ.n} saut${res.gpsJ.n > 1 ? "s" : ""} GPS, ${(res.gpsJ.raw/1000).toFixed(1).replace(".", ",")} → ${(res.gpsJ.fix/1000).toFixed(1).replace(".", ",")} km` : "") + ".";
      return res;
    }
    // --- séance fractionnée
    // Les tours de montre font référence (Maxime les appuie proprement) : s'ils correspondent au format prévu
    // (durée ±30 %, intensité au-dessus de l'endurance), ce sont eux les blocs. La détection automatique ne sert qu'à défaut.
    let reps = null;
    if (!st.forced && st.laps && st.laps.length && plan.repSec) {
      const base = median(val.filter(x => x > 0)) || 0;
      const okL = st.laps.map(l => [Math.max(0, l[0]), Math.min(l[1], val.length)]).filter(l => { const d = l[1] - l[0]; if (!(plan.rs || [plan.repSec]).some(R => d >= R * 0.7 && d <= R * 1.3)) return false;
        const v = mean(val.slice(l[0], l[1]).filter(x => x > 0)); return v >= plan.target * 0.85 || v >= base * 1.08; });
      if (okL.length >= Math.min(plan.n || 2, 2)) { reps = okL.slice(0, Math.max(plan.n || okL.length, okL.length)); res.src = "laps"; }
    }
    if (!reps) { reps = detectReps(val, plan); res.src = "auto"; }
    // tours de la montre : complètent la détection auto (ex. bloc ralenti par le GPS), sans la remplacer (tours souvent appuyés en retard)
    if (res.src === "auto" && st.laps && st.laps.length && reps.length < plan.n) {
      const ov = (x, y) => Math.max(0, Math.min(x[1], y[1]) - Math.max(x[0], y[0]));
      (() => { const pw = st.power, rp = pw && reps.length ? mean(reps.map(r => mean(pw.slice(r[0], r[1]).filter(x => x > 0)))) : null;
        return st.laps.filter(l => { const d = l[1] - l[0]; if (d < plan.repSec * 0.7 || d > plan.repSec * 1.3) return false;
          const v = mean(val.slice(l[0], l[1])), p = rp ? mean(pw.slice(l[0], l[1]).filter(x => x > 0)) : null;
          return v >= plan.target * 0.8 || (p && p >= rp * 0.93); }); })()
        .forEach(l => { if (reps.length < plan.n && !reps.some(r => ov(r, l) > (l[1] - l[0]) * 0.3)) { reps.push([l[0], l[1]]); } });
      reps.sort((x, y) => x[0] - y[0]);
    }
    // blocs corrigés à la main par l'athlète : ils font foi
    if (st.forced && st.laps && st.laps.length) reps = st.laps.map(l => [Math.max(0, l[0]), Math.min(l[1], val.length)]).filter(l => l[1] - l[0] >= 30);
    // tours de la montre qui correspondent au format prévu : ils priment sur un bloc détecté plus court (allure qui chute
    // dans un virage, à un feu…) — le tour appuyé par l'athlète dit où le bloc commence et finit vraiment
    if (res.src === "auto" && st.laps && st.laps.length && reps.length) {
      const ov = (x, y) => Math.max(0, Math.min(x[1], y[1]) - Math.max(x[0], y[0]));
      const okL = st.laps.filter(l => { const d = l[1] - l[0]; return d >= plan.repSec * 0.7 && d <= plan.repSec * 1.3; });
      reps = reps.map(r => { const l = okL.find(q => ov(q, r) >= (r[1] - r[0]) * 0.6 && q[1] - q[0] > r[1] - r[0] + 15);
        if (!l) return r; const vr = mean(val.slice(r[0], r[1])), vl = mean(val.slice(l[0], l[1]));
        return vl >= vr * 0.9 ? [l[0], l[1]] : r; });
    }
    reps.forEach((s, i) => {
      const seg = val.slice(s[0], s[1]), h = hr.slice(s[0] + 60, s[1]).filter(x => x > 30);   // FC hors 1re minute (temps de réponse)
      // vélo en extérieur : puissance normalisée (moyenne glissante 30 s à la puissance 4), qui compte l'effort réel malgré les descentes en roue libre
      const np = a => { if (a.length < 60) return mean(a); const r = []; let acc = 0; for (let k = 0; k < a.length; k++) { acc += a[k]; if (k >= 30) acc -= a[k - 30]; if (k >= 29) r.push(Math.pow(acc / 30, 4)); } return Math.pow(mean(r), .25); };
      const avgV = isBike && prof.outdoor ? np(seg) : (!isBike && r.dist) ? spd(s[0], s[1], (() => { const q = []; for (let i = s[0]; i < s[1]; i++) if (val[i] > .5) q.push(i); return q; })()) : mean(seg), third = Math.max(30, Math.floor((s[1] - s[0] - 60) / 3));
      const hStart = mean(hr.slice(s[0] + 60, s[0] + 60 + third).filter(x => x > 30)), hEnd = mean(hr.slice(s[1] - third, s[1]).filter(x => x > 30));
      const pw = st.power ? mean(st.power.slice(s[0], s[1]).filter(x => x > 0)) : null;
      res.reps.push({ i: i + 1, s: s[0], dur: s[1] - s[0], v: avgV, pct: avgV / TG(i) * 100, hr: mean(h), hrEnd: hEnd, intra: hEnd - hStart, pw, ou: isBike && plan.ou ? ouCycles(val, hr, s[0], s[1]) : null });
      const next = reps[i + 1] ? reps[i + 1][0] : Math.min(val.length, s[1] + (plan.recSec || 300));
      if (reps[i + 1] || plan.recSec) {
        const peak = Math.max(...hr.slice(Math.max(0, s[1] - 10), Math.min(hr.length, s[1] + 15)).filter(x => x > 30));
        const at60 = hr[Math.min(hr.length - 1, s[1] + 60)];
        let tz = null; for (let k = s[1]; k < Math.min(next, hr.length); k++) if (hr[k] > 30 && hr[k] < z1) { tz = k - s[1]; break; }
        if (reps[i + 1]) res.recs.push({ i: i + 1, dur: next - s[1], drop60: peak - at60, tz });
      }
    });
    // --- partie continue (Z2) : hors 10 premières et 10 dernières minutes, hors blocs et 3 min après chaque bloc
    { const inRep = new Uint8Array(val.length); reps.forEach(s => { for (let k = s[0]; k < Math.min(val.length, s[1] + 180); k++) inRep[k] = 1; });
      const idx = []; for (let k = 600; k < val.length - 600; k++) if (!inRep[k] && val[k] > 0) idx.push(k);
      if (idx.length >= 600) { const v = mean(idx.map(k => val[k])), h = mean(idx.map(k => hr[k]).filter(x => x > 30));
        // part de cette Z2 faite APRÈS les blocs (le cœur y reste plus haut), et minutes de travail qui la précèdent
        const lastEnd = reps.length ? reps[reps.length - 1][1] : Infinity, post = idx.filter(k => k >= lastEnd).length / idx.length;
        const workMin = reps.reduce((t, r) => t + (r[1] - r[0]), 0) / 60;
        res.z2 = [idx.length, v, h, Math.round(post * 100) / 100, Math.round(workMin)]; } }
    // contrôle GPS (course) : un bloc nettement plus lent avec la même puissance, la même FC → allure estimée depuis la puissance
    if (!isBike && res.reps.length >= 3 && res.reps.every(x => x.pw > 0)) {
      const med = arr => { const s = arr.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
      const mV = med(res.reps.map(x => x.v)), mP = med(res.reps.map(x => x.pw)), mH = med(res.reps.map(x => x.hr));
      res.reps.forEach(x => { if (Math.abs(x.v / mV - 1) > 0.025 && Math.abs(x.pw / mP - 1) < 0.03 && Math.abs(x.hr - mH) < 5) { x.gps = 1; x.vMeas = x.v; x.v = mV * x.pw / mP; x.pct = x.v / TG(x.i - 1) * 100; } });
      const g = res.reps.filter(x => x.gps); if (g.length) res.gps = g.map(x => `bloc ${x.i} mesuré à ${pace(x.vMeas)} mais même puissance que les autres → ≈ ${pace(x.v)} (GPS)`);
    }
    const n = res.reps.length, pct = mean(res.reps.map(x => x.pct)), first = res.reps[0], last = res.reps[n - 1];
    // blocs d'intensités différentes (ex. 25' à 230 W puis 60' à 207 W) : la dérive se lit dans chaque bloc, pas d'un bloc à l'autre
    const drift = plan.tg ? mean(res.reps.map(x => x.intra / x.hr * 100)) : n > 1 ? (last.hr / first.hr - 1) * 100 : (first ? first.intra / first.hr * 100 : 0);
    const shortReps = res.reps.filter(x => x.dur < RS(x.i - 1) * 0.9).length;
    const drop = mean(res.recs.map(x => x.drop60));
    res.sum = { n, N: plan.n, pct, drift, drop, z1, shortReps };
    // --- verdict
    const bits = [], warn = [];
    if (!n) { res.verdict = "warn"; res.comment = "Aucune répétition détectée à l'intensité prévue : séance faite plus facile, ou capteur absent."; return res; }
    if (n < plan.n) warn.push(`${n}/${plan.n} répétitions`);
    // un seul bloc un peu court (≥ 75 %) avec ≥ 90 % du travail prévu fait : noté, mais pas pénalisé
    const workPct = res.reps.reduce((t, x) => t + Math.min(x.dur, RS(x.i - 1)), 0) / (plan.rs ? plan.rs.reduce((a, b) => a + b, 0) : plan.n * plan.repSec) * 100, sr = res.reps.filter(x => x.dur < RS(x.i - 1) * 0.9);
    const note = [];
    if (shortReps === 1 && sr[0].dur >= RS(sr[0].i - 1) * 0.75 && workPct >= 90) note.push(`bloc ${sr[0].i} : ${fmtT(sr[0].dur)} au lieu de ${fmtT(RS(sr[0].i - 1))} (${Math.round(workPct)} % du travail fait)`);
    else if (shortReps) warn.push(`${shortReps} répétition${shortReps > 1 ? "s" : ""} écourtée${shortReps > 1 ? "s" : ""}`);
    // dernier bloc qui ralentit nettement par rapport aux autres
    if (n >= 3 && !plan.tg) { const prev = mean(res.reps.slice(0, -1).map(x => x.v)), f = (1 - last.v / prev) * 100;
      if (f >= 4) warn.push(`dernier bloc nettement plus lent (${fmtV(last.v)})`); else if (f >= 2) note.push(`dernier bloc un peu plus lent (${fmtV(last.v)} contre ${fmtV(prev)})`); }
    const cible = pct >= 97 && pct <= 103 ? "cible tenue" : pct > 103 ? `+${Math.round(pct - 100)} % au-dessus de la cible` : `${Math.round(100 - pct)} % sous la cible`;
    if (pct < 97) warn.push("intensité sous la cible");
    if (plan.tg) bits.push(`${n}/${plan.n} blocs : ${res.reps.map(x => `${fmtT(x.dur)} à ${fmtV(x.v)}`).join(" puis ")} (${cible})`);
    else bits.push(`${n}/${plan.n} × ${fmtT(plan.repSec)} à ${fmtV(mean(res.reps.map(x => x.v)))} (${cible})`);
    if (plan.tg) bits.push(`FC ${res.reps.map(x => `${Math.round(x.hr)} bpm (${Math.round(x.hrEnd)} en fin)`).join(" puis ")} · dérive dans les blocs ${drift.toFixed(1).replace(".", ",")} %`);
    else bits.push(`FC moyenne ${res.reps.map(x => Math.round(x.hr)).join(" → ")} bpm` + (n > 1 ? ` (${drift >= 0 ? "+" : ""}${drift.toFixed(1).replace(".", ",")} %, ${Math.abs(drift) <= 3 ? "stable" : drift <= 7 ? "dérive modérée" : "dérive marquée"})` : ""));
    if (drift > 7) warn.push("dérive cardiaque marquée");
    // over-under : pics (fin des overs) et redescente dans les unders
    const OU = res.reps.filter(x => x.ou);
    if (OU.length && OU.length === n) {
      const last = OU.map(x => x.ou.pk[x.ou.pk.length - 1]), clr = mean(OU.flatMap(x => x.ou.tr.map((t, k) => x.ou.pk[k] - t))),
        rise = OU.map(x => x.ou.pk[x.ou.pk.length - 1] - x.ou.pk[0]), lastRise = rise[rise.length - 1], top = Math.max(...OU.flatMap(x => x.ou.pk)),
        plateau = n < 2 || last[n - 1] <= Math.max(...last.slice(0, -1)) + 1;
      res.sum.ou = { last, clr, rise, top, plateau, pO: Math.round(mean(OU.map(x => x.ou.pO))), pU: Math.round(mean(OU.map(x => x.ou.pU))) };
      bits.push(`over-under ${res.sum.ou.pU}/${res.sum.ou.pO} W : pic en fin de bloc ${last.join(" → ")} bpm (max ${top})${plateau ? ", qui plafonne" : ", qui monte encore"} · la FC redescend de ${Math.round(clr)} bpm dans les unders${clr >= 4 ? " (lactate bien évacué)" : clr >= 2 ? "" : " : à peine"}`);
      if (clr < 2) warn.push("la FC ne redescend pas dans les unders (unders trop durs ou fatigue)");
      if (n >= 2 && last[n - 1] > Math.max(...last.slice(0, -1)) + 4 && lastRise >= 8) warn.push("les pics s'emballent au dernier bloc");
    }
    if (res.recs.length) {
      const tz = res.recs.map(x => x.tz).filter(x => x != null);
      // La vitesse de récup ne veut dire quelque chose qu'après des répétitions dures (FC ≥ 80 % de la réserve).
      // Après de la force, du sweet spot ou du tempo, avec une récup pédalée, une baisse de 10 à 15 bpm est normale.
      const hard = mean(res.reps.map(x => x.hr)) >= prof.fcrest + 0.8 * R;
      bits.push(`récup : FC −${Math.round(drop)} bpm en 1'` + (tz.length ? `, sous ${z1} bpm en ${fmtT(mean(tz))}` : `, jamais sous ${z1} bpm`) + (hard ? ` (${drop >= 30 ? "rapide" : drop >= 20 ? "correcte" : "lente"})` : ""));
      if (hard && drop < 20) warn.push("récupération cardiaque lente");
      res.sum.hard = hard;
    }
    const margin = !note.length && (pct > 103 || (drift < 2 && (!res.sum.hard || drop >= 30)));
    // exécution parfaite : toutes les répétitions, cible tenue à ±3 %, FC qui monte peu d'un bloc à l'autre, récup correcte
    const perfect = !note.length && n >= plan.n && pct >= 97 && pct <= 103 && drift <= 5 && (!res.recs.length || drop >= 18) && (!res.sum.ou || (res.sum.ou.plateau && res.sum.ou.clr >= 3));
    res.verdict = warn.length ? "warn" : (margin || perfect) ? "up" : "ok";
    const concl = warn.length ? `À surveiller : ${warn.join(", ")}.` : margin ? "Séance maîtrisée avec de la marge : la cible pourra monter si ça se confirme." : perfect ? "Séance exécutée parfaitement : cible tenue, FC sous contrôle." : "Séance maîtrisée.";
    if (note.length) bits.push(note.join(" · "));
    if (res.src === "laps" && reps.length) bits.push("blocs pris sur tes tours de montre");
    res.comment = bits.join(" · ") + (res.gpsJ ? ` · distance corrigée : ${res.gpsJ.n} saut${res.gpsJ.n > 1 ? "s" : ""} GPS, ${(res.gpsJ.raw/1000).toFixed(1).replace(".", ",")} → ${(res.gpsJ.fix/1000).toFixed(1).replace(".", ",")} km` : "") + ". " + concl + (res.gps ? " ⚠ " + res.gps.join(" ; ") + "." : "");
    return res;
  }

  // Natation : distance (corrigée par la description si besoin), allure /100 m et FC vs l'intensité prévue (au ressenti).
  // plan = {m, feel:"facile"|"modere"|"soutenu", ow:bool} ; act = {distance, moving_time, hr, description}
  function realSwimDistance(act) {
    const d = act.description || "";
    let m = /(\d[\d\s.,]*)\s*\*/.exec(d);
    if (m) { const v = parseFloat(m[1].replace(/\s/g, "").replace(",", ".")); if (v > 0) return v < 20 ? v * 1000 : v; }
    m = /(\d+(?:[.,]\d+)?)\s*km au compteur/i.exec(d);
    if (m) return parseFloat(m[1].replace(",", ".")) * 1000;
    return act.distance || 0;
  }
  function analyzeSwim(plan, act, prof) {
    const R = prof.fcmax - prof.fcrest, dist = realSwimDistance(act), corr = dist !== act.distance;
    const sec100 = act.moving_time / (dist / 100), p100 = Math.floor(sec100 / 60) + ":" + String(Math.round(sec100 % 60)).padStart(2, "0");
    const pctD = plan.m ? dist / plan.m * 100 : 100, hr = act.hr, res = (hr - prof.fcrest) / R;
    // repères natation (FC plus basse qu'à pied) : facile < 55 % de réserve, modéré 55–68 %, soutenu > 62 %
    const zone = !hr ? null : res < 0.55 ? "facile" : res < 0.68 ? "modéré" : "soutenu";
    const want = plan.feel || "modere", wantN = { facile: "facile", modere: "modéré", soutenu: "soutenu" }[want] || "modéré";
    const bits = [`${Math.round(dist).toLocaleString("fr-FR")} m${corr ? " (distance corrigée)" : ""} pour ${plan.m ? Number(plan.m).toLocaleString("fr-FR") + " m prévus" : "—"} · ${p100}/100 m` + (hr ? ` · FC ${Math.round(hr)} bpm (${zone})` : "")];
    const warn = [];
    if (pctD < 85) warn.push(`volume à ${Math.round(pctD)} % du prévu`);
    if (zone && want === "facile" && zone === "soutenu") warn.push("plus intense que prévu");
    if (zone && want === "soutenu" && zone === "facile") warn.push("plus facile que prévu");
    const verdict = warn.length ? "warn" : pctD > 110 ? "up" : "ok";
    const concl = warn.length ? `À surveiller : ${warn.join(", ")}.` : `Conforme à la séance ${wantN}e prévue.`.replace("modérée", "modérée").replace("facilee", "facile");
    return { verdict, comment: bits.join("") + ". " + concl, sum: { dist, sec100, pctD, zone } };
  }
  // "3×18'" + "5'" → {n, repSec, recSec}
  function parseSets(sets, rec) {
    const m = /^(\d+)×(\d+)'(\d+)?/.exec(sets || ""); const r = /(\d+)'(\d+)?/.exec(rec || "");
    return m ? { n: +m[1], repSec: +m[2] * 60 + (+m[3] || 0), recSec: r ? +r[1] * 60 + (+r[2] || 0) : 0 } : (/^(\d+)'$/.test(sets || "") ? { n: 1, repSec: parseInt(sets) * 60, recSec: 0 } : null);
  }

  // Allure équivalente à une FC donnée (140 bpm), calculée sur les portions VRAIMENT stables d'une séance de course :
  // tranches de 30 s après 5 min, vitesse stable depuis 90 s ET FC stable (pas en train de monter : sinon, en fractionné,
  // la FC en retard sur l'allure fausse tout). Puis droite FC = α + β × vitesse (la vitesse est ce que tu contrôles),
  // lue à 140 bpm. Garde-fous : pente physiologique, sinon on part du groupe de tranches le plus proche de 140 bpm
  // avec ta pente personnelle. vv = version du calcul.
  function speedAtHR(st, target, prof) {
    target = target || 140;
    const r = resample(st), hr = cleanHR(r.hr), v = r.val, B = 30, bins = [];
    for (let s = 300; s + B <= v.length; s += B) {
      const vv = v.slice(s, s + B), hh = hr.slice(s, s + B).filter(x => x > 30);
      bins.push(hh.length < B * .6 ? null : { v: mean(vv), h: mean(hh) });
    }
    const pts = [];
    for (let i = 3; i < bins.length; i++) {
      const b = bins[i], p = [bins[i - 1], bins[i - 2], bins[i - 3]];
      if (!b || p.some(x => !x) || b.v < 1.8 || b.h < 105 || b.h > 190) continue;
      if (p.every(x => Math.abs(x.v / b.v - 1) <= .06) && Math.abs(b.h - p[0].h) <= 2 && Math.abs(b.h - p[1].h) <= 4) pts.push(b);
    }
    const sl = (prof && prof.slope) || .025;                      // m/s par bpm
    const out = (val, slope, how) => ({ v: val, slope, n: pts.length, how, vv: 2 });
    if (pts.length < 6) return { v: null, n: pts.length, vv: 2 };
    const mh = mean(pts.map(x => x.h)), mv = mean(pts.map(x => x.v));
    let sxy = 0, sxx = 0; pts.forEach(x => { sxy += (x.v - mv) * (x.h - mh); sxx += (x.v - mv) ** 2; });
    const vs = Math.max(...pts.map(x => x.v)) - Math.min(...pts.map(x => x.v)), beta = sxx > 0 ? sxy / sxx : 0;
    const lo = Math.min(...pts.map(x => x.h)), hi = Math.max(...pts.map(x => x.h));
    // 1. vraie droite si assez d'écart de vitesse, pente plausible (15 à 35 mm/s par bpm) et 140 bpm couvert à ±10 bpm
    if (vs >= .4 && beta >= 1 / .035 && beta <= 1 / .015 && target >= lo - 10 && target <= hi + 10)
      return out(mv + (target - mh) / beta, 1 / beta, "droite");
    // 2. sinon : tranches à ±12 bpm de 140, ou à défaut le groupe le plus proche, ramené à 140 avec ta pente
    let near = pts.filter(x => Math.abs(x.h - target) <= 12);
    if (near.length < 4) { const ref = Math.abs(lo - target) < Math.abs(hi - target) ? lo : hi; near = pts.filter(x => Math.abs(x.h - ref) <= 6); }
    return out(mean(near.map(x => x.v)) + sl * (target - mean(near.map(x => x.h))), null, "proche");
  }
  const api = { speedAtHR, analyze, analyzeSwim, realSwimDistance, parseSets, cleanHR, pace };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.IronAnalyze = api;
})(typeof self !== "undefined" ? self : this);
