// Local foundation only. No environment access, credentials, network or application imports.
export function seasonYears(value) {
  const text = String(value);
  const match = /^(\d{4})(?:[/-]?(\d{2}|\d{4}))?$/.exec(text);
  if (!match) throw Error('Invalid season');
  const start = Number(match[1]);
  let end = match[2] ? Number(match[2]) : start;
  if (match[2]?.length === 2) end += Math.floor(start / 100) * 100 + (end < start % 100 ? 100 : 0);
  if (start < 1800 || end > 2200 || end < start || end > start + 2) throw Error('Invalid season range');
  return { start, end };
}

export function timestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value) || !Number.isFinite(Date.parse(value))) {
    throw Error('Explicit timezone required');
  }
  const day = value.slice(0, 10);
  if (new Date(`${day}T00:00:00Z`).toISOString().slice(0,10) !== day) throw Error('Invalid calendar date');
  return new Date(value).toISOString();
}
const statuses = Object.freeze({ incomplete: 'scheduled', complete: 'finished', live: 'live',
  half_time: 'half_time', postponed: 'postponed', suspended: 'suspended', abandoned: 'abandoned',
  cancelled: 'cancelled', awarded: 'awarded' });
const providerId = value => {
  if (!Number.isSafeInteger(value) || value <= 0) throw Error('Missing provider identity');
  return String(value);
};
const goals = value => {
  if (value == null) return null;
  if (!Number.isInteger(value) || value < 0 || value > 32767) throw Error('Invalid score');
  return value;
};

// Strict subset of the documented Footballdata.io shape. Unknown statuses quarantine;
// endpoint-specific event/lineup payloads require licensed samples before adaptation.
export function normaliseMatch(raw) {
  if (!raw || !Object.hasOwn(statuses, raw.status)) throw Error('Unknown match status');
  const status = statuses[raw.status];
  const home = goals(raw.score?.home), away = goals(raw.score?.away);
  if ((home === null) !== (away === null)) throw Error('Incomplete score pair');
  if (['finished','awarded'].includes(status) && home === null) throw Error('Final score missing');
  let kickoffAt = null, kickoffPrecision = 'unknown';
  if (raw.match_date != null) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw.match_date)) {
      kickoffAt = timestamp(`${raw.match_date}T00:00:00Z`); kickoffPrecision = 'date_only';
    } else { kickoffAt = timestamp(raw.match_date); kickoffPrecision = 'exact'; }
  }
  const result = {
    externalId: providerId(raw.match_id), seasonExternalId: providerId(raw.season?.season_id),
    competitionExternalId: providerId(raw.league?.league_id),
    homeExternalId: providerId(raw.home_team?.team_id), awayExternalId: providerId(raw.away_team?.team_id),
    status, kickoffAt, kickoffPrecision, homeGoals: home, awayGoals: away,
    // Do not infer 90-minute versus extra-time totals from a generic 'complete'.
    scoreScope: status === 'awarded' ? 'awarded' : 'as_reported',
  };
  if (result.homeExternalId === result.awayExternalId) throw Error('Same fixture participants');
  return result;
}

export function freshAt(lastSuccess, now, maxAgeMs) {
  const age = Date.parse(now) - Date.parse(lastSuccess);
  return Number.isFinite(age) && age >= 0 && age <= maxAgeMs;
}

export function publishable(evidence, now) {
  return Number.isFinite(Date.parse(now)) && evidence?.verification === 'verified' && evidence?.licenceState === 'permitted'
    && evidence?.commercialDisplay === true && evidence?.retainData === true
    && Boolean(evidence?.method?.trim()) && Array.isArray(evidence?.references) && evidence.references.length > 0
    && (!evidence.expiresAt || Date.parse(evidence.expiresAt) > Date.parse(now));
}

