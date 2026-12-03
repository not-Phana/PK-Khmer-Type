//! Adaptive weakness scoring, classification, weighting, and deterministic Mulberry32 PRNG.

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum UnitMasteryState {
    Locked,
    Active,
    Strong,
    NeedsPractice,
    Weak,
}

impl UnitMasteryState {
    pub fn as_str(&self) -> &'static str {
        match self {
            UnitMasteryState::Locked => "locked",
            UnitMasteryState::Active => "active",
            UnitMasteryState::Strong => "strong",
            UnitMasteryState::NeedsPractice => "needs-practice",
            UnitMasteryState::Weak => "weak",
        }
    }
}

#[derive(Debug, Clone, Copy)]
pub struct AdaptiveConfig {
    pub target_completion_units: u32,
    pub min_evidence_attempts: u32,
    pub strong_accuracy_threshold: f64,
    pub needs_practice_threshold: f64,
    pub slow_response_ratio: f64,
    pub unlock_min_avg_accuracy: f64,
    pub weight_weak: f64,
    pub weight_new: f64,
    pub weight_needs_practice: f64,
    pub weight_strong: f64,
}

impl Default for AdaptiveConfig {
    fn default() -> Self {
        Self {
            target_completion_units: 20,
            min_evidence_attempts: 4,
            strong_accuracy_threshold: 92.0,
            needs_practice_threshold: 80.0,
            slow_response_ratio: 1.5,
            unlock_min_avg_accuracy: 90.0,
            weight_weak: 4.0,
            weight_new: 3.5,
            weight_needs_practice: 2.2,
            weight_strong: 1.0,
        }
    }
}

/// Deterministic Mulberry32 PRNG matching `js/adaptive.js` and `js/review.js`.
pub struct Mulberry32 {
    state: u32,
}

impl Mulberry32 {
    pub fn new(seed: u32) -> Self {
        Self { state: seed }
    }

    pub fn next_f64(&mut self) -> f64 {
        self.state = self.state.wrapping_add(0x6D2B_79F5);
        let mut t = self.state;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        ((t ^ (t >> 14)) as f64) / 4_294_967_296.0
    }
}

#[derive(Debug, Clone, Copy)]
pub struct UnitStatsInput {
    pub unlocked: bool,
    pub is_newly_unlocked: bool,
    pub attempts: u32,
    pub correct: u32,
    pub avg_latency_ms: f64,
    pub layout_avg_latency_ms: f64,
}

#[derive(Debug, Clone, Copy)]
pub struct UnitEvaluation {
    pub state: UnitMasteryState,
    pub accuracy_pct: f64,
    pub completion_pct: f64,
    pub drill_weight: f64,
}

/// Classify a typing unit and compute its drill selection weight.
pub fn evaluate_unit(input: UnitStatsInput, cfg: &AdaptiveConfig) -> UnitEvaluation {
    if !input.unlocked {
        return UnitEvaluation {
            state: UnitMasteryState::Locked,
            accuracy_pct: 0.0,
            completion_pct: 0.0,
            drill_weight: 0.0,
        };
    }

    let accuracy_pct = if input.attempts > 0 {
        (input.correct as f64 / input.attempts as f64) * 100.0
    } else {
        100.0
    };

    let completion_pct = ((input.correct as f64 / cfg.target_completion_units.max(1) as f64) * 100.0).min(100.0);

    let state = if input.attempts < cfg.min_evidence_attempts {
        UnitMasteryState::Active
    } else if accuracy_pct < cfg.needs_practice_threshold {
        UnitMasteryState::Weak
    } else if accuracy_pct < cfg.strong_accuracy_threshold
        || (input.layout_avg_latency_ms > 0.0
            && input.avg_latency_ms > input.layout_avg_latency_ms * cfg.slow_response_ratio)
    {
        UnitMasteryState::NeedsPractice
    } else {
        UnitMasteryState::Strong
    };

    let mut weight = match state {
        UnitMasteryState::Locked => 0.0,
        UnitMasteryState::Weak => cfg.weight_weak,
        UnitMasteryState::NeedsPractice => cfg.weight_needs_practice,
        UnitMasteryState::Active => cfg.weight_new,
        UnitMasteryState::Strong => cfg.weight_strong,
    };

    if input.is_newly_unlocked && weight < cfg.weight_new {
        weight = cfg.weight_new;
    }

    UnitEvaluation {
        state,
        accuracy_pct,
        completion_pct,
        drill_weight: weight,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_adaptive_classification_and_weighting() {
        let cfg = AdaptiveConfig::default();

        let weak = evaluate_unit(
            UnitStatsInput {
                unlocked: true,
                is_newly_unlocked: false,
                attempts: 10,
                correct: 7,
                avg_latency_ms: 210.0,
                layout_avg_latency_ms: 200.0,
            },
            &cfg,
        );
        assert_eq!(weak.state, UnitMasteryState::Weak);
        assert!((weak.drill_weight - 4.0).abs() < f64::EPSILON);

        let strong = evaluate_unit(
            UnitStatsInput {
                unlocked: true,
                is_newly_unlocked: false,
                attempts: 20,
                correct: 20,
                avg_latency_ms: 190.0,
                layout_avg_latency_ms: 200.0,
            },
            &cfg,
        );
        assert_eq!(strong.state, UnitMasteryState::Strong);
        assert!((strong.completion_pct - 100.0).abs() < f64::EPSILON);
    }

    #[test]
    fn test_mulberry32_determinism() {
        let mut a = Mulberry32::new(42);
        let mut b = Mulberry32::new(42);
        for _ in 0..10 {
            assert_eq!(a.next_f64().to_bits(), b.next_f64().to_bits());
        }
    }
}
