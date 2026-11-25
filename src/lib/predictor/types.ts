import type {Match} from '../matchday/types';
export type Fixture=Pick<Match,'id'|'home'|'away'|'competition'|'season'|'kickoff'|'precision'|'status'|'score'|'synthetic'>;
export type Prediction={home:number;away:number;points:number|null;version:number;late:boolean;updatedAt:string};
export type PredictionFixture={match:Fixture;state:string;deadline:string|null;issue:string|null;result:{home:number;away:number}|null;prediction:Prediction|null};
export type History={match:Fixture;home:number;away:number;points:number|null;state:string;result:{home:number;away:number}|null};
export type Statistics={totalPredictions:number;scoredPredictions:number;exactScores:number;correctOutcomes:number;totalPoints:number;accuracy:number|null;currentStreak:number;bestStreak:number};
export type Community={available:boolean;minimum?:number;total?:number;win?:number;draw?:number;loss?:number};
export type PredictorState={mode:string;serverNow:string;selectedId:string|null;fixtures:PredictionFixture[];history:History[];community:Community|null;statistics:Statistics};
export type PredictorAdmin={automationError?:string|null;mode:string;serverNow:string;matches:{match:Fixture;state:string;deadline:string|null;lockedAt:string|null;issue:string|null;revision:number;scoredRevision:number|null;settledAt:string|null;reconciliations:number;participation:number}[];runs:{match:Fixture|null;action:string;revision:number|null;details:string;actor:string|null;created_at:string}[]};