// Every field used in a clue carries evidence, not just the player's identity.
export function playerGaps(player, now) {
  const gaps = [];
  for (const field of ['identity','nationality','position','career','statistics']) {
    if (!publishable(player[field]?.evidence, now)) gaps.push(`${field}:unverified-or-unlicensed`);
  }
  if (!player.id || !player.identity?.fullName) gaps.push('identity:missing');
  if (!player.nationality?.name || player.nationality?.basis !== 'sporting') gaps.push('nationality:definition');
  if (!player.position?.code || player.position?.primary !== true) gaps.push('position:primary');
  const career = player.career;
  if (!career?.clubId || !['senior','loan'].includes(career.membership)
    || !Number.isInteger(career.startYear) || (!career.current && !Number.isInteger(career.endYear))
    || (career.endYear != null && career.endYear < career.startYear)) gaps.push('career:incomplete');
  const stats = player.statistics;
  if (!['league','all_competitions'].includes(stats?.scope) || stats?.complete !== true
    || !Number.isInteger(stats?.appearances) || stats.appearances < 0
    || !Number.isInteger(stats?.goals) || stats.goals < 0
    || stats.clubId !== career?.clubId || stats.startYear !== career?.startYear
    || (!career?.current && stats.endYear !== career?.endYear)
    || (career?.current && (!stats.asOf || !freshAt(`${stats.asOf}T00:00:00Z`, now, 8*86400000)))) gaps.push('statistics:incomplete-or-scope');
  return gaps;
}
const normalName = value => value.normalize('NFKC').toLocaleLowerCase('en').replace(/\s+/g,' ').trim();
function signature(p) {
  return JSON.stringify([normalName(p.position.code),normalName(p.nationality.name),p.career.clubId,p.career.startYear,
    p.career.current ? 'present' : p.career.endYear,p.statistics.scope,p.statistics.appearances,p.statistics.goals]);
}
// Returns data only. The eventual server must keep correctId out of the pre-answer DTO.
export function challengeCandidate(players, correctId, { now, day, usedIds = [], difficulty = 'standard' }) {
  if (!['easy','standard','hard'].includes(difficulty) || !/^\d{4}-\d{2}-\d{2}$/.test(day)) throw Error('Invalid challenge policy');
  timestamp(`${day}T00:00:00Z`);
  const eligible = players.filter(p => playerGaps(p, now).length === 0);
  if (new Set(eligible.map(p => p.id)).size !== eligible.length) throw Error('Duplicate player identity');
  const answer = eligible.find(p => p.id === correctId);
  if (!answer || usedIds.includes(correctId)) throw Error('Answer unavailable or repeated');
  if (eligible.filter(p => signature(p) === signature(answer)).length !== 1) throw Error('Ambiguous clues');
  const names = new Set([answer.identity.fullName,...(answer.identity.aliases || [])].map(normalName));
  const candidates = eligible.filter(p => p.id !== correctId && !usedIds.includes(p.id)
    && signature(p) !== signature(answer)
    && p.position.code === answer.position.code
    && Math.abs(p.career.startYear - answer.career.startYear) <= (difficulty === 'hard' ? 5 : difficulty === 'standard' ? 15 : 30))
    .sort((a,b) => a.id.localeCompare(b.id));
  const options = [{ id: answer.id, name: answer.identity.fullName }];
  for (const p of candidates) {
    const aliases = [p.identity.fullName,...(p.identity.aliases || [])].map(normalName);
    if (aliases.some(n => names.has(n))) continue;
    aliases.forEach(n => names.add(n));
    options.push({id:p.id,name:p.identity.fullName});
    if (options.length === 3) break;
  }
  if (options.length !== 3) throw Error('Insufficient believable unique options');
  // Deterministic rotation for a preview; production needs a stored, immutable daily snapshot.
  const rotate = Number(day.replaceAll('-','')) % 3;
  return { day, difficulty, correctId, options:[...options.slice(rotate),...options.slice(0,rotate)],
    clues:{position:answer.position.code,nationality:answer.nationality.name,
      years:[answer.career.startYear,answer.career.current?'present':answer.career.endYear],
      scope:answer.statistics.scope,appearances:answer.statistics.appearances,goals:answer.statistics.goals,
      asOf:answer.statistics.asOf || null}, sourcePlayerIds:options.map(o=>o.id) };
}

// Completeness gate for a FUTURE factual review. No prose, generation or publishing.
export function reviewGaps(match, now) {
  const gaps = [];
  if (!['finished','awarded'].includes(match.status) || !publishable(match.evidence,now)) gaps.push('verified-final-fixture');
  if (!match.competition || !match.opposition) gaps.push('match-identity');
  const score = match.result;
  if (!score || !publishable(score.evidence,now) || !['regular_time','after_extra_time','awarded'].includes(score.scope)
    || !Number.isInteger(score.home) || !Number.isInteger(score.away) || score.home<0 || score.away<0) gaps.push('verified-final-score');
  for (const dataset of ['events','lineups','statistics']) {
    if (match.coverage?.[dataset] !== 'complete') gaps.push(`${dataset}:incomplete`);
  }
  const events = match.events || [];
  if (events.some(e => !publishable(e.evidence,now) || e.state !== 'confirmed' || e.minute == null
    || ![match.homeId,match.awayId].includes(e.creditedClubId)
    || (['goal','own_goal','penalty_goal','substitution'].includes(e.kind) && !e.playerId)
    || (e.kind === 'substitution' && !e.relatedPlayerId))) gaps.push('events:unverified-or-missing-detail');
  const goalsFor = id => events.filter(e => e.creditedClubId === id && ['goal','own_goal','penalty_goal'].includes(e.kind)
    && e.state === 'confirmed' && e.period !== 'shootout').length;
  if (score?.scope !== 'awarded' && (goalsFor(match.homeId) !== score?.home || goalsFor(match.awayId) !== score?.away)) gaps.push('events:score-mismatch');
  const lineups = match.lineups || [];
  if (new Set(lineups.map(l=>l.playerId)).size !== lineups.length || [match.homeId,match.awayId].some(id =>
    lineups.filter(l=>l.clubId===id && l.role==='starter' && l.confirmed && publishable(l.evidence,now)).length !== 11)) gaps.push('lineups:unverified-or-incomplete');
  if (!(match.statistics?.length) || match.statistics.some(s=>!publishable(s.evidence,now))) gaps.push('statistics:unverified-or-missing');
  // Standings are optional: their absence suppresses league-implication claims.
  return { gaps, coreReady:gaps.length===0, standingsReady: Boolean(match.standings?.basis==='official'
    && match.standings?.complete===true && publishable(match.standings?.evidence,now)
    && match.seasonId && match.standings.seasonId===match.seasonId
    && Number.isFinite(Date.parse(match.finishedAt)) && Date.parse(match.standings?.asOf)>=Date.parse(match.finishedAt)
    && Date.parse(match.standings?.asOf)<=Date.parse(now)) };
}
