import { Errors } from '@/config/Constants';

import { ApplicationError } from './ApplicationError';

export class ThrottledError extends ApplicationError {
  constructor(message: string = Errors.THROTTLED.message) {
    super(message, Errors.THROTTLED.status, Errors.THROTTLED.code);
  }
}
