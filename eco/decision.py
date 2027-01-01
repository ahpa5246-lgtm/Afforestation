"""Audited thermal decision wrapper; preserves original ranker/model fingerprints.

For resource caps allowing at most one tree, simulate every affordable eligible
site/profile directly. Larger searches remain the original sampled shortlist.
The aggregate safety check evaluates unrounded simulated cell values and exposes
local adverse changes instead of concealing them behind an average.
"""
import numpy as np
import strategy as engine
from thermal import CELL, PROFILES, validate_plan, solve, thermal_field, LIMIT, SEVERE


def spatial_diagnostics(before, after):
    b,a=np.asarray(before,dtype=float),np.asarray(after,dtype=float)
    if b.shape!=a.shape or not b.size or not np.isfinite(b).all() or not np.isfinite(a).all():
        raise RuntimeError('Incompatible simulated exposure grids')
    d=a-b
    area=CELL**2
    return {'meanChangeC':float(d.mean()),'newStrongHeatM2':int(np.count_nonzero((b<LIMIT)&(a>=LIMIT)))*area,
            'newVeryStrongHeatM2':int(np.count_nonzero((b<SEVERE)&(a>=SEVERE)))*area,
            'warmerBy1CM2':int(np.count_nonzero(d>=1))*area,
            'maxRiseC':max(0.,float(d.max()))}



def threshold_area(before, after):
    state = ('increased' if after > before else 'reduced' if after < before
             else 'baseline-zero' if before == 0 else 'unchanged')
    return {'baselineM2': before, 'planM2': after, 'reliefM2': before-after, 'state': state}


def heat_evidence(cases, baseline, nonworsening):
    """Describe evidence independently of the user's ranking objective.
    No universal field-significance or cost-effectiveness threshold is inferred.
    """
    evidence = {}
    for w in engine.WEATHERS:
        before, after = baseline[w], cases[w]
        evidence[w] = {'strong': threshold_area(before['above'], after['above']),
                       'veryStrong': threshold_area(before['severe'], after['severe']),
                       'meanChangeC': after['spatial']['meanChangeC']}
    has_baseline = any(c['strong']['baselineM2'] or c['veryStrong']['baselineM2'] for c in evidence.values())
    has_relief = any(c['strong']['reliefM2'] > 0 or c['veryStrong']['reliefM2'] > 0 for c in evidence.values())
    mean_relief = any(c['meanChangeC'] < 0 for c in evidence.values())
    classification = ('worsened' if not nonworsening else
                      'baseline-no-threshold-exposure' if not has_baseline else
                      'threshold-relief' if has_relief else
                      'mean-only' if mean_relief else 'no-modeled-relief')
    return {'classification': classification, 'anyBaselineThresholdExposure': bool(has_baseline),
            'anyThresholdRelief': has_relief, 'anyMeanRelief': mean_relief, 'cases': evidence,
            'fieldBenefitEstablished': False}


_HEAT_EVIDENCE_NOTES = {
    'worsened': 'At least one modeled heat metric worsened in a tested preset.',
    'baseline-no-threshold-exposure': 'Neither baseline preset has modelled area at or above 32 or 38°C UTCI. A calculated mean difference alone does not establish a planting benefit.',
    'threshold-relief': 'At least one modelled threshold area decreased. This supports scenario comparison, not a measured benefit or approval to plant.',
    'mean-only': 'No modelled threshold area decreased. A calculated mean difference alone does not establish a planting benefit.',
    'no-modeled-relief': 'No modelled threshold-area or mean heat relief was detected.'
}

def audited(row, baseline):
    for weather in engine.WEATHERS:
        before,after=baseline[weather],row['cases'][weather]
        after['spatial']=spatial_diagnostics(before['grid'],after['grid'])
    # Counts and mean are all evaluated from the real unrounded physics grid.
    row['nonworsening']=all(row['cases'][w]['spatial']['meanChangeC']<=0 and
        row['cases'][w]['above']<=baseline[w]['above'] and row['cases'][w]['severe']<=baseline[w]['severe']
        for w in engine.WEATHERS)
    row['heatEvidence']=heat_evidence(row['cases'],baseline,row['nonworsening'])
    return engine.relief(baseline,row['cases'])


