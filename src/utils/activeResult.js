/**
 * Repères posés dans une page qui défile : { [clé]: { y, height, inside?, result? } }.
 * `y` est relatif au parent ; `inside` nomme le repère qui contient celui-ci.
 */

/** Haut d'un repère, compté depuis le haut de la page. */
export const topOf = (marks, key) => {
  const mark = marks[key];
  if (!mark) return null;
  if (!mark.inside) return mark.y;
  const parent = topOf(marks, mark.inside);
  return parent === null ? null : parent + mark.y;
};

/** Le dernier résultat sorti par le haut de l'écran, ou null s'ils sont encore visibles. */
export const activeResult = (marks, scrollY) => {
  let best = null;
  let bestBottom = -Infinity;
  Object.keys(marks).forEach((key) => {
    if (!marks[key].result) return;
    const top = topOf(marks, key);
    if (top === null) return;
    const bottom = top + marks[key].height;
    if (bottom <= scrollY && bottom > bestBottom) {
      best = key;
      bestBottom = bottom;
    }
  });
  return best;
};
