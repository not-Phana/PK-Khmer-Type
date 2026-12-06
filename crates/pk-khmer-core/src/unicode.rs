//! Khmer Unicode / Coeng NFC normalization and atomic syllable/unit slicing.

use crate::asm_accel;

/// Compound Khmer vowels treated as single atomic typing units in NiDA & Standard layouts.
pub const KHMER_COMPOUND_VOWELS: [&str; 5] = [
    "\u{17BB}\u{17C6}", // ុំ
    "\u{17BB}\u{17C7}", // ុះ
    "\u{17B6}\u{17C6}", // ាំ
    "\u{17C1}\u{17C7}", // េះ
    "\u{17C4}\u{17C7}", // ោះ
];

pub const COENG: char = '\u{17D2}';

/// Canonicalize common Khmer two-part vowel and register-shifter visual orderings
/// to standard Unicode order, mirroring `normalizeInput` in `js/typing.js`.
pub fn normalize_input(input: &str) -> String {
    if input.is_empty() {
        return String::new();
    }
    if !asm_accel::fast_needs_normalize(input.as_bytes()) {
        return input.to_string();
    }

    let mut s = input.to_string();
    let replacements: [(&str, &str); 10] = [
        ("\u{17C1}\u{17B6}", "\u{17C4}"), // េ + ា -> ោ
        ("\u{17B6}\u{17C1}", "\u{17C4}"), // ា + េ -> ោ
        ("\u{17C1}\u{17B8}", "\u{17BE}"), // េ + ី -> ើ
        ("\u{17B8}\u{17C1}", "\u{17BE}"), // ី + េ -> ើ
        ("\u{17C6}\u{17BB}", "\u{17BB}\u{17C6}"), // ំ + ុ -> ុំ
        ("\u{17C6}\u{17B6}", "\u{17B6}\u{17C6}"), // ំ + ា -> ាំ
        ("\u{17C7}\u{17BB}", "\u{17BB}\u{17C7}"), // ះ + ុ -> ុះ
        ("\u{17C7}\u{17C1}", "\u{17C1}\u{17C7}"), // ះ + េ -> េះ
        ("\u{17C7}\u{17C4}", "\u{17C4}\u{17C7}"), // ះ + ោ -> ោះ
        ("\r\n", "\n"),
    ];

    for (from, to) in replacements {
        if s.contains(from) {
            s = s.replace(from, to);
        }
    }
    s
}

/// Returns true if two strings are both whitespace-equivalent tokens
/// (ASCII space, ZWSP, NBSP, or newline), matching `isSpaceEquivalent`.
pub fn is_space_equivalent(a: &str, b: &str) -> bool {
    let is_sp = |s: &str| matches!(s, " " | "\u{200B}" | "\u{00A0}" | "\n" | "\r");
    is_sp(a) && is_sp(b)
}

/// Compare typed output against an expected unit after normalization and whitespace equivalence.
pub fn compare_typing_sequence(produced: &str, expected: &str) -> bool {
    if asm_accel::fast_bytes_eq(produced.as_bytes(), expected.as_bytes()) {
        return true;
    }
    if produced.is_empty() || expected.is_empty() {
        return false;
    }
    let p_norm = normalize_input(produced);
    let e_norm = normalize_input(expected);
    p_norm == e_norm || is_space_equivalent(&p_norm, &e_norm)
}

/// Split input text into atomic typing units for the given keyboard layout (`english`, `nida`, `standard`).
/// Preserves Khmer compound vowel pairs (`ុំ`, `ុះ`, `ាំ`, `េះ`, `ោះ`) as single units for Khmer layouts.
pub fn split_into_typing_units(text: &str, layout_id: &str) -> Vec<String> {
    if text.is_empty() {
        return Vec::new();
    }
    let normalized = normalize_input(text);
    let is_khmer_layout = layout_id == "nida" || layout_id == "standard";
    let chars: Vec<char> = normalized.chars().collect();
    let mut units = Vec::with_capacity(chars.len());
    let mut i = 0;

    while i < chars.len() {
        if is_khmer_layout && i + 1 < chars.len() {
            let mut pair = String::with_capacity(6);
            pair.push(chars[i]);
            pair.push(chars[i + 1]);
            if KHMER_COMPOUND_VOWELS.contains(&pair.as_str()) {
                units.push(pair);
                i += 2;
                continue;
            }
        }
        units.push(chars[i].to_string());
        i += 1;
    }
    units
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_compound_vowels() {
        assert_eq!(normalize_input("\u{17C1}\u{17B6}"), "\u{17C4}");
        assert_eq!(normalize_input("\u{17B6}\u{17C1}"), "\u{17C4}");
        assert_eq!(normalize_input("\u{17C1}\u{17B8}"), "\u{17BE}");
        assert_eq!(normalize_input("\u{17C6}\u{17BB}"), "\u{17BB}\u{17C6}");
        assert_eq!(normalize_input("\u{17C7}\u{17C4}"), "\u{17C4}\u{17C7}");
    }

    #[test]
    fn test_split_typing_units_preserves_khmer_compounds() {
        let sample = "\u{1780}\u{17BB}\u{17C6}\u{1791}\u{17C4}\u{17C7}";
        let units_nida = split_into_typing_units(sample, "nida");
        assert_eq!(units_nida, vec!["ក", "ុំ", "ទ", "ោះ"]);

        let units_en = split_into_typing_units(sample, "english");
        assert_eq!(units_en.len(), 6);
    }

    #[test]
    fn test_space_equivalence() {
        assert!(compare_typing_sequence("\u{200B}", " "));
        assert!(compare_typing_sequence("\u{17C1}\u{17B6}", "\u{17C4}"));
        assert!(!compare_typing_sequence("ក", "ខ"));
    }
}
