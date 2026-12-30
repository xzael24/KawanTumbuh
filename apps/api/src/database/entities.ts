import { OtpCode } from '../auth/entities/otp-code.entity.js';
import { PasswordResetCode } from '../auth/entities/password-reset-code.entity.js';
import { RefreshToken } from '../auth/entities/refresh-token.entity.js';
import { SocialAccount } from '../auth/entities/social-account.entity.js';
import { Article } from '../articles/entities/article.entity.js';
import { Child } from '../children/entities/child.entity.js';
import { MediaAsset } from '../media/entities/media-asset.entity.js';
import { QuestionnaireAnswer } from '../questionnaire/entities/questionnaire-answer.entity.js';
import { QuestionnaireItem } from '../questionnaire/entities/questionnaire-item.entity.js';
import { Recommendation } from '../reports/entities/recommendation.entity.js';
import { DyscalculiaTrial } from '../screenings/entities/dyscalculia-trial.entity.js';
import { ScreeningItem } from '../screenings/entities/screening-item.entity.js';
import { ScreeningModule } from '../screenings/entities/screening-module.entity.js';
import { ScreeningSession } from '../screenings/entities/screening-session.entity.js';
import { TreatmentAttempt } from '../treatments/entities/treatment-attempt.entity.js';
import { TreatmentProgram } from '../treatments/entities/treatment-program.entity.js';
import { TreatmentQuestion } from '../treatments/entities/treatment-question.entity.js';
import { TreatmentSession } from '../treatments/entities/treatment-session.entity.js';
import { User } from '../users/entities/user.entity.js';

/** Semua 19 tabel (PRD 8). */
export const entities = [
  User,
  Child,
  RefreshToken,
  SocialAccount,
  PasswordResetCode,
  OtpCode,
  ScreeningSession,
  ScreeningModule,
  DyscalculiaTrial,
  MediaAsset,
  QuestionnaireItem,
  QuestionnaireAnswer,
  TreatmentProgram,
  TreatmentSession,
  TreatmentAttempt,
  Article,
  ScreeningItem,
  TreatmentQuestion,
  Recommendation,
];
