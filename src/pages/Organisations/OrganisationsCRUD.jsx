import { useState, useEffect } from 'react';
import { Modal } from 'react-bootstrap';
import {
  FaPlus, FaBuilding, FaToggleOn, FaToggleOff, FaStore, FaSignInAlt,
  FaCheck, FaTimes, FaPhoneAlt, FaWhatsapp, FaHourglassHalf, FaCopy,
} from 'react-icons/fa';
import DataTable from '../../components/common/DataTable';
import {
  getOrganisations,
  createOrganisation,
  updateOrganisation,
  toggleOrganisationStatus,
  validerOrganisation,
  refuserOrganisation,
} from '../../api/organisations';
import { createBoutique } from '../../api/boutiques';
import { useAuth } from '../../context/AuthContext';

// ============================================================
// ✅ MULTI-TENANT : BACKOFFICE du SUPER_ADMIN
// - créer les sociétés (+ 1re boutique + compte admin)
// - ajouter des boutiques à une société
// - entrer dans n'importe quelle boutique (clic sur la boutique)
// ============================================================
const EMPTY = {
  nom: '', telephone: '', email: '', adresse: '', maxBoutiques: 0, maxUtilisateurs: 0,
  modules: { atelier: true, commercial: true, achats: true, copiesInternes: false }, // ✅ formule : modules souscrits (copies internes : option de Ventes)
  // ✅ Option SMS (abonnement) : inactive par défaut ; offert / payant = repère interne
  smsActif: false, smsFacturation: 'payant', smsQuotaMensuel: 0,
  smsPasserelle: 'telephone', // nouvelles sociétés : téléphone de la boutique (appli Safiteck SMS)
  abonnement: { offre: 'atelier_commerce', dateFin: '', note: '' },
  boutique: { nom: '', code: '' },
  owner: { username: '', password: '', firstName: '', lastName: '', email: '', phone: '' },
};

