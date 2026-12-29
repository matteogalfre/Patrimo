import { activeResult, topOf } from '../activeResult';

const marks = {
  card: { y: 16, height: 300 },
  main: { y: 10, height: 60, inside: 'card', result: true },
  cashCard: { y: 700, height: 500 },
  cash: { y: 80, height: 50, inside: 'cashCard', result: true },
  orphan: { y: 0, height: 10, inside: 'missing', result: true },
};

describe('activeResult', () => {
  test('la position tient compte du bloc qui contient le repère', () => {
    expect(topOf(marks, 'main')).toBe(26);
    expect(topOf(marks, 'cash')).toBe(780);
    expect(topOf(marks, 'orphan')).toBeNull();
    expect(topOf(marks, 'inconnu')).toBeNull();
  });

  test('rien tant que le résultat est à l\'écran', () => {
    expect(activeResult(marks, 0)).toBeNull();
    expect(activeResult(marks, 85)).toBeNull();
  });

  test('le dernier résultat sorti par le haut', () => {
    expect(activeResult(marks, 86)).toBe('main');
    expect(activeResult(marks, 829)).toBe('main');
    expect(activeResult(marks, 830)).toBe('cash');
  });
});
