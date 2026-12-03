use js_sys::Array;
use pk_khmer_core::adaptive::{evaluate_unit, AdaptiveConfig, UnitStatsInput};
use pk_khmer_core::curriculum::validate_curriculum_json;
use pk_khmer_core::unicode::{compare_typing_sequence, normalize_input, split_into_typing_units};
use wasm_bindgen::prelude::*;

#[wasm_bindgen]
pub fn normalize_khmer_input(text: &str) -> String {
    normalize_input(text)
}

#[wasm_bindgen]
pub fn compare_khmer_sequence(produced: &str, expected: &str) -> bool {
    compare_typing_sequence(produced, expected)
}

#[wasm_bindgen]
pub fn split_khmer_units(text: &str, layout_id: &str) -> Array {
    let units = split_into_typing_units(text, layout_id);
    let out = Array::new_with_length(units.len() as u32);
    for (idx, u) in units.into_iter().enumerate() {
        out.set(idx as u32, JsValue::from_str(&u));
    }
    out
}

#[wasm_bindgen]
pub fn score_adaptive_unit(
    unlocked: bool,
    is_newly_unlocked: bool,
    attempts: u32,
    correct: u32,
    avg_latency_ms: f64,
    layout_avg_latency_ms: f64,
) -> String {
    let eval = evaluate_unit(
        UnitStatsInput {
            unlocked,
            is_newly_unlocked,
            attempts,
            correct,
            avg_latency_ms,
            layout_avg_latency_ms,
        },
        &AdaptiveConfig::default(),
    );
    format!(
        "{{\"state\":\"{}\",\"accuracy\":{:.2},\"completion\":{:.2},\"weight\":{:.2}}}",
        eval.state.as_str(),
        eval.accuracy_pct,
        eval.completion_pct,
        eval.drill_weight
    )
}

#[wasm_bindgen]
pub fn validate_curriculum_bundle(
    layout_id: &str,
    levels_json: &str,
    lessons_json: &str,
    exercises_json: &str,
) -> Result<String, JsValue> {
    let report = validate_curriculum_json(layout_id, levels_json, lessons_json, exercises_json)
        .map_err(|e| JsValue::from_str(&e))?;
    Ok(format!(
        "{{\"layout\":\"{}\",\"levels\":{},\"lessons\":{},\"exercises\":{},\"errorCount\":{}}}",
        report.layout,
        report.total_levels,
        report.total_lessons,
        report.total_exercises,
        report.errors.len()
    ))
}
