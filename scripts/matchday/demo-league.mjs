// Local-only invented 20-team season. All table fields derive from the same match ledger.
// This is not a current Premier League table or a source of real football facts.
const clubs=[
 [193,'Leeds United'],[501,'Northbridge Athletic'],[503,'Westhaven City'],[504,'Riverside Rovers'],
 [505,'Eastborough United'],[506,'Southbank Town'],[507,'Kingsmere FC'],[508,'Ashford Vale'],
 [509,'Bramley Wanderers'],[510,'Calder Athletic'],[511,'Dalesford City'],[512,'Eastmere Rovers'],
 [513,'Farsley Borough'],[514,'Glenhaven United'],[515,'Harbour Town'],[516,'Ironbridge FC'],
 [517,'Lakeside Athletic'],[518,'Moorfield City'],[519,'Oakwell Rovers'],[520,'Pennine United']
];
export function demoLeague(now=new Date()){
 const names=new Map(clubs),slots=Array(20).fill(null);slots[0]=193;
 for(const [slot,id] of [[11,503],[10,504],[9,501],[8,505],[7,506],[6,507]])slots[slot]=id;
 const rest=clubs.map(([id])=>id).filter(id=>!slots.includes(id));for(let i=1;i<20;i++)if(slots[i]===null)slots[i]=rest.shift();
 let order=[...slots];const rounds=[];
 for(let r=0;r<13;r++){
  const matches=[];
  for(let i=0;i<10;i++){
   let [home,away]=r%2?[order[19-i],order[i]]:[order[i],order[19-i]];
   if(i===0&&r===11)[home,away]=[193,505];if(i===0&&r===12)[home,away]=[506,193];
   let h=(home*7+away*3+r)%4,a=(away*5+home*2+r*3)%3;
   if(i===0&&r===8){h=0;a=2;}if(i===0&&r===9){h=1;a=1;}if(i===0&&r===10){h=2;a=1;}
   matches.push({home,away,h,a});
  }
  rounds.push(matches);order=[order[0],order[19],...order.slice(1,19)];
 }
 const standings=count=>{
  const rows=new Map(clubs.map(([team_id,name])=>[team_id,{team_id,name,position:0,played:0,won:0,drawn:0,lost:0,goals_for:0,goals_against:0,points:0,adjustment:0,form:[]}]));
  for(const round of rounds.slice(0,count))for(const m of round)for(const [id,opponent,goals,conceded] of [[m.home,m.away,m.h,m.a],[m.away,m.home,m.a,m.h]]){
   const row=rows.get(id),result=goals>conceded?'W':goals<conceded?'L':'D';row.played++;row.goals_for+=goals;row.goals_against+=conceded;
   row[result==='W'?'won':result==='L'?'lost':'drawn']++;row.points+=result==='W'?3:result==='D'?1:0;
   row.form.push({result,opponent:names.get(opponent),goals,conceded});
  }
  return [...rows.values()].sort((a,b)=>b.points-a.points||(b.goals_for-b.goals_against)-(a.goals_for-a.goals_against)||b.goals_for-a.goals_for||a.name.localeCompare(b.name)).map((r,i)=>({...r,position:i+1,form:r.form.slice(-5)}));
 };
 const previous=standings(10),rows=standings(11).map(row=>{
  const next=rounds[11].find(m=>m.home===row.team_id||m.away===row.team_id),nextId=next.home===row.team_id?next.away:next.home;
  return {...row,previousPosition:previous.find(r=>r.team_id===row.team_id).position,nextOpponent:{id:String(nextId),name:names.get(nextId)}};
 });
 return {synthetic:true,season_id:103535,complete:true,expectedTeams:20,basis:'official',as_of:now.toISOString(),rows};
}
