//! Zero-dependency JSON curriculum validator verifying all levels, lessons, and exercises.

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, PartialEq)]
pub enum JsonVal {
    Null,
    Bool(bool),
    Num(f64),
    Str(String),
    Arr(Vec<JsonVal>),
    Obj(HashMap<String, JsonVal>),
}

impl JsonVal {
    pub fn as_str(&self) -> Option<&str> {
        match self {
            JsonVal::Str(s) => Some(s.as_str()),
            _ => None,
        }
    }

    pub fn as_i64(&self) -> Option<i64> {
        match self {
            JsonVal::Num(n) => Some(*n as i64),
            _ => None,
        }
    }

    pub fn as_arr(&self) -> Option<&[JsonVal]> {
        match self {
            JsonVal::Arr(a) => Some(a.as_slice()),
            _ => None,
        }
    }

    pub fn as_obj(&self) -> Option<&HashMap<String, JsonVal>> {
        match self {
            JsonVal::Obj(o) => Some(o),
            _ => None,
        }
    }

    pub fn get(&self, key: &str) -> Option<&JsonVal> {
        self.as_obj()?.get(key)
    }
}

struct JsonParser<'a> {
    bytes: &'a [u8],
    pos: usize,
}

impl<'a> JsonParser<'a> {
    fn new(src: &'a str) -> Self {
        Self {
            bytes: src.as_bytes(),
            pos: 0,
        }
    }

    fn skip_ws(&mut self) {
        while self.pos < self.bytes.len() && self.bytes[self.pos].is_ascii_whitespace() {
            self.pos += 1;
        }
    }

    fn parse_val(&mut self) -> Result<JsonVal, String> {
        self.skip_ws();
        if self.pos >= self.bytes.len() {
            return Err("unexpected end of JSON".into());
        }
        match self.bytes[self.pos] {
            b'n' => {
                if self.bytes[self.pos..].starts_with(b"null") {
                    self.pos += 4;
                    Ok(JsonVal::Null)
                } else {
                    Err("invalid token starting with n".into())
                }
            }
            b't' => {
                if self.bytes[self.pos..].starts_with(b"true") {
                    self.pos += 4;
                    Ok(JsonVal::Bool(true))
                } else {
                    Err("invalid token starting with t".into())
                }
            }
            b'f' => {
                if self.bytes[self.pos..].starts_with(b"false") {
                    self.pos += 5;
                    Ok(JsonVal::Bool(false))
                } else {
                    Err("invalid token starting with f".into())
                }
            }
            b'"' => self.parse_str().map(JsonVal::Str),
            b'[' => self.parse_arr(),
            b'{' => self.parse_obj(),
            b'-' | b'0'..=b'9' => self.parse_num(),
            ch => Err(format!("unexpected byte {} at {}", ch as char, self.pos)),
        }
    }

    fn parse_str(&mut self) -> Result<String, String> {
        self.pos += 1; // skip opening '"'
        let mut out = String::new();
        while self.pos < self.bytes.len() {
            let b = self.bytes[self.pos];
            self.pos += 1;
            if b == b'"' {
                return Ok(out);
            }
            if b == b'\\' {
                if self.pos >= self.bytes.len() {
                    return Err("unterminated escape".into());
                }
                let esc = self.bytes[self.pos];
                self.pos += 1;
                match esc {
                    b'"' => out.push('"'),
                    b'\\' => out.push('\\'),
                    b'/' => out.push('/'),
                    b'b' => out.push('\u{0008}'),
                    b'f' => out.push('\u{000C}'),
                    b'n' => out.push('\n'),
                    b'r' => out.push('\r'),
                    b't' => out.push('\t'),
                    b'u' => {
                        let code = self.parse_hex4()?;
                        if (0xD800..=0xDBFF).contains(&code)
                            && self.pos + 6 <= self.bytes.len()
                            && &self.bytes[self.pos..self.pos + 2] == b"\\u"
                        {
                            self.pos += 2;
                            let low = self.parse_hex4()?;
                            let combined =
                                0x10000 + (((code as u32 - 0xD800) << 10) | (low as u32 - 0xDC00));
                            if let Some(ch) = char::from_u32(combined) {
                                out.push(ch);
                            }
                        } else if let Some(ch) = char::from_u32(code as u32) {
                            out.push(ch);
                        }
                    }
                    other => out.push(other as char),
                }
            } else if b < 0x80 {
                out.push(b as char);
            } else {
                // Decode multi-byte UTF-8 sequence directly from slice
                let start = self.pos - 1;
                while self.pos < self.bytes.len() && (self.bytes[self.pos] & 0xC0) == 0x80 {
                    self.pos += 1;
                }
                let s = std::str::from_utf8(&self.bytes[start..self.pos])
                    .map_err(|e| e.to_string())?;
                out.push_str(s);
            }
        }
        Err("unterminated string".into())
    }

