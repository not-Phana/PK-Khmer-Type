use pk_khmer_core::adaptive::{evaluate_unit, AdaptiveConfig, UnitStatsInput};
use pk_khmer_core::unicode::{compare_typing_sequence, normalize_input, split_into_typing_units};
use serde::Serialize;

#[derive(Serialize)]
pub struct AdaptiveUnitDto {
    pub state: &'static str,
    pub accuracy: f64,
    pub completion: f64,
    pub weight: f64,
}

#[tauri::command]
fn normalize_khmer_input(text: String) -> String {
    normalize_input(&text)
}

#[tauri::command]
fn compare_khmer_sequence(produced: String, expected: String) -> bool {
    compare_typing_sequence(&produced, &expected)
}

#[tauri::command]
fn split_khmer_units(text: String, layout_id: String) -> Vec<String> {
    split_into_typing_units(&text, &layout_id)
}

#[tauri::command]
fn score_adaptive_unit(
    unlocked: bool,
    is_newly_unlocked: bool,
    attempts: u32,
    correct: u32,
    avg_latency_ms: f64,
    layout_avg_latency_ms: f64,
) -> AdaptiveUnitDto {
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
    AdaptiveUnitDto {
        state: eval.state.as_str(),
        accuracy: eval.accuracy_pct,
        completion: eval.completion_pct,
        weight: eval.drill_weight,
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![
            normalize_khmer_input,
            compare_khmer_sequence,
            split_khmer_units,
            score_adaptive_unit
        ])
        .run(tauri::generate_context!())
        .expect("error while running PK Khmer Type Tauri application");
}
