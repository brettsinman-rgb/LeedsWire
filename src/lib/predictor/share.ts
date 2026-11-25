import type {Fixture} from './types';
export function predictionShare(match:Fixture,prediction:{home:number;away:number;points:number|null},settled:boolean){
 return `LeedsWire Score Predictor\n${match.home.name} v ${match.away.name}\nMy prediction: ${prediction.home}–${prediction.away}${settled&&prediction.points!==null?`\n${prediction.points}/3 points earned`:''}\n${match.synthetic?'Synthetic demo match\n':''}https://www.leedswire.com/play/score-predictor?fixture=${encodeURIComponent(match.id)}`;
}
