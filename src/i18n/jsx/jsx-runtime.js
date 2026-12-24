// ✅ Compilation JSX de l'application (vite.config.js : jsxImportSource) : chaque élément
//    affiché passe par la traduction. En français, ce sont les fonctions de React telles quelles.
import { jsx as jsxReact, jsxs as jsxsReact, Fragment } from "react/jsx-runtime";
import { ACTIF, traduireProps } from "../moteur.js";

export { Fragment };
export const jsx = ACTIF ? (type, props, key) => jsxReact(type, traduireProps(type, props), key) : jsxReact;
export const jsxs = ACTIF ? (type, props, key) => jsxsReact(type, traduireProps(type, props), key) : jsxsReact;
