export type RuleCode =
  | 'kamera-kilitli' | 'sure-doldu' | 'zaten-attin' | 'henuz-degil'
  | 'bulunamadi' | 'kilitli' | 'gecersiz' | 'kod-gecersiz';

export class RuleError extends Error {
  readonly code: RuleCode;
  constructor(code: RuleCode, message: string) {
    super(message);
    this.code = code;
  }
}
