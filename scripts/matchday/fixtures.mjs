// Entirely invented local test data. No provider match facts or real player performances.
const names=['Alex Test','Sam Example','Charlie Sample','Jordan Demo','Taylor Trial','Morgan Test','Jamie Example','Casey Sample','Riley Demo','Drew Trial','Avery Test'];
const team=(id,name)=>({team_id:id,team_name:name});
function xi(offset){return names.map((name,i)=>({player_id:offset+i,name:`${name} ${offset}`,shirt_number:i+1,role:'starter',confirmed:true,position:i===0?'Goalkeeper':i<5?'Defender':i<8?'Midfielder':'Forward'}));}
function event(id,team,person,type,time,extra={}){return {event_id:id,team_id:team,player:{player_id:person,name:`${names[(person%100)-1]||'Alex Test'} ${person-(person%100)+1}`},type,time,minute:null,state:'confirmed',...extra};}
export function demoBundles(now=new Date()){
 const day=new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate(),15)).getTime();
 const iso=(days,hour=15)=>{const d=new Date(day+days*86400000);d.setUTCHours(hour,0,0,0);return d.toISOString();};
 const base=(id,opponent,days,home=true)=>({synthetic:true,match_id:id,match_date:iso(days),finished_at:iso(days,17),status:'complete',competitive:true,league:{league_id:15,name:'Premier League · Test season',format:'league'},season:{season_id:103535,year:20262027},home_team:home?team(193,'Leeds United'):team({'Northbridge Athletic':501,'Riverside Rovers':504,'Westhaven City':503,'Eastborough United':505,'Southbank Town':506,'Kingsmere FC':507}[opponent],opponent),away_team:home?team({'Northbridge Athletic':501,'Riverside Rovers':504,'Westhaven City':503,'Eastborough United':505,'Southbank Town':506,'Kingsmere FC':507}[opponent],opponent):team(193,'Leeds United'),venue:{name:home?'Elland Road':'Example Stadium'},score:{home:2,away:1,scope:'regular_time'},lineups:{home:xi(1001),away:xi(2001)}});
 const win=base(900001,'Northbridge Athletic',-7);win.score={home:2,away:1,scope:'regular_time'};
 const draw=base(900002,'Riverside Rovers',-14,false);draw.score={home:1,away:1,scope:'regular_time'};
 const loss=base(900003,'Westhaven City',-21);loss.score={home:0,away:2,scope:'regular_time'};
 const next=base(900004,'Eastborough United',2);next.status='incomplete';next.score={home:null,away:null};next.lineups={};
 const later=base(900005,'Southbank Town',9,false);later.status='incomplete';later.score={home:null,away:null};later.lineups={};
 const postponed=base(900006,'Kingsmere FC',16);postponed.status='postponed';postponed.score={home:null,away:null};postponed.match_date=null;postponed.lineups={};
 const stats=(h,a)=>({complete:true,statistics:{possession:{home:h,away:100-h},shots:{home:14,away:9},shots_on_target:{home:6,away:3},corners:{home:7,away:4},xg:{home:a,away:0.95}}});
 return [
  {match:win,events:{complete:true,events:[event('w1',193,1009,'goal','23'),event('w2',501,2009,'penalty_goal','61'),event('w2pen',501,2009,'penalty','61'),event('w3',193,1012,'goal','90+2',{player:{player_id:1012,name:'Blake Example 1001'}}),event('ws',193,1008,'substitution','68',{related_player:{player_id:1012,name:'Blake Example 1001'}}),event('wy',501,2003,'yellow_card','73')]},stats:stats(58,1.84)},
  {match:draw,events:{complete:true,events:[event('d1',504,1009,'goal','12'),event('d2',193,2009,'goal','45+1'),event('dr',504,1004,'red_card','79')]},stats:stats(46,1.1)},
  {match:loss,events:{complete:true,events:[event('l1',503,2009,'goal','34'),event('l2',503,2010,'goal','76')]},stats:stats(49,0.62)},
  {match:next},{match:later},{match:postponed}
 ];
}
export function demoTable(now=new Date()){
 const rows=[['Westhaven City',503,8,2,2],['Northbridge Athletic',501,7,1,4],['Leeds United',193,6,2,4],['Riverside Rovers',504,4,3,5],['Eastborough United',505,3,2,7],['Southbank Town',506,2,2,8]];
 return {synthetic:true,season_id:103535,complete:true,expectedTeams:6,basis:'official',as_of:now.toISOString(),rows:rows.map(([name,team_id,won,drawn,lost],i)=>({name,team_id,position:i+1,played:won+drawn+lost,won,drawn,lost,points:won*3+drawn,goals_for:25-i*2,goals_against:[12,16,18,22,25,27][i],adjustment:0}))};
}
