import { IsOptional, Matches } from 'class-validator';
import { ConfirmIdentityDto } from '../../auth/dto/confirm-identity.dto.js';
import { PIN_MESSAGE, PIN_PATTERN } from './create-child.dto.js';

export class SetPinDto {
  @Matches(PIN_PATTERN, { message: PIN_MESSAGE })
  newPin: string;

  @IsOptional()
  @Matches(PIN_PATTERN, { message: PIN_MESSAGE })
  currentPin?: string;
}

export class VerifyPinDto {
  @Matches(PIN_PATTERN, { message: PIN_MESSAGE })
  pin: string;
}

export class ResetPinDto extends ConfirmIdentityDto {
  @Matches(PIN_PATTERN, { message: PIN_MESSAGE })
  newPin: string;
}
