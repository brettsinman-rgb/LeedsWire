// Exact presentation variants only; no fuzzy club matching or kickoff tolerance.
export function clubName(value){
 return String(value??'').normalize('NFKC').toLowerCase().replace(/&amp;|&/g,' and ').replace(/\b(?:fc|afc)\b/g,'').replace(/[^a-z0-9]/g,'');
}
export function providerTeamMatchesName(team,name){
 const a=clubName(team?.name??team?.team_name),b=clubName(name);
 if(!a||!b)return false;
 if(a===b)return true;
 // Existing club feed says Coventry; Footballdata.io identifies Coventry City as 209.
 return String(team?.id??team?.team_id)==='209'&&['coventry','coventrycity'].includes(a)&&['coventry','coventrycity'].includes(b);
}
