"""Signed angles in mirror view. Positive turns show the left cheek."""
import numpy as np

STEPS=tuple(range(5,41,5))
ORDER=(0,*STEPS,*(-t for t in STEPS))
ANGLES=tuple(sorted(ORDER))

def cheek(t):
    return ('왼얼사' if t>0 else '오얼사')+f' {abs(t)}°' if t else '정면'

def candidates(side):
    if side=='왼얼사':return range(9,17)
    if side=='오얼사':return range(8)
    return range(17)

def decide(y,tolerance=.05):
    gap=float(np.median(y[9:]-y[7::-1]))
    return ('비슷함' if abs(gap)<tolerance else ('왼얼사' if gap>0 else '오얼사')),gap

def allowed(side):
    return [ANGLES[i] for i in candidates(side)]

def side_result(scores,head,prefs):
    side,gap=decide(np.array([scores[t][head] for t in ANGLES]))
    return dict(side=side,gap=gap,personal=side)

# Preference may resolve close scores only. The original side and AI winner stay independent.
NEAR_GAP = 0.05

def recommend(scores,info,prefs):
    favorite,direction,weight=prefs
    targets=allowed(info['side'])
    best=max(targets,key=lambda t:(scores[t],-abs(t)))
    close=[t for t in targets if scores[best]-scores[t]<=NEAR_GAP+1e-12]
    use_direction=info['side']=='비슷함' and direction and any(t*direction>0 for t in close)
    use_photo=favorite in targets and any(abs(t-favorite)<=5 for t in close)

    def rank(t):
        votes=[]
        if use_direction:
            votes.append(float(t*direction>0))
        if use_photo:
            votes.append({0:1.0,5:0.5}.get(abs(t-favorite),0.0))
        bonus=NEAR_GAP*weight*sum(votes)/max(1,len(votes))
        return scores[t]+bonus,scores[t],-abs(t)

    custom=max(close,key=rank)
    personal=info['side']
    if personal=='비슷함' and custom!=best and custom:
        personal='왼얼사' if custom>0 else '오얼사'
    return dict(**{**info,'personal':personal},angle=best,custom=custom)
