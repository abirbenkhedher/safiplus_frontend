import { useCallback, useState } from 'react';
import { FaMoneyBillWave, FaPlusCircle } from 'react-icons/fa';
import { useAuth } from '../../context/AuthContext';

// Champ montant : affiche vide au lieu de "0" et garde le texte saisi tel quel
// (permet d'effacer le champ ou de taper "0.5" sans que le 0 revienne).
const MontantInput = ({ value, onValueChange, ...props }) => {
  const toText = (v) => (Number(v) ? String(v) : '');
  const [text, setText] = useState(() => toText(value));

  // Resynchronise si la valeur change de l'extérieur (ouverture d'une réparation, reset…)
  if ((parseFloat(text) || 0) !== (Number(value) || 0)) setText(toText(value));

  return (
    <input
      type="number"
      inputMode="decimal"
      value={text}
      onChange={(e) => { setText(e.target.value); onValueChange(e.target.value); }}
      onFocus={(e) => e.target.select()}
      {...props}
    />
  );
};

// Mode du versement d'acompte (une modification de l'acompte = un nouveau versement)
const MODES_ACOMPTE = [
  ['ESPECES', 'Espèces'], ['CARTE', 'Carte / TPE'], ['CHEQUE', 'Chèque'], ['VIREMENT', 'Virement'], ['AUTRE', 'Autre'],
];

// ============================================================
// ✅ Calcul auto du type de paiement (basé sur PRIX TOTAL)
// ============================================================
const computePaymentType = (prixTotal, acompte) => {
  const p = Number(prixTotal) || 0;
  const a = Number(acompte) || 0;

  if (a <= 0) return 'unpaid';
  if (p > 0 && a >= p) return 'paid';
  return 'partial';
};