def _single_row(pick,budget,water,baseline):
    picks,cost,demand=validate_plan([list(pick)],budget,water)
    cases={w:thermal_field(solve(w,picks)) for w in engine.WEATHERS}
    row={'picks':picks,'cost':cost,'water':demand,'cases':cases,'canopy':engine.canopy(picks)}
    raw=audited(row,baseline)
    row['score']=round(raw,8)
    return row,raw


def _choose(options, scores, focus):
    acceptable=[key for key,row in options.items() if row['nonworsening'] and scores[key]>0]
    if not acceptable:return 'existing'
    best=max(acceptable,key=lambda n:(scores[n],-options[n]['water'],-options[n]['cost']))
    if focus=='water':
        target=.8*scores[best]
        return min((n for n in acceptable if scores[n]>=target),key=lambda n:(options[n]['water'],options[n]['cost'],-scores[n]))
    if focus=='canopy':
        return max(acceptable,key=lambda n:(options[n]['canopy']['added'],scores[n],-options[n]['water']))
    return best


def strategy(budget,water,profile,focus,proposals):
    # Keep original validation, reference options and established large-budget
    # search. No simulator labels or archived learned-model inputs are altered.
    result=engine.strategy(budget,water,profile,focus,proposals)
    outcomes=result['result']
    baseline=outcomes['existing']['cases']
    scores={key:audited(row,baseline) for key,row in outcomes.items()}
    allowed=[p for p in engine.CANDIDATES if profile=='mixed' or int(profile)==p[2]]
    min_cost=min(PROFILES[p[2]][2] for p in allowed)
    min_water=min(PROFILES[p[2]][3] for p in allowed)
    one_tree=budget<2*min_cost or water<2*min_water
    affordable=[p for p in allowed if PROFILES[p[2]][2]<=budget and PROFILES[p[2]][3]<=water]
    result['affordableSingleTreeOptions']=len(affordable)
    if one_tree and affordable:
        evaluated={'existing':outcomes['existing']}
        raw_scores={'existing':0.}
        for i,pick in enumerate(affordable):
            key=f'candidate-{i}'
            row,raw=_single_row(pick,budget,water,baseline)
            evaluated[key]=row;raw_scores[key]=raw
        selected=_choose(evaluated,raw_scores,focus)
        result['method']='exhaustive-single-site'
        result['validation']=None
        result['evaluatedSingleTreeLayouts']=len(affordable)
        if selected!='existing':
            outcomes['exact']=evaluated[selected]
            scores['exact']=raw_scores[selected]
            result['best']='exact'
        else:result['best']='existing'
        result['why']=f'All {len(affordable)} feasible single-tree site/profile layouts plus no planting were simulated in both presets. The selected objective and unrounded aggregate heat screen determine the model ranking.'
    else:
        result['best']=_choose(outcomes,scores,focus)
        result['evaluatedSingleTreeLayouts']=0
        if result['best']=='existing':result['why']='Zero trees fit the selected constraints. No planting costs, water use or modelled benefit.' if not affordable else 'No tested layout passes the full-precision aggregate heat screen and provides positive modeled relief.'
        else:result['why']='Best sampled feasible layout by the selected objective and full-precision aggregate heat screen; not a global optimum.'
    # `best` remains a model ranking under the selected objective, not a
    # recommendation to spend public funds based on an uncalibrated difference.
    selected_evidence=outcomes[result['best']]['heatEvidence']
    result['selectionBasis']={'kind':'model-ranking-only','objective':focus,
                              'classification':selected_evidence['classification'],
                              'fieldBenefitEstablished':False,'plantingApproval':False}
    if result['best']=='existing' and affordable and one_tree:
        result['why']+=' No tested planting layout passed the decision rule with positive modelled relief.'
    result['why']+=' '+_HEAT_EVIDENCE_NOTES[selected_evidence['classification']]
    result['heatScreen']='Two controlled presets; no worsening of mean UTCI or total strong/very-strong heat area. Local cell changes are disclosed separately and are not a field safety guarantee.'
    return result
