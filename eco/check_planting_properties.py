"""Optional generated-case verification; run with PYTHONPATH=eco and Hypothesis."""
from hypothesis import given, settings, strategies as st

from strategy import make_pool
from thermal import PROFILES, validate_plan

caps = st.tuples(st.integers(0, 9500), st.integers(0, 1150))


@settings(max_examples=120, deadline=None, derandomize=True)
@given(caps, st.sampled_from(["mixed", "0", "1", "2"]))
def check_candidate_caps(limits, profile):
    budget, water = limits
    pool = make_pool(budget, water, profile, count=5)
    if budget < min(p[2] for p in PROFILES) or water < min(p[3] for p in PROFILES):
        assert not pool
    for layout in pool:
        checked, money, litres = validate_plan([list(x) for x in layout], budget, water)
        reversed_result = validate_plan([list(x) for x in reversed(layout)], budget, water)
        assert (checked, money, litres) == reversed_result
        assert money == sum(PROFILES[k][2] for _, _, k in layout) <= budget
        assert litres == sum(PROFILES[k][3] for _, _, k in layout) <= water
        assert len({(x, z) for x, z, _ in layout}) == len(layout)
        assert profile == "mixed" or all(k == int(profile) for _, _, k in layout)


@settings(max_examples=35, deadline=None, derandomize=True)
@given(st.integers(0, 30000), st.sampled_from(["mixed", "0", "1", "2"]))
def check_zero_water(budget, profile):
    assert not make_pool(budget, 0, profile, count=5)


if __name__ == "__main__":
    check_candidate_caps()
    check_zero_water()
    print("Hypothesis: 120 budget/profile examples and 35 zero-water examples passed")
