import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ScreeningSession } from '../../screenings/entities/screening-session.entity.js';

@Entity('questionnaire_answers')
@Unique('UQ_questionnaire_answers_item', ['sessionId', 'itemNo'])
export class QuestionnaireAnswer {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'session_id', type: 'uuid' })
  sessionId: string;

  @Column({ name: 'item_no', type: 'smallint' })
  itemNo: number;

  @Column({ type: 'boolean' })
  answer: boolean;

  @Column({ name: 'answered_at', type: 'timestamptz' })
  answeredAt: Date;

  @ManyToOne(() => ScreeningSession, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'session_id' })
  session: ScreeningSession | null;
}
