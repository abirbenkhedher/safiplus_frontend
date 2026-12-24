// ✅ Même chose en mode développement (npm run dev).
import { jsxDEV as jsxDEVReact, Fragment } from "react/jsx-dev-runtime";
import { ACTIF, traduireProps } from "../moteur.js";

export { Fragment };
export const jsxDEV = ACTIF
  ? (type, props, key, isStatic, source, self) => jsxDEVReact(type, traduireProps(type, props), key, isStatic, source, self)
  : jsxDEVReact;