// ✅ Abonnement : offres et affichage de l'état
const OFFRES = [['essai', 'Essai'], ['atelier', 'Atelier'], ['atelier_commerce', 'Atelier + Commerce'], ['commerce', 'Boutique (sans atelier)'], ['sur_mesure', 'Sur mesure']];
// ✅ Modules de chaque offre (modifiables ensuite, offre « sur mesure »)
const MODULES_OFFRE = {
  essai: { atelier: true, commercial: true, achats: true },
  atelier: { atelier: true, commercial: false, achats: true },
  atelier_commerce: { atelier: true, commercial: true, achats: true },
  commerce: { atelier: false, commercial: true, achats: true },
};
const MODULES = [
  ['atelier', 'Atelier', 'réparations, pannes, statuts, rémunérations, suivi client'],
  ['commercial', 'Ventes', 'comptoir, devis & factures, règlements, caisse'],
  ['achats', 'Achats', "fournisseurs, commandes, factures d'achat"],
];
const isoLocal = (d) => {
  if (!d) return '';
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
/** Prolonge à partir de la date de fin (ou d'aujourd'hui si elle est passée / vide). */
const prolonger = (dateFin, mois) => {
  const auj = new Date(); auj.setHours(0, 0, 0, 0);
  const base = dateFin && new Date(dateFin) > auj ? new Date(dateFin) : auj;
  base.setMonth(base.getMonth() + mois);
  return isoLocal(base);
};
const ETATS = {
  illimite: ['badge-modern-gray', 'Sans échéance'],
  actif: ['badge-modern-success', 'Actif'],
  bientot: ['badge-modern-warning', 'Fin proche'],
  grace: ['badge-modern-danger', 'Expiré (grâce)'],
  suspendu: ['badge-modern-danger', 'Lecture seule'],
};
const AbonnementBadge = ({ e }) => {
  if (!e) return '—';
  const [cls, lib] = ETATS[e.statut] || ETATS.illimite;
  return (
    <div style={{ lineHeight: 1.3 }}>
      <span className={`badge-modern ${cls}`}>{lib}</span>
      <div style={{ fontSize: '11.5px', color: 'var(--gray-500)', marginTop: 2 }}>
        {e.offreLibelle}{e.dateFin ? ` · fin ${new Date(e.dateFin).toLocaleDateString('fr-FR')}` : ''}
      </div>
    </div>
  );
};

const Message = ({ type, children }) => (
  <div
    style={{
      padding: '12px 16px',
      background: type === 'error' ? 'var(--danger-light)' : 'var(--success-light)',
      color: type === 'error' ? 'var(--danger)' : 'var(--success)',
      borderRadius: '10px',
      marginBottom: '20px',
      fontSize: '13px',
      fontWeight: '500',
    }}
  >
    {type === 'error' ? '⚠️' : '✅'} {children}
  </div>
);

const Input = ({ label, value, onChange, ...props }) => (
  <div className="mb-3">
    <label className="form-label" style={{ fontSize: '13px', fontWeight: 600 }}>{label}</label>
    <input
      className="form-control-modern"
      style={{ width: '100%' }}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      {...props}
    />
  </div>
);

const SectionTitle = ({ children }) => (
  <div style={{ fontSize: '12px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--gray-500)', margin: '8px 0 12px' }}>
    {children}
  </div>
);

/** Numéro tunisien → lien wa.me (8 chiffres = +216). */
const whatsappDe = (tel) => {
  const c = String(tel || '').replace(/\D/g, '');
  if (!c) return null;
  return `https://wa.me/${c.length === 8 ? `216${c}` : c.replace(/^00/, '')}`;
};
const depuis = (d) => {
  const min = Math.max(0, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  if (min < 60) return `il y a ${min} min`;
  if (min < 48 * 60) return `il y a ${Math.round(min / 60)} h`;
  return `il y a ${Math.round(min / 1440)} jours`;
};

// ✅ Inscription en ligne à valider : coordonnées pour appeler le prospect + Valider / Refuser
const CarteDemande = ({ org, enCours, onValider, onRefuser }) => {
  const owner = (org.owners || [])[0];
  const tel = owner?.phone || org.telephone;
  const wa = whatsappDe(tel);
  return (
    <div className="demande-carte">
      <div className="demande-entete">
        <strong>{org.nom}</strong>
        <span className="demande-quand"><FaHourglassHalf size={10} /> {depuis(org.inscription?.date || org.createdAt)}</span>
      </div>
      <div className="demande-infos">
        {owner && <div>{owner.firstName} {owner.lastName} · identifiant <code>{owner.username}</code></div>}
        <div>{[org.adresse, org.email].filter(Boolean).join(' · ')}</div>
      </div>
      <div className="demande-actions">
        {tel && <a className="btn-modern btn-modern-outline" href={`tel:${tel}`}><FaPhoneAlt size={11} /> {tel}</a>}
        {wa && <a className="btn-modern btn-modern-outline" href={wa} target="_blank" rel="noreferrer" title="WhatsApp"><FaWhatsapp color="#25d366" /></a>}
        <div className="demande-decision">
          <button type="button" className="btn-modern btn-modern-outline demande-refuser" disabled={enCours} onClick={onRefuser}>
            <FaTimes size={11} /> Refuser
          </button>
          <button type="button" className="btn-modern btn-modern-primary demande-valider" disabled={enCours} onClick={onValider}>
            {enCours ? <span className="spinner-border spinner-border-sm" role="status" /> : <FaCheck size={11} />} Valider
          </button>
        </div>
      </div>
    </div>
  );
};

const OrganisationsCRUD = () => {
  const { activeBoutique, changeBoutique } = useAuth();
  const [orgs, setOrgs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // Ajout de boutique à une organisation existante
  const [boutiqueFor, setBoutiqueFor] = useState(null);
  const [boutiqueForm, setBoutiqueForm] = useState({ nom: '', code: '', adresse: '', telephone: '' });

  // Retour au backoffice : on sort de la boutique dans laquelle on était entré
  useEffect(() => {
    if (activeBoutique) changeBoutique('');
  }, [activeBoutique]); // eslint-disable-line react-hooks/exhaustive-deps

  const loadData = () =>
    getOrganisations()
      .then((res) => setOrgs(res.data || []))
      .catch((err) => setError(err.response?.data?.message || 'Erreur lors du chargement'))
      .finally(() => setLoading(false));

  useEffect(() => {
    loadData();
  }, []);

  const flash = (msg) => {
    setSuccess(msg);
    setError('');
    setTimeout(() => setSuccess(''), 3500);
  };

  const set = (path, value) => {
    const [a, b] = path.split('.');
    setForm((f) => (b ? { ...f, [a]: { ...f[a], [b]: value } } : { ...f, [a]: value }));
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY);
    setFormError('');
    setShowModal(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      ...EMPTY,
      nom: row.nom || '',
      telephone: row.telephone || '',
      email: row.email || '',
      adresse: row.adresse || '',
      maxBoutiques: row.maxBoutiques || 0,
      maxUtilisateurs: row.maxUtilisateurs || 0,
      modules: { atelier: row.modules?.atelier !== false, commercial: row.modules?.commercial !== false, achats: row.modules?.achats !== false, copiesInternes: row.modules?.copiesInternes === true },
      smsActif: row.sms?.actif === true,
      smsFacturation: row.sms?.facturation || 'payant',
      smsQuotaMensuel: row.sms?.quotaMensuel || 0,
      smsPasserelle: row.sms?.passerelle === 'textbee' ? 'textbee' : 'telephone',
      abonnement: {
        offre: row.abonnement?.offre || 'atelier_commerce',
        dateFin: isoLocal(row.abonnement?.dateFin),
        note: row.abonnement?.note || '',
      },
    });
    setFormError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      setSaving(true);
      const base = {
        nom: form.nom,
        telephone: form.telephone,
        email: form.email,
        adresse: form.adresse,
        maxBoutiques: Number(form.maxBoutiques) || 0,
        maxUtilisateurs: Number(form.maxUtilisateurs) || 0,
        modules: { ...form.modules },
        smsActif: !!form.smsActif,
        smsFacturation: form.smsFacturation,
        smsQuotaMensuel: Math.max(0, Math.floor(Number(form.smsQuotaMensuel) || 0)),
        smsPasserelle: form.smsPasserelle,
        abonnement: {
          offre: form.abonnement.offre,
          dateFin: form.abonnement.dateFin || null,
          note: form.abonnement.note,
        },
      };
      if (editing) {
        await updateOrganisation(editing._id, base);
        flash('Société modifiée');
      } else {
        await createOrganisation({ ...base, boutique: form.boutique, owner: form.owner });
        flash(`Société créée. Son admin peut se connecter avec "${form.owner.username}".`);
      }
      setShowModal(false);
      loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || "Erreur lors de l'enregistrement");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (row) => {
    try {
      const res = await toggleOrganisationStatus(row._id);
      flash(res.message);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur');
    }
  };

  // ✅ Inscriptions en ligne : validation / refus
  const [enCours, setEnCours] = useState(null);
  const [refusPour, setRefusPour] = useState(null);
  // ✅ Compte activé : message à envoyer au client (WhatsApp / copier), même si le SMS est parti
  const [activation, setActivation] = useState(null);
  const [motif, setMotif] = useState('');
  const demandes = orgs.filter((o) => o.validation?.statut === 'en_attente');
  const apresDecision = () => {
    loadData();
    window.dispatchEvent(new Event('demandes-maj')); // badge du menu
  };

  const handleValider = async (row) => {
    if (!window.confirm(`Valider « ${row.nom} » ?\n\nLe kit de démarrage est installé, l'essai gratuit de 14 jours commence aujourd'hui et un message d'activation est préparé pour le client (SMS + WhatsApp).`)) return;
    setEnCours(row._id);
    try {
      const res = await validerOrganisation(row._id);
      if (res.data?.smsEnvoye) flash(res.message);
      else { setSuccess(''); setError(res.message); }
      setActivation({ nom: row.nom, smsEnvoye: !!res.data?.smsEnvoye, ...(res.data?.messageClient || {}) });
      apresDecision();
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la validation');
    } finally {
      setEnCours(null);
    }
  };

  const handleRefuser = async (e) => {
    e.preventDefault();
    const row = refusPour;
    setEnCours(row._id);
    try {
      const res = await refuserOrganisation(row._id, motif);
      flash(res.message);
      setRefusPour(null);
      apresDecision();
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors du refus');
      setRefusPour(null);
    } finally {
      setEnCours(null);
    }
  };

  const handleAddBoutique = async (e) => {
    e.preventDefault();
    try {
      await createBoutique({
        organisation: boutiqueFor._id,
        nom: boutiqueForm.nom,
        code: boutiqueForm.code.trim() || undefined,
        adresse: boutiqueForm.adresse,
        telephone: boutiqueForm.telephone,
      });
      flash(`Boutique ajoutée à ${boutiqueFor.nom}`);
      setBoutiqueFor(null);
      loadData();
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur');
      setBoutiqueFor(null);
    }
  };

  const columns = [
    {
      name: '#',
      width: '40px',
      cell: (row, index) => index + 1,
    },
    {
      name: 'Société',
      selector: (row) => row.nom,
      sortable: true,
      grow: 2,
      minWidth: '200px',
      cell: (row) => (
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '6px 0' }}>
          <FaBuilding style={{ color: 'var(--primary)', marginTop: 3, flexShrink: 0 }} />
          <div style={{ lineHeight: 1.35, minWidth: 0 }}>
            <strong>{row.nom}</strong>
            {/* ✅ Origine : inscription en ligne (prospect à rappeler) */}
            {row.origine === 'inscription' && (
              <span className="badge-modern badge-modern-primary" style={{ marginLeft: 6 }}
                title={`Inscrite en ligne le ${new Date(row.inscription?.date || row.createdAt).toLocaleString('fr-FR')}`}>
                En ligne
              </span>
            )}
            {(row.telephone || row.email) && (
              <div style={{ fontSize: '11.5px', color: 'var(--gray-500)', overflowWrap: 'break-word' }}>
                {[row.telephone, row.email].filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
        </div>
      ),
    },
    {
      name: 'Admin propriétaire',
      cell: (row) => (row.owners || []).map((o) => `${o.firstName} ${o.lastName} (${o.username})`).join(', ') || '—',
      wrap: true,
    },
    {
      name: 'Boutiques',
      wrap: true,
      cell: (row) => (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', padding: '6px 0', alignItems: 'center' }}>
          {(row.boutiques || []).map((b) => (
            <button
              type="button"
              key={b._id}
              className={`badge-modern ${b.isActive ? 'badge-modern-primary' : 'badge-modern-gray'}`}
              style={{
                border: 'none',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                ...(b.isActive ? {} : { opacity: 0.5 }),
              }}
              title={`Entrer dans ${b.nom}${b.isActive ? '' : ' (inactive)'}`}
              onClick={() => changeBoutique(b._id, '/')}
            >
              <FaSignInAlt size={10} /> {b.nom} ({b.code})
            </button>
          ))}
          <button
            type="button"
            className="btn-modern btn-modern-outline"
            style={{ padding: '2px 8px', fontSize: '12px' }}
            onClick={() => {
              setBoutiqueFor(row);
              setBoutiqueForm({ nom: '', code: '', adresse: '', telephone: '' });
            }}
            title="Ajouter une boutique"
          >
            <FaPlus size={10} /> <FaStore size={11} />
          </button>
        </div>
      ),
    },
    {
      name: 'Utilisateurs',
      selector: (row) => row.usersCount,
      cell: (row) => `${row.usersCount}${row.maxUtilisateurs ? ` / ${row.maxUtilisateurs}` : ''}`,
      width: '120px',
    },
    {
      // ✅ Option SMS : SMS envoyés ce mois / quota, téléphones connectés
      name: 'SMS',
      minWidth: '150px',
      sortable: true,
      selector: (row) => (row.sms?.actif ? row.smsUsage?.envoyes || 0 : -1),
      cell: (row) => {
        if (!row.sms?.actif) return <span style={{ fontSize: '11.5px', color: 'var(--gray-400)' }}>—</span>;
        const u = row.smsUsage || {};
        const q = row.sms?.quotaMensuel || 0;
        return (
          <div style={{ fontSize: '11.5px', lineHeight: 1.45 }}>
            <div>
              <b>{u.envoyes || 0}</b>{q ? ` / ${q}` : ''} ce mois
              <span className={`badge-modern ${row.sms?.facturation === 'offert' ? 'badge-modern-gray' : 'badge-modern-success'}`} style={{ marginLeft: 6, fontSize: 10 }}>
                {row.sms?.facturation === 'offert' ? 'Offert' : 'Payant'}
              </span>
            </div>
            {(u.echecs > 0 || u.enAttente > 0) && (
              <div style={{ color: 'var(--gray-500)' }}>
                {u.enAttente > 0 && <span>{u.enAttente} en attente </span>}
                {u.echecs > 0 && <span style={{ color: 'var(--danger)' }}>{u.echecs} échec{u.echecs > 1 ? 's' : ''}</span>}
              </div>
            )}
            <div style={{ color: u.telephones ? 'var(--gray-600)' : 'var(--gray-400)' }}>
              {row.sms?.passerelle === 'textbee' ? '📡 Plateforme (textbee)' : u.telephones
                ? <>{u.telephonesConnectes === u.telephones ? '🟢' : u.telephonesConnectes ? '🟠' : '🔴'} {u.telephonesConnectes}/{u.telephones} téléphone{u.telephones > 1 ? 's' : ''}</>
                : 'Aucun téléphone'}
            </div>
          </div>
        );
      },
    },
    {
      name: 'Abonnement',
      minWidth: '170px',
      sortable: true,
      selector: (row) => (row.abonnement?.dateFin ? new Date(row.abonnement.dateFin).getTime() : Infinity),
      cell: (row) => (row.validation?.statut && row.validation.statut !== 'validee'
        ? <span style={{ fontSize: '11.5px', color: 'var(--gray-500)' }}>Essai non démarré</span>
        : <AbonnementBadge e={row.etatAbonnement} />),
    },
    {
      name: 'Statut',
      width: '140px',
      cell: (row) => (row.validation?.statut === 'en_attente' ? (
        <span className="badge-modern badge-modern-warning" title="Inscription en ligne à valider (en haut de la page)">
          <FaHourglassHalf size={10} /> À valider
        </span>
      ) : row.validation?.statut === 'refusee' ? (
        <div style={{ lineHeight: 1.3 }}>
          <span className="badge-modern badge-modern-danger">Refusée</span>
          <button type="button" className="btn-link" style={{ fontSize: 11.5, padding: 0, border: 'none', background: 'none', color: 'var(--primary)', display: 'block' }}
            onClick={() => handleValider(row)}>Valider quand même</button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => handleToggle(row)}
          className={`badge-modern ${row.isActive ? 'badge-modern-success' : 'badge-modern-gray'}`}
          style={{ border: 'none', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
        >
          {row.isActive ? <FaToggleOn /> : <FaToggleOff />}
          {row.isActive ? 'Active' : 'Suspendue'}
        </button>
      )),
    },
  ];

  return (
    <div className="fade-in-up">
      <div className="d-flex justify-content-between align-items-start mb-4 flex-wrap gap-3">
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: '700', color: 'var(--gray-900)', marginBottom: '4px' }}>
            Backoffice — Sociétés
          </h1>
          <p style={{ fontSize: '13px', color: 'var(--gray-500)', margin: 0 }}>
            {orgs.length} société(s) sur la plateforme · cliquez sur une boutique pour y entrer
          </p>
        </div>
        <button className="btn-modern btn-modern-primary" onClick={openCreate}>
          <FaPlus /> Nouvelle société
        </button>
      </div>

      {success && <Message>{success}</Message>}
      {error && <Message type="error">{error}</Message>}

      {/* ✅ Inscriptions en ligne à valider : appelez le prospect, puis validez */}
      {demandes.length > 0 && (
        <section className="demandes">
          <h2 className="demandes-titre">
            <FaHourglassHalf /> {demandes.length} demande{demandes.length > 1 ? 's' : ''} d'essai à valider
            <span>Appelez le prospect, puis validez : l'essai démarre et il reçoit un SMS.</span>
          </h2>
          <div className="demandes-grille">
            {demandes.map((o) => (
              <CarteDemande key={o._id} org={o} enCours={enCours === o._id}
                onValider={() => handleValider(o)}
                onRefuser={() => { setMotif(''); setRefusPour(o); }} />
            ))}
          </div>
        </section>
      )}

      {/* ✅ Compte activé : message prêt à envoyer au client */}
      <Modal show={!!activation} onHide={() => setActivation(null)} centered>
        <Modal.Header closeButton>
          <Modal.Title style={{ fontSize: '18px' }}>Compte activé : « {activation?.nom} »</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <p style={{ fontSize: 13.5, marginTop: 0 }}>
            L'essai gratuit commence aujourd'hui. {activation?.smsEnvoye ? 'Le SMS est parti ; vous pouvez aussi envoyer ce message par WhatsApp.' : "Le SMS n'a pas pu partir : envoyez ce message vous-même."}
          </p>
          <textarea className="form-control-modern" rows={5} readOnly value={activation?.texte || ''} style={{ width: '100%', fontSize: 13.5 }} />
        </Modal.Body>
        <Modal.Footer>
          <button type="button" className="btn-modern btn-modern-outline" onClick={() => { try { navigator.clipboard.writeText(activation?.texte || ''); flash('Message copié'); } catch { /* presse-papiers indisponible */ } }}>
            <FaCopy /> Copier
          </button>
          {whatsappDe(activation?.telephone) && (
            <a className="btn-modern btn-modern-primary" target="_blank" rel="noreferrer"
              href={`${whatsappDe(activation.telephone)}?text=${encodeURIComponent(activation.texte || '')}`}>
              <FaWhatsapp /> Envoyer par WhatsApp
            </a>
          )}
        </Modal.Footer>
      </Modal>

      <Modal show={!!refusPour} onHide={() => setRefusPour(null)} centered>
        <form onSubmit={handleRefuser}>
          <Modal.Header closeButton>
            <Modal.Title style={{ fontSize: '18px' }}>Refuser « {refusPour?.nom} »</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <p style={{ fontSize: 13, color: 'var(--gray-600)' }}>
              La personne ne pourra pas se connecter. La demande sera supprimée automatiquement dans 30 jours
              (vous pouvez encore la valider d'ici là).
            </p>
            <label className="form-label" htmlFor="refus-motif" style={{ fontSize: '13px', fontWeight: 600 }}>Motif (pour vous, facultatif)</label>
            <input id="refus-motif" className="form-control-modern" style={{ width: '100%' }} value={motif}
              onChange={(e) => setMotif(e.target.value)} placeholder="Ex. : faux numéro, doublon, concurrent…" maxLength={300} autoFocus />
          </Modal.Body>
          <Modal.Footer>
            <button type="button" className="btn-modern btn-modern-outline" onClick={() => setRefusPour(null)}>Annuler</button>
            <button type="submit" className="btn-modern btn-modern-danger" disabled={!!enCours}><FaTimes /> Refuser la demande</button>
          </Modal.Footer>
        </form>
      </Modal>

      <style>{`
        .demandes { background: var(--warning-light, #fffbeb); border: 1px solid #fde68a; border-radius: 14px; padding: 16px; margin-bottom: 20px; }
        .demandes-titre { font-size: 15px; font-weight: 700; color: #92400e; margin: 0 0 12px; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
        .demandes-titre span { font-size: 12.5px; font-weight: 500; color: #a16207; }
        .demandes-grille { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 12px; }
        .demande-carte { background: #fff; border: 1px solid var(--gray-200, #e5e7eb); border-radius: 12px; padding: 12px 14px; display: grid; gap: 8px; min-width: 0; }
        .demande-entete { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
        .demande-entete strong { font-size: 15px; overflow-wrap: anywhere; }
        .demande-quand { font-size: 11.5px; color: var(--gray-500); white-space: nowrap; display: inline-flex; gap: 4px; align-items: center; }
        .demande-infos { font-size: 12.5px; color: var(--gray-600, #4b5563); line-height: 1.5; overflow-wrap: anywhere; }
        .demande-infos code { background: #eef2ff; color: #3730a3; padding: 0 5px; border-radius: 5px; }
        .demande-actions { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
        .demande-actions .btn-modern { padding: 5px 11px; font-size: 12.5px; text-decoration: none; }
        .demande-refuser { color: var(--danger) !important; }
        .demande-decision { display: flex; gap: 6px; margin-left: auto; }
        @media (max-width: 520px) {
          .demandes { padding: 12px; }
          .demandes-grille { grid-template-columns: 1fr; }
        }
      `}</style>

      <DataTable
        columns={columns}
        data={orgs}
        loading={loading}
        onEdit={openEdit}
        searchable
        emptyMessage="Aucune société"
      />

      {/* Création / édition */}
      <Modal show={showModal} onHide={() => setShowModal(false)} centered size={editing ? undefined : 'lg'}>
        <form onSubmit={handleSubmit}>
          <Modal.Header closeButton>
            <Modal.Title style={{ fontSize: '18px' }}>
              {editing ? 'Modifier la société' : 'Nouvelle société'}
            </Modal.Title>
          </Modal.Header>
          <Modal.Body>
            {formError && <Message type="error">{formError}</Message>}
            <div className="row">
              <div className={editing ? 'col-12' : 'col-md-6'}>
                <SectionTitle>Société</SectionTitle>
                <Input label="Nom *" value={form.nom} onChange={(v) => set('nom', v)} required autoFocus />
                <Input label="Téléphone" value={form.telephone} onChange={(v) => set('telephone', v)} />
                <Input label="Email" type="email" value={form.email} onChange={(v) => set('email', v)} />
                <Input label="Adresse" value={form.adresse} onChange={(v) => set('adresse', v)} />
                <Input
                  label="Nombre max. de boutiques (0 = illimité)"
                  type="number"
                  min="0"
                  value={form.maxBoutiques}
                  onChange={(v) => set('maxBoutiques', v)}
                />
                <Input
                  label="Nombre max. d'utilisateurs actifs (0 = illimité)"
                  type="number"
                  min="0"
                  value={form.maxUtilisateurs}
                  onChange={(v) => set('maxUtilisateurs', v)}
                />
                <SectionTitle>Abonnement</SectionTitle>
                <div className="mb-3">
                  <label className="form-label" htmlFor="abo-offre" style={{ fontSize: '13px', fontWeight: 600 }}>Offre</label>
                  <select id="abo-offre" className="form-control-modern" style={{ width: '100%' }} value={form.abonnement.offre}
                    onChange={(e) => {
                      const offre = e.target.value;
                      set('abonnement.offre', offre);
                      // L'offre règle les modules (modifiables ensuite)
                      if (MODULES_OFFRE[offre]) set('modules', { ...MODULES_OFFRE[offre], copiesInternes: form.modules?.copiesInternes === true });
                    }}>
                    {OFFRES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </select>
                </div>
                <div className="mb-2">
                  <label className="form-label" htmlFor="abo-fin" style={{ fontSize: '13px', fontWeight: 600 }}>
                    Date de fin (dernier jour inclus, vide = sans échéance)
                  </label>
                  <input id="abo-fin" type="date" className="form-control-modern" style={{ width: '100%' }}
                    value={form.abonnement.dateFin} onChange={(e) => set('abonnement.dateFin', e.target.value)} />
                </div>
                <div className="d-flex flex-wrap gap-2 mb-3">
                  {[['+1 mois', 1], ['+3 mois', 3], ['+1 an', 12]].map(([l, m]) => (
                    <button key={l} type="button" className="btn-modern btn-modern-outline" style={{ padding: '3px 10px', fontSize: '12px' }}
                      onClick={() => set('abonnement.dateFin', prolonger(form.abonnement.dateFin, m))}>{l}</button>
                  ))}
                  <button type="button" className="btn-modern btn-modern-outline" style={{ padding: '3px 10px', fontSize: '12px' }}
                    onClick={() => set('abonnement.dateFin', '')}>Sans échéance</button>
                </div>
                <div style={{ fontSize: '12px', color: 'var(--gray-500)', marginBottom: 12 }}>
                  Bandeau d'avertissement 7 jours avant la fin ; après la fin, 7 jours de grâce, puis lecture seule
                  (consultation et exports possibles, aucune modification).
                </div>
                <Input label="Note (paiement, contrat…)" value={form.abonnement.note} onChange={(v) => set('abonnement.note', v)} />
                {editing?.abonnement?.historique?.length > 0 && (
                  <details className="mb-3" style={{ fontSize: '12px' }}>
                    <summary style={{ cursor: 'pointer', color: 'var(--gray-600)' }}>Historique de l'abonnement ({editing.abonnement.historique.length})</summary>
                    {[...editing.abonnement.historique].reverse().map((h, i) => (
                      <div key={i} style={{ padding: '4px 0', borderBottom: '1px solid var(--gray-100)' }}>
                        {new Date(h.date).toLocaleDateString('fr-FR')} · {(OFFRES.find(([v]) => v === h.offre) || [h.offre, h.offre])[1]}
                        {' · '}{h.dateFin ? `fin ${new Date(h.dateFin).toLocaleDateString('fr-FR')}` : 'sans échéance'}{h.note ? ` · ${h.note}` : ''}
                      </div>
                    ))}
                  </details>
                )}
                <SectionTitle>Modules</SectionTitle>
                {MODULES.map(([k, l, d]) => (
                  <div key={k} className="form-check form-switch mb-2">
                    <input id={`mod-${k}`} type="checkbox" role="switch" className="form-check-input"
                      checked={form.modules?.[k] !== false} onChange={(e) => set(`modules.${k}`, e.target.checked)} />
                    <label htmlFor={`mod-${k}`} className="form-check-label">
                      <b>{l}</b> <span style={{ color: 'var(--gray-500)', fontSize: 12 }}>— {d}</span>
                    </label>
                  </div>
                ))}
                {/* ✅ Option du module Ventes : copies internes de factures (inactive par défaut) */}
                {form.modules?.commercial !== false && (
                  <div className="form-check form-switch mb-2" style={{ marginLeft: 28 }}>
                    <input id="mod-copiesInternes" type="checkbox" role="switch" className="form-check-input"
                      checked={form.modules?.copiesInternes === true} onChange={(e) => set('modules.copiesInternes', e.target.checked)} />
                    <label htmlFor="mod-copiesInternes" className="form-check-label">
                      <b>Copies internes</b> <span style={{ color: 'var(--gray-500)', fontSize: 12 }}>— option de Ventes : copies de factures avec leur propre série FA, à l'écran seulement. Décoché : le menu et les pages n'apparaissent pas.</span>
                    </label>
                  </div>
                )}
                <div style={{ fontSize: '12px', color: 'var(--gray-500)', marginBottom: 12 }}>
                  Toujours inclus : clients, stock, catalogue, dépenses, utilisateurs. Au moins Atelier ou Ventes.
                </div>
                <SectionTitle>Option SMS</SectionTitle>
                <div className="form-check form-switch mb-2">
                  <input id="org-sms" type="checkbox" role="switch" className="form-check-input"
                    checked={!!form.smsActif} onChange={(e) => set('smsActif', e.target.checked)} />
                  <label htmlFor="org-sms" className="form-check-label">
                    <b>SMS aux clients</b> <span style={{ color: 'var(--gray-500)', fontSize: 12 }}>— envoyés par le téléphone de chaque boutique. Désactivé : rien de SMS n'apparaît pour la société.</span>
                  </label>
                </div>
                {form.smsActif && (
                  <div className="row g-2 mb-2">
                    <div className="col-12">
                      <label className="form-label" style={{ fontSize: '13px', fontWeight: 600 }}>Passerelle d'envoi</label>
                      <select className="form-control-modern" style={{ width: '100%' }}
                        value={form.smsPasserelle} onChange={(e) => set('smsPasserelle', e.target.value)}>
                        <option value="telephone">Téléphone de chaque boutique (appli Safiteck SMS)</option>
                        <option value="textbee">Plateforme — textbee (votre SIM)</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label" style={{ fontSize: '13px', fontWeight: 600 }}>Facturation</label>
                      <select className="form-control-modern" style={{ width: '100%' }}
                        value={form.smsFacturation} onChange={(e) => set('smsFacturation', e.target.value)}>
                        <option value="payant">Payant</option>
                        <option value="offert">Offert</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <Input label="SMS max / mois" type="number" min={0} step={1}
                        value={form.smsQuotaMensuel} onChange={(v) => set('smsQuotaMensuel', v)} />
                    </div>
                    <div className="col-12" style={{ fontSize: '12px', color: 'var(--gray-500)', marginTop: -8 }}>
                      Passerelle et facturation : réglages pour vous, jamais montrés à la société. 0 SMS max = illimité.
                    </div>
                  </div>
                )}
              </div>
              {!editing && (
                <div className="col-md-6">
                  <SectionTitle>Première boutique</SectionTitle>
                  <Input
                    label="Nom de la boutique"
                    placeholder="Par défaut : nom de la société"
                    value={form.boutique.nom}
                    onChange={(v) => set('boutique.nom', v)}
                  />
                  <Input
                    label="Code (optionnel)"
                    maxLength={8}
                    value={form.boutique.code}
                    onChange={(v) => set('boutique.code', v.toUpperCase())}
                  />
                  <SectionTitle>Compte admin de la société</SectionTitle>
                  <div className="row">
                    <div className="col-6">
                      <Input label="Prénom *" value={form.owner.firstName} onChange={(v) => set('owner.firstName', v)} required />
                    </div>
                    <div className="col-6">
                      <Input label="Nom *" value={form.owner.lastName} onChange={(v) => set('owner.lastName', v)} required />
                    </div>
                  </div>
                  <Input
                    label="Identifiant *"
                    value={form.owner.username}
                    onChange={(v) => set('owner.username', v)}
                    required
                    minLength={3}
                    autoComplete="off"
                  />
                  <Input
                    label="Mot de passe *"
                    type="password"
                    value={form.owner.password}
                    onChange={(v) => set('owner.password', v)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                  />
                  <Input label="Téléphone" value={form.owner.phone} onChange={(v) => set('owner.phone', v)} />
                </div>
              )}
            </div>
          </Modal.Body>
          <Modal.Footer>
            <button type="button" className="btn-modern btn-modern-outline" onClick={() => setShowModal(false)}>
              Annuler
            </button>
            <button type="submit" className="btn-modern btn-modern-primary" disabled={saving}>
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </Modal.Footer>
        </form>
      </Modal>

      {/* Ajout d'une boutique */}
      <Modal show={!!boutiqueFor} onHide={() => setBoutiqueFor(null)} centered>
        <form onSubmit={handleAddBoutique}>
          <Modal.Header closeButton>
            <Modal.Title style={{ fontSize: '18px' }}>Nouvelle boutique — {boutiqueFor?.nom}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Input
              label="Nom *"
              value={boutiqueForm.nom}
              onChange={(v) => setBoutiqueForm((f) => ({ ...f, nom: v }))}
              required
              autoFocus
            />
            <Input
              label="Code (optionnel)"
              maxLength={8}
              value={boutiqueForm.code}
              onChange={(v) => setBoutiqueForm((f) => ({ ...f, code: v.toUpperCase() }))}
            />
            <Input
              label="Téléphone"
              value={boutiqueForm.telephone}
              onChange={(v) => setBoutiqueForm((f) => ({ ...f, telephone: v }))}
            />
            <Input
              label="Adresse"
              value={boutiqueForm.adresse}
              onChange={(v) => setBoutiqueForm((f) => ({ ...f, adresse: v }))}
            />
          </Modal.Body>
          <Modal.Footer>
            <button type="button" className="btn-modern btn-modern-outline" onClick={() => setBoutiqueFor(null)}>
              Annuler
            </button>
            <button type="submit" className="btn-modern btn-modern-primary">Ajouter</button>
          </Modal.Footer>
        </form>
      </Modal>
    </div>
  );
};

export default OrganisationsCRUD;
