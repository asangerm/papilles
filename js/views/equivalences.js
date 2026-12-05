import { ORDRE_REPAS, nomRepas, emojiRepas, progActif, basculerIdees, donnees, repereDe } from '../data.js';
import { fmtQuantite } from '../programme.js';
import { h, rendre, definirTitre } from '../ui.js';
import { interrupteurIdees, badgeIdee } from './composants.js';

let repas = 'dejeuner';

export function afficher(el) {
  definirTitre('Équivalences');

  function dessiner() {
    const prog = progActif();
    rendre(el, h`
      <p class="intro">Tout ce que tu peux échanger, repas par repas. Dans une même catégorie, chaque ligne vaut <strong>une portion</strong>.</p>
      <p class="petit">≈ : ${donnees.aideReperes}</p>
      <div class="puces" role="group" aria-label="Repas">
        ${ORDRE_REPAS.map((r) => h`<button type="button" class="puce" data-repas="${r}" aria-pressed="${String(r === repas)}">${emojiRepas(r)} ${nomRepas(r)}</button>`)}
      </div>
      <div class="puces">${interrupteurIdees()}</div>
      ${prog === donnees.progEtendu ? h`<p class="petit">🆕 Les idées en plus ne sont pas dans ton programme : leurs portions sont calculées avec la table Ciqual de l'ANSES. ${donnees.idees.methode}</p>` : ''}
      ${prog.repas[repas].categories.map((cat) => {
        const [premiere] = cat.options;
        const alPremier = prog.aliments[premiere.aliment];
        const ligne = (o) => ({
          aliment: o.aliment,
          g: Array.isArray(o.quantite) ? o.quantite[0] : (o.quantite ?? o.defaut ?? null),
          gMax: Array.isArray(o.quantite) ? o.quantite[1] : null,
          pieces: o.pieces ?? null, piece: o.piece ?? null,
        });
        const combien = cat.nombre === 1 ? '1 au choix'
          : cat.nombre ? `${cat.nombre} au choix` : 'à volonté';
        return h`
          <section class="carte">
            <h3 style="margin-top:0">${cat.emoji} ${cat.label} <span class="badge">${combien}${cat.obligatoire ? '' : ' · facultatif'}</span></h3>
            ${cat.options.length > 1 ? h`<p class="petit">À la place de ${fmtQuantite(ligne(premiere))} de ${alPremier.nom}, tu peux prendre :</p>` : ''}
            ${cat.poids === 'cuit' ? h`<p class="petit">⚖️ Poids <strong>cuits</strong>.</p>` : ''}
            <table class="equiv"><tbody>
              ${cat.options.map((o) => h`
                <tr>
                  <td>${prog.aliments[o.aliment].emoji} ${prog.aliments[o.aliment].nom}
                    ${o.note ? h`<br><span class="petit">${o.note}</span>` : ''}
                    ${o.frequence ? h`<br><span class="frequence">⚠️ ${o.frequence}</span>` : ''}
                    ${o.a_confirmer ? h`<br><span class="petit">❓ ${o.a_confirmer}</span>` : ''}
                    ${o.idee ? h`<br>${badgeIdee()}` : ''}
                    ${prog.aliments[o.aliment].note ? h`<br><span class="petit">${prog.aliments[o.aliment].note}</span>` : ''}</td>
                  <td>${o.min ? `${o.min} g min.` : fmtQuantite(ligne(o)) || '—'}${repereDe(ligne(o)) ? h`<span class="repere">${repereDe(ligne(o))}</span>` : ''}</td>
                </tr>`)}
            </tbody></table>
          </section>`;
      })}
      ${prog.repas[repas].rappels?.length ? h`<div class="rappels">${prog.repas[repas].rappels.map((t) => h`<p>${t}</p>`)}</div>` : ''}
    `);
    el.querySelector('#interrupteur-idees').addEventListener('click', () => { basculerIdees(); dessiner(); });
    el.querySelectorAll('[data-repas]').forEach((b) => b.addEventListener('click', () => {
      repas = b.dataset.repas;
      dessiner();
    }));
  }
  dessiner();
}
