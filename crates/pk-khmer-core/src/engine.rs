//! Hot-path typing session engine: unit cursor tracking, accuracy, WPM, and backspace rollback.

use crate::unicode::{compare_typing_sequence, split_into_typing_units};

#[derive(Debug, Clone)]
pub struct TypingSession {
    units: Vec<String>,
    cursor: usize,
    correct_units: u32,
    mistakes: u32,
    fixes: u32,
    streak: u32,
    best_streak: u32,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum KeystrokeOutcome {
    Matched { cursor: usize, completed: bool },
    Missed { cursor: usize },
    AlreadyFinished,
}

impl TypingSession {
    pub fn new(prompt: &str, layout_id: &str) -> Self {
        Self {
            units: split_into_typing_units(prompt, layout_id),
            cursor: 0,
            correct_units: 0,
            mistakes: 0,
            fixes: 0,
            streak: 0,
            best_streak: 0,
        }
    }

    pub fn total_units(&self) -> usize {
        self.units.len()
    }

    pub fn cursor(&self) -> usize {
        self.cursor
    }

    pub fn current_target(&self) -> Option<&str> {
        self.units.get(self.cursor).map(|s| s.as_str())
    }

    pub fn is_completed(&self) -> bool {
        !self.units.is_empty() && self.cursor >= self.units.len()
    }

    pub fn process_input(&mut self, produced: &str) -> KeystrokeOutcome {
        let Some(expected) = self.units.get(self.cursor) else {
            return KeystrokeOutcome::AlreadyFinished;
        };

        if compare_typing_sequence(produced, expected) {
            self.cursor += 1;
            self.correct_units += 1;
            self.streak += 1;
            if self.streak > self.best_streak {
                self.best_streak = self.streak;
            }
            KeystrokeOutcome::Matched {
                cursor: self.cursor,
                completed: self.cursor >= self.units.len(),
            }
        } else {
            self.mistakes += 1;
            self.streak = 0;
            KeystrokeOutcome::Missed {
                cursor: self.cursor,
            }
        }
    }

    pub fn backspace(&mut self) -> bool {
        if self.cursor > 0 {
            self.cursor -= 1;
            self.fixes += 1;
            true
        } else {
            false
        }
    }

    pub fn accuracy_pct(&self) -> f64 {
        let total = self.correct_units + self.mistakes;
        if total == 0 {
            100.0
        } else {
            (self.correct_units as f64 / total as f64) * 100.0
        }
    }

    pub fn net_wpm(&self, elapsed_ms: u64) -> f64 {
        if elapsed_ms == 0 {
            return 0.0;
        }
        let minutes = elapsed_ms as f64 / 60_000.0;
        (self.correct_units as f64 / 5.0) / minutes
    }

    pub fn stats(&self) -> (u32, u32, u32, u32, u32) {
        (
            self.correct_units,
            self.mistakes,
            self.fixes,
            self.streak,
            self.best_streak,
        )
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_session_handles_khmer_compounds_and_backspace() {
        let mut s = TypingSession::new("កុំ ទោះ", "nida");
        assert_eq!(s.total_units(), 5);
        assert_eq!(s.current_target(), Some("ក"));
        assert_eq!(
            s.process_input("ក"),
            KeystrokeOutcome::Matched { cursor: 1, completed: false }
        );
        assert_eq!(s.current_target(), Some("ុំ"));
        assert_eq!(s.process_input("ុំ"), KeystrokeOutcome::Matched { cursor: 2, completed: false });
        assert_eq!(s.process_input("x"), KeystrokeOutcome::Missed { cursor: 2 });
        assert!(s.backspace());
        assert_eq!(s.cursor(), 1);
    }
}
