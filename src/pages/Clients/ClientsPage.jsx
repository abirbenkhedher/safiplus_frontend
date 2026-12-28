import { lazy, Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { Tabs } from "../../components/atelier/ui";
import ClientsList from "./ClientsList";

// ✅ 2026-12-28 : page Clients à onglets — « Relance clients » (administrateurs) est un onglet
//    de la page Clients (/clients?onglet=relances), plus une entrée de menu à part.
const Relances = lazy(() => import("../Relances/Relances"));

const ClientsPage = () => {
  const { isAdmin } = useAuth();
  const [sp, setSp] = useSearchParams();
  if (!isAdmin()) return <ClientsList />;
  const onglet = sp.get("onglet") === "relances" ? "relances" : "clients";
  return (
    <>
      <div className="mb-3">
        <Tabs tabs={[["clients", "Clients"], ["relances", "Relance clients"]]} value={onglet}
          onChange={(k) => setSp(k === "relances" ? { onglet: "relances" } : {}, { replace: true })} />
      </div>
      {onglet === "relances"
        ? <Suspense fallback={<div className="at-muted">Chargement…</div>}><Relances /></Suspense>
        : <ClientsList />}
    </>
  );
};

export default ClientsPage;
