// Minuteur du mode cuisine : repère les durées dans les étapes et sonne à la fin.

/** Durée (en secondes) mentionnée dans une étape, ou null. « 8 à 10 minutes » → 10 min, « 2 min 30 » → 150 s, « 1 h 30 » → 90 min. */
export function dureeDans(texte) {
  const h = texte.match(/(\d+)\s*h\s*(\d+)?(?![a-zé])/i) || texte.match(/(\d+)\s*heures?/i);
  if (h) return (Number(h[1]) * 60 + Number(h[2] || 0)) * 60;
  const m = texte.match(/(\d+)(?:\s*à\s*(\d+))?\s*(?:minutes?|min)\b(?:\s*(\d+))?/i);
  if (m) return Number(m[2] || m[1]) * 60 + Number(m[3] || 0);
  return null;
}

export function fmtDuree(s) {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = String(s % 60).padStart(2, '0');
  return h ? `${h} h ${String(m).padStart(2, '0')}` : `${m}:${sec}`;
}

export function libelleDuree(s) {
  if (s >= 3600) return `${Math.floor(s / 3600)} h${s % 3600 ? ` ${Math.round((s % 3600) / 60)}` : ''}`;
  const m = Math.floor(s / 60);
  return s % 60 ? `${m} min ${s % 60}` : `${m} min`;
}

let audio = null;

/** À appeler depuis un geste (clic) : iOS n'autorise le son qu'après une action de l'utilisateur. */
export function preparerSon() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch { audio = null; }
}

export function sonner() {
  navigator.vibrate?.([300, 150, 300, 150, 300]);
  if (!audio) return;
  const t0 = audio.currentTime;
  for (let i = 0; i < 6; i++) {
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = 'sine';
    o.frequency.value = i % 2 ? 660 : 880;
    g.gain.setValueAtTime(0.0001, t0 + i * 0.35);
    g.gain.exponentialRampToValueAtTime(0.4, t0 + i * 0.35 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.35 + 0.3);
    o.connect(g).connect(audio.destination);
    o.start(t0 + i * 0.35);
    o.stop(t0 + i * 0.35 + 0.32);
  }
}

/** Un compte à rebours basé sur l'heure de fin (il reste juste même si l'app ralentit). */
export function creerMinuteur({ surTic, surFin }) {
  let fin = null;
  let restantPause = null;
  let intervalle = null;
  let total = 0;

  const tic = () => {
    const restant = (fin - Date.now()) / 1000;
    if (restant <= 0) {
      arreter();
      surFin();
      return;
    }
    surTic(restant, total);
  };

  function demarrer(secondes) {
    arreter();
    total = secondes;
    fin = Date.now() + secondes * 1000;
    intervalle = setInterval(tic, 250);
    tic();
  }
  function pause() {
    if (!fin) return;
    restantPause = (fin - Date.now()) / 1000;
    clearInterval(intervalle);
    fin = null;
  }
  function reprendre() {
    if (restantPause == null) return;
    fin = Date.now() + restantPause * 1000;
    restantPause = null;
    intervalle = setInterval(tic, 250);
    tic();
  }
  function arreter() {
    clearInterval(intervalle);
    fin = null;
    restantPause = null;
  }
  return {
    demarrer, pause, reprendre, arreter,
    get actif() { return fin != null || restantPause != null; },
    get enPause() { return restantPause != null; },
    get restant() { return restantPause ?? (fin ? (fin - Date.now()) / 1000 : 0); },
  };
}
