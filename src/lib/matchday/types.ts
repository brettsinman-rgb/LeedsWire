export type Team={id:string;name:string};
export type Player={id:string;name:string;number?:number|null;position?:string|null};
export type Incident={id:string;key:string;kind:string;side:'home'|'away';player:Player;related:Player|null;period:string;time:{minute:number;added:number;label:string}};
export type Statistic={key:string;label:string;unit:string;home:number;away:number};
export type Match={id:string;home:Team;away:Team;competition:{id:string;name:string;format:string};season:{id:string;label:string;start:number;end:number};kickoff:string|null;precision:string;status:string;score:{home:number;away:number;scope:string;regulation:{home:number;away:number}|null;penalties:{home:number;away:number}|null}|null;venue:string|null;events:Incident[];lineups:{home:Player[];away:Player[]};stats:Statistic[];coverage:{events:string;lineups:string;statistics:string};goalsAgree:boolean;warnings:string[];synthetic:boolean;competitive:boolean;finishedAt:string|null;sourceUpdatedAt:string|null};
export type MatchRow={match:Match;checkedAt:string;confirmed:boolean;revision:number;summary?:unknown;issue?:string|null;stale?:boolean};
export type Table={asOf:string;synthetic:boolean;rows:{team_id:number;name:string;position:number;played:number;won:number;drawn:number;lost:number;goals_for:number;goals_against:number;points:number;form?:{result:'W'|'D'|'L';opponent:string;goals:number;conceded:number}[];previousPosition?:number;nextOpponent?:Team}[]};
export type Matchday={mode:'demo'|'provider'|'disabled';serverNow:string;matches:MatchRow[];table:Table|null;unavailable?:boolean};
