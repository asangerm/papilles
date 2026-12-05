// Garde l'écran allumé pendant le mode cuisine (iOS 16.4+). Échoue en silence sinon.

let verrou = null;
let voulu = false;
let surChangement = () => {};

async function demander() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible') {
      verrou = await navigator.wakeLock.request('screen');
      surChangement(true);
      verrou.addEventListener('release', () => { verrou = null; surChangement(false); });
    }
  } catch { /* non supporté ou refusé : tant pis */ }
}

// Le verrou saute quand l'app passe en arrière-plan : on le reprend au retour.
document.addEventListener('visibilitychange', () => {
  if (voulu && !verrou && document.visibilityState === 'visible') demander();
});

/** `rappel(actif)` est appelé quand l'écran est (ou n'est plus) maintenu allumé. */
export function garderEcranAllume(rappel = () => {}) {
  voulu = true;
  surChangement = rappel;
  demander();
}

export function libererEcran() {
  voulu = false;
  surChangement = () => {};
  verrou?.release().catch(() => {});
  verrou = null;
}
