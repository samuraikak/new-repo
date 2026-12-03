"""Server-side copy of the investment plan catalogue.

Mirrors src/data/plans.ts so the backend can validate amounts and run the
live trades (ROI + duration in minutes).
"""

from __future__ import annotations

MINUTES_DAY = 24 * 60
MINUTES_WEEK = 7 * MINUTES_DAY
MINUTES_MONTH = 30 * MINUTES_DAY

PlanSpec = dict[str, object]


PLANS: dict[str, PlanSpec] = {
    "test": {
        "name": "Test Plan",
        "roi": 25,
        "duration_minutes": 60,
        "tool": "Algo Trend (automated AI trading tool)",
        "min_deposit": 100,
        "max_deposit": 999,
    },
    "starter": {
        "name": "Starter",
        "roi": 40,
        "duration_minutes": 2 * MINUTES_WEEK,
        "tool": "Algo Trend (automated AI trading tool)",
        "min_deposit": 1000,
        "max_deposit": 4999,
    },
    "growth": {
        "name": "Growth",
        "roi": 70,
        "duration_minutes": MINUTES_MONTH,
        "tool": "Trend (automated AI trading tool)",
        "min_deposit": 5000,
        "max_deposit": 9999,
    },
    "professional": {
        "name": "Professional",
        "roi": 100,
        "duration_minutes": MINUTES_MONTH,
        "tool": "Algo Trend (automated AI trading tool)",
        "min_deposit": 10000,
        "max_deposit": 49999,
    },
    "elite": {
        "name": "Elite",
        "roi": 150,
        "duration_minutes": 2 * MINUTES_MONTH,
        "tool": "Algo Trend (automated AI trading tool)",
        "min_deposit": 50000,
        "max_deposit": 99999,
    },
    "platinum": {
        "name": "Platinum",
        "roi": 50,
        "duration_minutes": 2 * MINUTES_WEEK,
        "tool": "Algo Trend (automated AI trading tool)",
        "min_deposit": 100000,
        "max_deposit": None,  # no cap
    },
}


def get_plan(plan_key: str) -> PlanSpec | None:
    plan = PLANS.get(plan_key)
    return plan if plan else None