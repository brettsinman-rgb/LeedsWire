export function validatePrediction(body){
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!['id','home','away','version','deadline'].includes(k)))throw Error('Submit only the fixture, scores and current prediction version.');
 const {id,home,away,version,deadline}=body;
 if(typeof id!=='string'||!/^\d{1,20}$/.test(id)||!Number.isInteger(home)||!Number.isInteger(away)||home<0||home>20||away<0||away>20||!Number.isSafeInteger(version)||version<0||typeof deadline!=='string'||deadline.length>40||!Number.isFinite(Date.parse(deadline)))throw Error('Choose whole-number scores from 0 to 20 and a valid fixture.');
 return{id,home,away,version,deadline};
}
export function personalStatistics(history){
 const settled=history.filter(r=>r.state==='scored'&&[0,1,3].includes(r.points));
 let streak=0,best=0;for(const r of settled){streak=r.points>0?streak+1:0;best=Math.max(streak,best);}
 const exact=settled.filter(r=>r.points===3).length,correct=settled.filter(r=>r.points>0).length;
 return{totalPredictions:history.length,scoredPredictions:settled.length,exactScores:exact,correctOutcomes:correct,totalPoints:settled.reduce((n,r)=>n+r.points,0),accuracy:settled.length?Math.round(correct/settled.length*100):null,currentStreak:streak,bestStreak:best};
}
