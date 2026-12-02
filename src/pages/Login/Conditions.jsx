import { Link } from 'react-router-dom';

// ============================================================
// ✅ Conditions générales d'utilisation — MODÈLE À FAIRE VALIDER
//    par un juriste avant la commercialisation (nom de la société,
//    matricule fiscal, adresse, tarifs, juridiction).
//    Pour utiliser un document externe : VITE_CGU_URL dans .env.
// ============================================================
const ARTICLES = [
  ['Objet', "Les présentes conditions encadrent l'utilisation du logiciel en ligne de gestion d'atelier de réparation et de boutique (le « Service ») par le client professionnel qui crée un compte (le « Client »)."],
  ['Essai gratuit', "Tout nouveau compte bénéficie d'un essai gratuit dont la durée est indiquée lors de l'inscription. Aucun moyen de paiement n'est demandé. À la fin de l'essai, le compte reste consultable pendant une période de grâce, puis passe en lecture seule tant qu'aucun abonnement n'est souscrit."],
  ['Abonnement', "L'abonnement est souscrit pour une durée d'un mois, trois mois ou un an, selon l'offre choisie. Il est payable d'avance. À défaut de renouvellement, le compte passe en lecture seule après la période de grâce : les données restent consultables et exportables."],
  ['Données du Client', "Le Client reste propriétaire de toutes les données qu'il saisit (clients, réparations, stock, ventes). Il peut les exporter à tout moment. Le prestataire s'interdit de les utiliser à d'autres fins que le fonctionnement du Service. Les données sont sauvegardées quotidiennement."],
  ['Données personnelles', "Le Client est responsable des données personnelles de ses propres clients qu'il enregistre dans le Service et s'engage à les traiter conformément à la loi organique n° 2004-63 relative à la protection des données à caractère personnel. Le prestataire agit en tant que sous-traitant et met en œuvre les mesures de sécurité appropriées (accès protégé par mot de passe, connexions chiffrées, sauvegardes)."],
  ['Disponibilité', "Le prestataire met en œuvre les moyens raisonnables pour assurer l'accès au Service 24 h/24 et 7 j/7, sauf interruptions pour maintenance, de préférence la nuit. Sa responsabilité est limitée au montant de l'abonnement payé au cours des trois derniers mois."],
  ['Obligations du Client', "Le Client garde ses identifiants confidentiels, est responsable des utilisateurs qu'il crée et s'interdit tout usage illicite du Service."],
  ['Assistant d\'aide', "Les questions posées à l'assistant d'aide intégré (avec le nom de l'utilisateur, sa société, la page concernée et la réponse donnée) sont enregistrées par le prestataire afin d'améliorer le Service et ses explications. Elles ne sont accessibles qu'au prestataire, ne sont pas communiquées à des tiers et sont supprimées automatiquement après 90 jours. Aucune donnée des clients du Client n'est transmise à l'assistant."],
  ['Résiliation', "Le Client peut cesser d'utiliser le Service à tout moment. Sur demande, ses données lui sont remises dans un format exploitable puis supprimées dans un délai de 30 jours."],
  ['Droit applicable', "Les présentes conditions sont soumises au droit tunisien. Tout litige relève des tribunaux compétents du siège du prestataire, après une tentative de règlement amiable."],
];

const Conditions = () => (
  <div style={{ minHeight: '100vh', background: 'var(--gray-50)', padding: '24px 16px' }}>
    <article className="card-modern" style={{ maxWidth: 760, margin: '0 auto', padding: '24px 22px', lineHeight: 1.6 }}>
      <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 4 }}>Conditions générales d'utilisation</h1>
      <p style={{ color: 'var(--gray-500)', fontSize: 13 }}>Version du 24 novembre 2026</p>
      {ARTICLES.map(([titre, texte], i) => (
        <section key={titre} style={{ marginTop: 18 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, marginBottom: 6 }}>{i + 1}. {titre}</h2>
          <p style={{ margin: 0, color: 'var(--gray-700)' }}>{texte}</p>
        </section>
      ))}
      <p style={{ marginTop: 24 }}><Link to="/inscription">← Retour à l'inscription</Link></p>
    </article>
  </div>
);

export default Conditions;
