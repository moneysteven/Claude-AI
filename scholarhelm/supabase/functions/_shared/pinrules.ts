// ScholarHelm JA - which 6-digit PINs are too easy to guess.
// Refused: all the same digit, runs up or down (123456, 987654), repeated
// pairs or triples (121212, 123123), fewer than three different digits
// (112211), and a short list of PINs people choose most often.

const COMMON = new Set([
  '000000', '111111', '123456', '654321', '123123', '121212', '112233', '123321', '111222', '159753',
  '147258', '258369', '147852', '520520', '696969', '101010', '202020', '131313', '100000', '200000',
  '123654', '654123', '098765', '456789', '789456', '147369', '159357', '963852', '741852', '852963',
  '102030', '010203', '112358', '314159', '142536', '369369', '246810', '135790', '090909', '007007',
  '123789', '789123', '987123', '321654', '456123', '666666', '888888', '999999', '777777', '555555',
]);

export function pinProblem(pin: unknown): null | 'format' | 'easy' {
  if (typeof pin !== 'string' || !/^[0-9]{6}$/.test(pin)) return 'format';
  if (COMMON.has(pin)) return 'easy';
  const d = [...pin].map(Number);
  if (new Set(d).size < 3) return 'easy';
  const steps = d.slice(1).map((x, i) => (x - d[i] + 10) % 10);
  if (steps.every((s) => s === 1) || steps.every((s) => s === 9)) return 'easy';
  if (pin.slice(0, 2).repeat(3) === pin || pin.slice(0, 3).repeat(2) === pin) return 'easy';
  return null;
}
