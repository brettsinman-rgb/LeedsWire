import {providerTeamMatchesName} from '../../../scripts/football/club-identity.mjs';
import type {NextFixture} from '@/types/fixture';
import type {PredictionFixture} from '@/lib/predictor/types';

// The official fixture tile has no shared match ID. Require a unique agreement
// on both teams, competition and exact kickoff before offering a prediction.
// Normalise display variants and the verified Coventry alias for provider team 209.
function name(value:string) {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+f\.?c\.?$/,'').replace(/\s+/g,' ');
}
export function popupPredictionFixture(rows:PredictionFixture[], fixture:NextFixture) {
  if (!fixture.competition || !Number.isFinite(Date.parse(fixture.kickoffAt))) return undefined;
  const matches = rows.filter(({match:m}) => m.precision==='exact'
    && Date.parse(m.kickoff??'')===Date.parse(fixture.kickoffAt)
    && providerTeamMatchesName(m.home,fixture.homeTeam)
    && providerTeamMatchesName(m.away,fixture.awayTeam)
    && name(m.competition.name)===name(fixture.competition!));
  return matches.length===1 ? matches[0] : undefined;
}
