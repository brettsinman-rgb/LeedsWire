import type {NextFixture} from '@/types/fixture';
import type {PredictionFixture} from '@/lib/predictor/types';

// The official fixture tile has no shared match ID. Require a unique agreement
// on both teams, competition and exact kickoff before offering a prediction.
// Only formatting and the optional trailing FC suffix are normalised.
function name(value:string) {
  return value.normalize('NFKC').trim().toLowerCase().replace(/\s+f\.?c\.?$/,'').replace(/\s+/g,' ');
}
export function popupPredictionFixture(rows:PredictionFixture[], fixture:NextFixture) {
  if (!fixture.competition || !Number.isFinite(Date.parse(fixture.kickoffAt))) return undefined;
  const matches = rows.filter(({match:m}) => m.precision==='exact'
    && Date.parse(m.kickoff??'')===Date.parse(fixture.kickoffAt)
    && name(m.home.name)===name(fixture.homeTeam)
    && name(m.away.name)===name(fixture.awayTeam)
    && name(m.competition.name)===name(fixture.competition!));
  return matches.length===1 ? matches[0] : undefined;
}
