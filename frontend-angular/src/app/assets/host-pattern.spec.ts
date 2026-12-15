import { FormControl } from '@angular/forms';

import { hostValidators } from './host-pattern';

describe('hostValidators', () => {
  const isValid = (value: string) => new FormControl(value, hostValidators).valid;

  for (const value of ['192.168.1.10', 'localhost', 'web-server-01', 'db.internal.example.com', '1password.com']) {
    it(`accepts ${value}`, () => expect(isValid(value)).toBeTrue());
  }

  for (const value of ['', '999.999.999.999', '1.2.3', '-bad', 'bad-', 'a..b', 'with space', 'a'.repeat(46)]) {
    it(`rejects "${value}"`, () => expect(isValid(value)).toBeFalse());
  }
});
