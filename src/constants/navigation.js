/**
 * D'un outil à l'autre : si l'écran visé est déjà ouvert plus bas, on y
 * revient au lieu d'en empiler un second. À passer en 3e argument de
 * navigation.navigate (React Navigation 7 empile par défaut).
 */
export const BACK_IF_OPEN = Object.freeze({ pop: true });
