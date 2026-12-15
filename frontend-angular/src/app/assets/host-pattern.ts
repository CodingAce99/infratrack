import { Validators } from '@angular/forms';

/** IPv4 or hostname. Mirrors `HostFormat` in the backend, which has the final word. */
const OCTET = '(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)';
const LABEL = '[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?';
const HOST_PATTERN = new RegExp(
  `^((${OCTET}\\.){3}${OCTET}|(?![0-9.]+$)${LABEL}(\\.${LABEL})*)$`,
);

export const hostValidators = [
  Validators.required,
  Validators.maxLength(45),
  Validators.pattern(HOST_PATTERN),
];

export const HOST_ERROR = 'Enter an IPv4 address or a hostname, 45 characters at most.';
