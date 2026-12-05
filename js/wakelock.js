// Garde l'écran allumé pendant le mode cuisine (iOS 16.4+). Échoue en silence sinon.

let verrou = null;
let voulu = false;

async function demander() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
      verrou = await navigator.wakeLock.request('screen');
      verrou.addEventListener('release', () => { verrou = null; });
    }
  } catch { /* non supporté ou refusé : tant pis */ }
}

// Le verrou saute quand l'app passe en arrière-plan : on le reprend au retour.
document.addEventListener('visibilitychange', () => {
  if (voulu && !verrou && document.visibilityState === 'visible') demander();
});

export function garderEcranAllume() { voulu = true; demander(); }

export function libererEcran() {
  voulu = false;
  verrou?.release().catch(() => {});
  verrou = null;
}
