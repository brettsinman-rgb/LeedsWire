import type {Match} from '../matchday/types';
export type Presenter={name:string;description:string;image:string};
export type ReviewContent={title:string;description:string;videoId:string;thumbnail:string;demoVideo?:boolean};
export type Draft=ReviewContent&{script:string};
export type PublicReview={id:string;content:ReviewContent;match:Match;publishedAt:string};
export type PublicReviews={presenter:Presenter;reviews:PublicReview[];mode:string};
export type AdminReview={id:string;match:Match;summary:unknown;revision:number;ready:boolean;draft:Draft|null;version:number;published:boolean;publishedAt:string|null;needsReview:boolean;hasUnpublishedChanges:boolean};
export type AdminReviews={presenter:Presenter;presenterVersion:number;matches:AdminReview[];mode:string};
