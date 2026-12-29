import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { ModuleType, RiskStatus } from '../../common/enums.js';

@Entity('recommendations')
@Unique('UQ_recommendations_pair', ['moduleType', 'riskStatus'])
export class Recommendation {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'module_type', type: 'enum', enum: ModuleType, enumName: 'module_type' })
  moduleType: ModuleType;

  @Column({ name: 'risk_status', type: 'enum', enum: RiskStatus, enumName: 'risk_status' })
  riskStatus: RiskStatus;

  @Column({ type: 'text' })
  text: string;
}