    fn parse_hex4(&mut self) -> Result<u16, String> {
        if self.pos + 4 > self.bytes.len() {
            return Err("incomplete \\uXXXX escape".into());
        }
        let hex = std::str::from_utf8(&self.bytes[self.pos..self.pos + 4])
            .map_err(|e| e.to_string())?;
        self.pos += 4;
        u16::from_str_radix(hex, 16).map_err(|e| e.to_string())
    }

    fn parse_num(&mut self) -> Result<JsonVal, String> {
        let start = self.pos;
        if self.bytes[self.pos] == b'-' {
            self.pos += 1;
        }
        while self.pos < self.bytes.len()
            && (self.bytes[self.pos].is_ascii_digit()
                || matches!(self.bytes[self.pos], b'.' | b'e' | b'E' | b'+' | b'-'))
        {
            self.pos += 1;
        }
        let num_str = std::str::from_utf8(&self.bytes[start..self.pos])
            .map_err(|e| e.to_string())?;
        num_str
            .parse::<f64>()
            .map(JsonVal::Num)
            .map_err(|e| e.to_string())
    }

    fn parse_arr(&mut self) -> Result<JsonVal, String> {
        self.pos += 1; // '['
        let mut arr = Vec::new();
        self.skip_ws();
        if self.pos < self.bytes.len() && self.bytes[self.pos] == b']' {
            self.pos += 1;
            return Ok(JsonVal::Arr(arr));
        }
        loop {
            arr.push(self.parse_val()?);
            self.skip_ws();
            if self.pos >= self.bytes.len() {
                return Err("unterminated array".into());
            }
            if self.bytes[self.pos] == b']' {
                self.pos += 1;
                return Ok(JsonVal::Arr(arr));
            }
            if self.bytes[self.pos] != b',' {
                return Err(format!("expected ',' or ']' at {}", self.pos));
            }
            self.pos += 1;
        }
    }

    fn parse_obj(&mut self) -> Result<JsonVal, String> {
        self.pos += 1; // '{'
        let mut map = HashMap::new();
        self.skip_ws();
        if self.pos < self.bytes.len() && self.bytes[self.pos] == b'}' {
            self.pos += 1;
            return Ok(JsonVal::Obj(map));
        }
        loop {
            self.skip_ws();
            if self.pos >= self.bytes.len() || self.bytes[self.pos] != b'"' {
                return Err(format!("expected object key at {}", self.pos));
            }
            let key = self.parse_str()?;
            self.skip_ws();
            if self.pos >= self.bytes.len() || self.bytes[self.pos] != b':' {
                return Err(format!("expected ':' after key at {}", self.pos));
            }
            self.pos += 1;
            let val = self.parse_val()?;
            map.insert(key, val);
            self.skip_ws();
            if self.pos >= self.bytes.len() {
                return Err("unterminated object".into());
            }
            if self.bytes[self.pos] == b'}' {
                self.pos += 1;
                return Ok(JsonVal::Obj(map));
            }
            if self.bytes[self.pos] != b',' {
                return Err(format!("expected ',' or '}}' at {}", self.pos));
            }
            self.pos += 1;
        }
    }
}

pub fn parse_json(src: &str) -> Result<JsonVal, String> {
    let mut p = JsonParser::new(src);
    p.parse_val()
}

#[derive(Debug, Clone)]
pub struct CurriculumReport {
    pub layout: String,
    pub total_levels: usize,
    pub total_lessons: usize,
    pub total_exercises: usize,
    pub errors: Vec<String>,
}

