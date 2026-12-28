import { Field } from "../atelier/ui";
import { DESTINATIONS } from "./destinationAchat";

/** ✅ 2026-12-28 : destination du document d'achat (filtre les articles proposés, totaux séparés). */
const ChampDestination = ({ value, onChange, col = "col-6 col-md-2" }) => (
  <Field label="Destination" col={col} hint="Filtre les articles proposés">
    <select className="form-control-modern" value={value || ""} onChange={(e) => onChange(e.target.value)}>
      {DESTINATIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
    </select>
  </Field>
);

export default ChampDestination;
