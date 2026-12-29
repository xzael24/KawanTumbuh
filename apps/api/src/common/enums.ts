export enum ModuleType {
  DYSCALCULIA = 'dyscalculia',
  DYSLEXIA = 'dyslexia',
  DYSGRAPHIA = 'dysgraphia',
}

export enum SessionKind {
  INITIAL = 'initial',
  RESCREEN = 'rescreen',
  EVALUATION = 'evaluation',
}

export enum SessionStatus {
  IN_PROGRESS = 'in_progress',
  COMPLETED = 'completed',
}

export enum ModuleStatus {
  PENDING = 'pending',
  PROCESSING = 'processing',
  SCORED = 'scored',
  NEEDS_RETRY = 'needs_retry',
  FAILED = 'failed',
}

export enum RiskStatus {
  RISIKO_RENDAH = 'RISIKO_RENDAH',
  BERISIKO = 'BERISIKO',
}

export enum MediaKind {
  AUDIO = 'audio',
  HANDWRITING_IMAGE = 'handwriting_image',
  TREATMENT_IMAGE = 'treatment_image',
}

export enum MediaStatus {
  ACTIVE = 'active',
  REPLACED = 'replaced',
  DELETED = 'deleted',
}

export enum ArticleCategory {
  POLA_ASUH = 'pola_asuh',
  DISLEKSIA = 'disleksia',
  DISGRAFIA = 'disgrafia',
  DISKALKULIA = 'diskalkulia',
}

export const MODULE_TITLES: Record<ModuleType, string> = {
  [ModuleType.DYSCALCULIA]: 'Diskalkulia',
  [ModuleType.DYSLEXIA]: 'Disleksia',
  [ModuleType.DYSGRAPHIA]: 'Disgrafia',
};

export const RISK_LABELS: Record<RiskStatus, string> = {
  [RiskStatus.RISIKO_RENDAH]: 'Potensi Rendah',
  [RiskStatus.BERISIKO]: 'Berisiko',
};
