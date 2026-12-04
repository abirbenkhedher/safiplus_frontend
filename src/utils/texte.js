/**
 * ✅ Nom de client : première lettre de chaque mot en majuscule, au fil de la frappe
 *    (« ahmed ben ali » → « Ahmed Ben Ali », « ben-ali » → « Ben-Ali »).
 *    Le reste est laissé tel que saisi (sigles, « McDonald »…).
 */
export const majusculeNom = (v) => String(v ?? '').replace(/(^|[\s-])(\p{Ll})/gu, (_, sep, l) => sep + l.toLocaleUpperCase('fr'));
