// Pure calendar/progress rules shared by server and browser. No answers or catalogue.
export function londonDay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone:'Europe/London',year:'numeric',month:'2-digit',day:'2-digit' }).format(new Date(now));
}
export function addDays(day, amount) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || new Date(day+'T12:00:00Z').toISOString().slice(0,10)!==day) throw Error('Invalid day');
  return new Date(Date.parse(day+'T12:00:00Z')+amount*86400000).toISOString().slice(0,10);
}
export function nextLondonMidnight(now = new Date()) {
  const target=addDays(londonDay(now),1);
  // Midnight in London is either 00:00 UTC or 23:00 UTC on the previous day.
  const utc=Date.parse(target+'T00:00:00Z'), earlier=utc-3600000;
  return new Date(londonDay(earlier)===target?earlier:utc).toISOString();
}
export function dayNumber(day, epoch) { return Math.round((Date.parse(day)-Date.parse(epoch))/86400000)+1; }
export function progress(records, today) {
  const byDay=new Map();
  for(const r of records) {
    try {if(r && addDays(r.day,0)===r.day && r.day<=today && typeof r.correct==='boolean')byDay.set(r.day,r);}catch{/* Ignore corrupt local storage. */}
  }
  const days=[...byDay.keys()].sort();let longest=0,run=0,previous='';
  for(const day of days) {
    const consecutive=previous && addDays(previous,1)===day;
    if(!consecutive)run=0;
    if(!byDay.get(day).withdrawn)run=byDay.get(day).correct?run+1:0;
    longest=Math.max(longest,run);previous=day;
  }
  let cursor=byDay.has(today)?today:addDays(today,-1),current=0;
  while(byDay.has(cursor)) {const r=byDay.get(cursor);if(!r.withdrawn&&!r.correct)break;if(!r.withdrawn)current++;cursor=addDays(cursor,-1);}
  const scored=[...byDay.values()].filter(r=>!r.withdrawn),correct=scored.filter(r=>r.correct).length;
  return {played:scored.length,correct,current,longest,accuracy:scored.length?Math.round(correct/scored.length*100):0};
}
export function shareResult({day,number,difficulty,correct,streak}) {
  return `LeedsWire · Guess the Player\n#${number} · ${day} · ${difficulty}\n${correct?'🟨🟦🟨 Correct':'⬜🟦⬜ Not this time'}\n${streak} day streak\nCan you name the player?\nhttps://www.leedswire.com/play/guess-the-player`;
}
