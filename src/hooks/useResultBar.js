import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Keyboard, useWindowDimensions } from 'react-native';

import { RESULT_BAR_HEIGHT } from '../components/ResultBar';
import { activeResult, topOf } from '../utils/activeResult';

/**
 * Garde le résultat d'un simulateur sous les yeux pendant les réglages.
 *  - `mark(clé, { inside, result })` : props à poser sur une vue de la page ;
 *  - `active` : le résultat sorti par le haut, à rappeler dans la barre ;
 *  - `showResult()` : remonte au résultat rappelé ;
 *  - `showField(clé)` : remonte un champ sous la barre. L'app glisse quand le
 *    clavier couvre un champ : resté en bas, il emporterait la barre hors de
 *    l'écran. `bottomSpace` laisse aux derniers champs la place de monter.
 */
export const useResultBar = () => {
  const { height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef(null);
  const marks = useRef({});
  const scrollY = useRef(0);
  const [active, setActive] = useState(null);
  const [field, setField] = useState(null);

  const update = useCallback(() => setActive(activeResult(marks.current, scrollY.current)), []);

  const mark = useCallback((key, { inside, result = false } = {}) => ({
    onLayout: (e) => {
      const { y, height } = e.nativeEvent.layout;
      marks.current[key] = { y, height, inside, result };
      update();
    },
  }), [update]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidHide', () => setField(null));
    return () => sub.remove();
  }, []);

  // Une fois la place faite en bas de page, le champ remonte.
  useEffect(() => {
    if (!field) return undefined;
    const frame = requestAnimationFrame(() => {
      const top = topOf(marks.current, field);
      if (top !== null) scrollRef.current?.scrollTo({ y: Math.max(0, top - RESULT_BAR_HEIGHT - 8), animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [field]);

  const showResult = useCallback(() => {
    scrollRef.current?.scrollTo({ y: Math.max(0, (topOf(marks.current, active) ?? 0) - 40), animated: true });
  }, [active]);

  const scrollProps = useMemo(() => ({
    ref: scrollRef,
    scrollEventThrottle: 16,
    onScroll: (e) => {
      scrollY.current = e.nativeEvent.contentOffset.y;
      update();
    },
  }), [update]);

  return { active, mark, showField: setField, bottomSpace: field ? windowHeight / 2 : 0, showResult, scrollProps };
};