/// Validate one layout curriculum from raw JSON strings (works in WASM, Tauri, and CLI).
pub fn validate_curriculum_json(
    layout_id: &str,
    levels_json: &str,
    lessons_json: &str,
    exercises_json: &str,
) -> Result<CurriculumReport, String> {
    let levels_root = parse_json(levels_json)?;
    let lessons_root = parse_json(lessons_json)?;
    let exercises_root = parse_json(exercises_json)?;

    let levels = levels_root
        .get("levels")
        .and_then(|v| v.as_arr())
        .ok_or("missing levels array")?;
    let lessons = lessons_root
        .get("lessons")
        .and_then(|v| v.as_arr())
        .ok_or("missing lessons array")?;
    let exercises = exercises_root
        .get("exercises")
        .and_then(|v| v.as_obj())
        .ok_or("missing exercises object")?;

    let mut errors = Vec::new();
    let mut level_ids = HashSet::new();

    for (idx, lvl) in levels.iter().enumerate() {
        let id = lvl.get("id").and_then(|v| v.as_str()).unwrap_or("");
        if id.is_empty() || !level_ids.insert(id.to_string()) {
            errors.push(format!("duplicate or empty level ID '{id}'"));
        }
        if let Some(num) = lvl.get("levelNumber").and_then(|v| v.as_i64()) {
            if num != idx as i64 {
                errors.push(format!("level '{id}' out-of-order levelNumber {num}"));
            }
        }
        if let Some(req) = lvl.get("unlockRequirements") {
            let expected_prev = if idx == 0 {
                None
            } else {
                levels[idx - 1].get("id").and_then(|v| v.as_str())
            };
            let actual_prev = req.get("previousLevel").and_then(|v| v.as_str());
            if actual_prev != expected_prev {
                errors.push(format!("level '{id}' previousLevel mismatch"));
            }
        }
        let has_lessons = lvl
            .get("lessons")
            .and_then(|v| v.as_arr())
            .map(|a| !a.is_empty())
            .unwrap_or(false);
        if !has_lessons {
            errors.push(format!("level '{id}' has no lessons"));
        }
    }

    let mut lesson_ids = HashSet::new();
    for (idx, lesson) in lessons.iter().enumerate() {
        let id = lesson.get("id").and_then(|v| v.as_str()).unwrap_or("");
        if id.is_empty() || !lesson_ids.insert(id.to_string()) {
            errors.push(format!("duplicate or empty lesson ID '{id}'"));
        }
        let lvl_ref = lesson.get("level").and_then(|v| v.as_str()).unwrap_or("");
        if !level_ids.contains(lvl_ref) {
            errors.push(format!("lesson '{id}' references missing level '{lvl_ref}'"));
        }
        if let Some(req) = lesson.get("unlockRequirements") {
            let expected_prev = if idx == 0 {
                None
            } else {
                lessons[idx - 1].get("id").and_then(|v| v.as_str())
            };
            let actual_prev = req.get("previousLesson").and_then(|v| v.as_str());
            if actual_prev != expected_prev {
                errors.push(format!("lesson '{id}' previousLesson mismatch"));
            }
        }

        let refs = lesson
            .get("exerciseRefs")
            .or_else(|| lesson.get("exercises"))
            .and_then(|v| v.as_arr());
        match refs {
            None | Some([]) => errors.push(format!("lesson '{id}' has no exercises")),
            Some(list) => {
                for r in list {
                    let eid = r.as_str().unwrap_or("");
                    match exercises.get(eid) {
                        None => errors.push(format!(
                            "lesson '{id}' references missing exercise '{eid}'"
                        )),
                        Some(ex) => {
                            let content_ok = match ex.get("content") {
                                Some(JsonVal::Str(s)) => !s.trim().is_empty(),
                                Some(JsonVal::Arr(a)) => !a.is_empty(),
                                _ => false,
                            };
                            if !content_ok {
                                errors.push(format!(
                                    "exercise '{eid}' in lesson '{id}' has empty content"
                                ));
                            }
                        }
                    }
                }
            }
        }
    }

    Ok(CurriculumReport {
        layout: layout_id.to_string(),
        total_levels: levels.len(),
        total_lessons: lessons.len(),
        total_exercises: exercises.len(),
        errors,
    })
}

/// Validate a curriculum directory on disk (used by CLI tests and Tauri desktop commands).
pub fn validate_curriculum_dir(root_dir: &Path, layout_id: &str) -> Result<CurriculumReport, String> {
    let base = root_dir.join("data").join("curriculum").join(layout_id);
    let levels = fs::read_to_string(base.join("levels.json")).map_err(|e| e.to_string())?;
    let lessons = fs::read_to_string(base.join("lessons.json")).map_err(|e| e.to_string())?;
    let exercises = fs::read_to_string(base.join("exercises.json")).map_err(|e| e.to_string())?;
    validate_curriculum_json(layout_id, &levels, &lessons, &exercises)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::path::PathBuf;

    #[test]
    fn test_all_curricula_integrity_via_rust() {
        let manifest = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
        let repo_root = manifest.parent().unwrap().parent().unwrap();

        let mut grand_total_lessons = 0usize;
        for layout in ["english", "nida", "standard"] {
            let report = validate_curriculum_dir(repo_root, layout)
                .unwrap_or_else(|e| panic!("failed to validate {layout}: {e}"));
            assert!(
                report.errors.is_empty(),
                "curriculum '{layout}' reported errors: {:?}",
                report.errors
            );
            assert!(report.total_lessons > 0, "{layout} should have lessons");
            grand_total_lessons += report.total_lessons;
        }
        assert_eq!(grand_total_lessons, 276, "expected 276 total lessons across all 3 tracks");
    }
}
