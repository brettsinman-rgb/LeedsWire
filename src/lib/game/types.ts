export type Difficulty='easy'|'medium'|'hard';
export type Question={id:string;day:string;number:number;difficulty:Difficulty;clues:{nationality:string;position:string;years:string;appearances:number;goals:number};options:{token:string;name:string}[]};
export type Result=Question & {selected:string;correct:boolean;withdrawn:boolean;answer:string;correctToken:string;fact:string|null;sources:{title:string;url:string}[];attribution:string};
export type Daily={day:string;nextAt:string;serverNow:string;question:Question|null;result:Result|null;withdrawnIds:string[];unavailable?:boolean};
export type Receipt={id:string;day:string;correct:boolean;withdrawn:boolean};