const PaymentSection = ({ formData, onChange, edition = false }) => {
  const { hasModule } = useAuth();
  const prixADefinir = formData.prixADefinir === true;
  // ✅ Imprévus acceptés (prix supplémentaires)
  const imprevusAcceptes = (formData.diagnosticImprevus?.imprevus || [])
    .filter((i) => i.accepte === true)
    .reduce((sum, i) => sum + (Number(i.prixSupplementaire) || 0), 0);

  const prixBase = Number(formData.prix) || 0;
  const prixTotal = prixBase + imprevusAcceptes; // ✅ PRIX TOTAL
  const acompte = Number(formData.acompte) || 0;
  const reste = Math.max(0, prixTotal - acompte);
  // ✅ Trop-perçu (prix fixé sous l'acompte) : à rendre ou à garder en avoir
  const tropPercu = !prixADefinir && Math.round(acompte * 1000) > Math.round(prixTotal * 1000)
    ? Math.round((acompte - prixTotal) * 1000) / 1000 : 0;
  const avoirPossible = typeof hasModule === 'function' ? hasModule('commercial') : true;
  const setChamp = (k, v) => onChange((prev) => ({ ...prev, [k]: v }));

  // ------------------------------------------------------------
  // ✅ Changement de PRIX
  // ------------------------------------------------------------
  const handlePrixChange = useCallback(
    (value) => {
      const newPrix = parseFloat(value) || 0;
      const newPrixTotal = newPrix + imprevusAcceptes;

      onChange((prev) => {
        const currentAcompte = Number(prev.acompte) || 0;
        return {
          ...prev,
          prix: newPrix,
          paymentType: computePaymentType(newPrixTotal, currentAcompte),
        };
      });
    },
    [onChange, imprevusAcceptes]
  );

  // ------------------------------------------------------------
  // ✅ Changement d'ACOMPTE — basé sur PRIX TOTAL (imprévus inclus)
  // ------------------------------------------------------------
  const handleAcompteChange = useCallback(
    (value) => {
      const rawValue = parseFloat(value) || 0;
      // ✅ On ne limite PAS à prixBase : on accepte jusqu'à prixTotal
      const newAcompte = Math.max(0, rawValue);

      onChange((prev) => {
        const currentPrixTotal =
          (Number(prev.prix) || 0) + imprevusAcceptes;
        return {
          ...prev,
          acompte: newAcompte,
          // ✅ Type calculé sur PRIX TOTAL
          paymentType: computePaymentType(currentPrixTotal, newAcompte),
        };
      });
    },
    [onChange, imprevusAcceptes]
  );

  // ✅ Compact : prix, acompte et reste sur une ligne (ordinateur), prix + acompte côte à côte (téléphone)
  return (
    <div className="row g-2">
      {/* ✅ PRIX INCONNU À LA RÉCEPTION */}
      <div className="col-12">
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '13px', fontWeight: 600, cursor: 'pointer', margin: 0 }}>
          <input
            type="checkbox"
            checked={prixADefinir}
            onChange={(e) => onChange((prev) => ({
              ...prev,
              prixADefinir: e.target.checked,
              ...(e.target.checked ? { prix: 0, traitementTropPercu: '' } : {}),
            }))}
          />
          Prix à définir (après diagnostic)
        </label>
        {prixADefinir && (
          <div style={{ fontSize: '11.5px', color: 'var(--gray-500)', marginTop: 4 }}>
            L'acompte est accepté sans prix. La sortie sera possible une fois le prix saisi.
          </div>
        )}
      </div>

      {/* PRIX DE BASE */}
      <div className={prixADefinir ? "col-6" : "col-6 col-sm-4"}>
        <label className="form-label-modern">
          <FaMoneyBillWave size={10} style={{ marginRight: 4, color: 'var(--gray-400)' }} />
          {prixADefinir ? 'Estimation (facultatif, DT)' : 'Prix de base (DT)'}
        </label>
        {prixADefinir ? (
          <MontantInput
            value={formData.prixEstime}
            onValueChange={(v) => setChamp('prixEstime', parseFloat(v) || '')}
            min="0"
            step="0.01"
            placeholder="ex. 80 — imprimé « environ » sur le ticket"
            className="form-control-modern"
            style={{ width: '100%', fontSize: '15px', fontWeight: '600' }}
          />
        ) : (
          <MontantInput
            value={formData.prix}
            onValueChange={handlePrixChange}
            min="0"
            step="0.01"
            placeholder="0.00"
            className="form-control-modern"
            style={{ width: '100%', fontSize: '15px', fontWeight: '600' }}
          />
        )}
      </div>

      {/* ACOMPTE — max = PRIX TOTAL (imprévus inclus) */}
      <div className={prixADefinir ? "col-6" : "col-6 col-sm-4"}>
        <label className="form-label-modern">
          Acompte versé (DT)
          {imprevusAcceptes > 0 && (
            <span style={{
              marginLeft: 6,
              fontSize: '10px',
              color: 'var(--info)',
              fontWeight: 600,
            }}>
              (max : {prixTotal.toFixed(2)})
            </span>
          )}
        </label>
        <MontantInput
          value={formData.acompte}
          onValueChange={handleAcompteChange}
          min="0"
          // ✅ MAX = PRIX TOTAL (inclut les imprévus acceptés)
          max={!prixADefinir && !edition && prixTotal > 0 ? prixTotal : undefined}
          step="0.01"
          placeholder="0.00"
          className="form-control-modern"
          style={{
            width: '100%',
            fontSize: '15px',
            fontWeight: '600',
            borderColor:
              acompte > 0
                ? prixTotal > 0 && acompte >= prixTotal
                  ? 'var(--success)'
                  : 'var(--warning)'
                : undefined,
            transition: 'border-color 150ms ease',
          }}
        />
        {/* ✅ Message d'aide si l'acompte dépasse le prix total */}
        {!edition && tropPercu > 0 && (
          <div style={{
            fontSize: '10.5px',
            color: 'var(--warning)',
            marginTop: '4px',
            fontWeight: 600,
          }}>
            ⚠️ L'acompte dépasse le prix total ({prixTotal.toFixed(2)} DT)
          </div>
        )}
        {/* ✅ Mode de paiement du versement : seules les espèces entrent dans la caisse */}
        {acompte > 0 && (
          <div className="d-flex align-items-center gap-2 mt-2">
            <label htmlFor="mode-acompte" style={{ fontSize: '11.5px', color: 'var(--gray-500)', whiteSpace: 'nowrap' }}>Payé par</label>
            <select
              id="mode-acompte"
              className="form-control-modern"
              style={{ padding: '4px 8px', fontSize: '12.5px' }}
              value={formData.modePaiementAcompte || 'ESPECES'}
              onChange={(e) => onChange((prev) => ({ ...prev, modePaiementAcompte: e.target.value }))}
            >
              {MODES_ACOMPTE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* RESTE À PAYER */}
      {prixADefinir ? (
        <div className="col-12">
          <div style={{
            padding: '12px 16px', borderRadius: '10px', background: 'var(--warning-light)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          }}>
            <span style={{ fontSize: '12px', fontWeight: '700', color: 'var(--warning)', textTransform: 'uppercase', letterSpacing: '0.3px' }}>
              Prix à définir
            </span>
            <span style={{ fontSize: '14px', fontWeight: '700', color: 'var(--gray-700)' }}>
              Acompte versé : {acompte.toFixed(2)} DT
            </span>
          </div>
        </div>
      ) : (
      <div className="col-12 col-sm-4">
        <label className="form-label-modern d-none d-sm-block" aria-hidden="true">&nbsp;</label>
        <div style={{
          padding: '8px 12px', borderRadius: '10px', minHeight: '42px',
          background: reste > 0 ? 'var(--danger-light)' : 'var(--success-light)',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap',
        }}>
          <span style={{
            fontSize: '12px', fontWeight: '700',
            color: reste > 0 ? 'var(--danger)' : 'var(--success)',
            textTransform: 'uppercase', letterSpacing: '0.3px',
          }}>
            {reste === 0 && acompte > 0 ? '✅ Entièrement payé' : 'Reste à payer'}
          </span>
          <span style={{
            fontSize: '17px', fontWeight: '800',
            color: reste > 0 ? 'var(--danger)' : 'var(--success)',
          }}>
            {reste.toFixed(2)} DT
          </span>
        </div>
      </div>
      )}

      {/* DÉTAIL DU PRIX (imprévus) */}
      {imprevusAcceptes > 0 && (
        <div className="col-12">
          <div style={{
            padding: '12px 16px', borderRadius: '10px',
            background: 'var(--info-light)', border: '1px solid var(--info)30',
            display: 'flex', flexDirection: 'column', gap: '6px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
              <span style={{ color: 'var(--gray-600)' }}>Prix de base</span>
              <strong style={{ color: 'var(--gray-800)' }}>{prixBase.toFixed(2)} DT</strong>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12.5px' }}>
              <span style={{ color: 'var(--success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <FaPlusCircle size={10} />
                Imprévus acceptés
              </span>
              <strong style={{ color: 'var(--success)' }}>+ {imprevusAcceptes.toFixed(2)} DT</strong>
            </div>
            <div style={{
              display: 'flex', justifyContent: 'space-between', fontSize: '13px',
              paddingTop: '6px', borderTop: '1px dashed var(--info)60',
            }}>
              <span style={{ fontWeight: '700', color: 'var(--info)' }}>Prix total</span>
              <strong style={{ fontSize: '15px', fontWeight: '800', color: 'var(--info)' }}>
                {prixTotal.toFixed(2)} DT
              </strong>
            </div>
          </div>
        </div>
      )}

      {/* ✅ TROP-PERÇU : rembourser ou garder en avoir (obligatoire) */}
      {edition && tropPercu > 0 && (
        <div className="col-12">
          <div style={{ padding: '12px 16px', borderRadius: '10px', background: 'var(--warning-light)', border: '1px solid var(--warning)' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--warning)', marginBottom: 8 }}>
              À rendre au client : {tropPercu.toFixed(3)} DT
              <span style={{ fontWeight: 500, color: 'var(--gray-600)' }}> (l'acompte dépasse le prix)</span>
            </div>
            <div className="d-flex flex-wrap align-items-center gap-3" style={{ fontSize: '13px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0, cursor: 'pointer' }}>
                <input type="radio" name="trop-percu" checked={formData.traitementTropPercu === 'rembourser'}
                  onChange={() => setChamp('traitementTropPercu', 'rembourser')} />
                Rembourser
              </label>
              {formData.traitementTropPercu === 'rembourser' && (
                <select
                  aria-label="Mode du remboursement"
                  className="form-control-modern"
                  style={{ padding: '4px 8px', fontSize: '12.5px', width: 'auto' }}
                  value={formData.modeRemboursement || 'ESPECES'}
                  onChange={(e) => setChamp('modeRemboursement', e.target.value)}
                >
                  {MODES_ACOMPTE.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              )}
              {avoirPossible && (
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, margin: 0, cursor: 'pointer' }}>
                  <input type="radio" name="trop-percu" checked={formData.traitementTropPercu === 'avoir'}
                    onChange={() => setChamp('traitementTropPercu', 'avoir')} />
                  Garder en avoir client
                </label>
              )}
            </div>
            <div style={{ fontSize: '11px', color: 'var(--gray-500)', marginTop: 6 }}>
              Rembourser = sortie de caisse. Avoir = crédit du client, utilisable sur une prochaine facture.
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default PaymentSection;