//! Bare-metal x86_64 inline assembly acceleration primitives for hot typing paths.
//!
//! Uses Rust's stable `core::arch::asm!` with register constraints so the compiler handles
//! Win64 vs System V ABI register preservation automatically. Non-x86_64 targets fall back
//! cleanly to identical scalar implementations.

/// Fast pass scanning UTF-8 bytes for Khmer lead byte (`0xE1`, shared by all U+1000..U+1FFF
/// including Khmer U+1780..U+17FF) or carriage return (`0x0D`), letting `normalize_input`
/// skip multi-pass string scans and allocations when no candidate bytes exist.
#[inline]
pub fn fast_needs_normalize(bytes: &[u8]) -> bool {
    if bytes.is_empty() {
        return false;
    }

    #[cfg(target_arch = "x86_64")]
    {
        let ptr = bytes.as_ptr();
        let rem = bytes.len();
        let mut found: u64 = 0;

        // SAFETY: `ptr` and `rem` remain strictly within `bytes` for the entire loop.
        // All registers are allocated via safe compiler constraints; no memory is written.
        unsafe {
            core::arch::asm!(
                "2:",
                "cmp {rem}, 8",
                "jb 3f",
                "mov {chunk}, qword ptr [{ptr}]",
                // SWAR check for byte 0xE1 in 8-byte lane:
                // ((v ^ 0xE1..E1) - 0x01..01) & ~(v ^ 0xE1..E1) & 0x80..80
                "mov {tmp}, {chunk}",
                "xor {tmp}, {mask_e1}",
                "mov {acc}, {tmp}",
                "sub {tmp}, {ones}",
                "not {acc}",
                "and {tmp}, {acc}",
                "test {tmp}, {highs}",
                "jnz 4f",
                // SWAR check for byte 0x0D ('\\r') in same 8-byte lane
                "mov {tmp}, {chunk}",
                "xor {tmp}, {mask_0d}",
                "mov {acc}, {tmp}",
                "sub {tmp}, {ones}",
                "not {acc}",
                "and {tmp}, {acc}",
                "test {tmp}, {highs}",
                "jnz 4f",
                "add {ptr}, 8",
                "sub {rem}, 8",
                "jmp 2b",
                "3:",
                "test {rem}, {rem}",
                "jz 5f",
                "movzx {chunk:e}, byte ptr [{ptr}]",
                "cmp {chunk:l}, 0xE1",
                "je 4f",
                "cmp {chunk:l}, 0x0D",
                "je 4f",
                "inc {ptr}",
                "dec {rem}",
                "jmp 3b",
                "4:",
                "mov {found}, 1",
                "5:",
                ptr = inout(reg) ptr => _,
                rem = inout(reg) rem => _,
                found = inout(reg) found,
                mask_e1 = in(reg) 0xE1E1_E1E1_E1E1_E1E1_u64,
                mask_0d = in(reg) 0x0D0D_0D0D_0D0D_0D0D_u64,
                ones = in(reg) 0x0101_0101_0101_0101_u64,
                highs = in(reg) 0x8080_8080_8080_8080_u64,
                chunk = out(reg) _,
                tmp = out(reg) _,
                acc = out(reg) _,
                options(readonly, nostack)
            );
        }
        return found != 0;
    }

    #[cfg(not(target_arch = "x86_64"))]
    {
        bytes.iter().any(|&b| b == 0xE1 || b == 0x0D)
    }
}

/// Bare-metal 8-byte chunked equality check for short and medium UTF-8 keystroke buffers.
#[inline]
pub fn fast_bytes_eq(a: &[u8], b: &[u8]) -> bool {
    let len = a.len();
    if len != b.len() {
        return false;
    }
    if len == 0 {
        return true;
    }

    #[cfg(target_arch = "x86_64")]
    {
        let p1 = a.as_ptr();
        let p2 = b.as_ptr();
        let rem = len;
        let mut equal: u64 = 1;

        // SAFETY: `p1` and `p2` are valid for `rem` readable bytes (`a.len() == b.len() == len`).
        unsafe {
            core::arch::asm!(
                "2:",
                "cmp {rem}, 8",
                "jb 3f",
                "mov {v1}, qword ptr [{p1}]",
                "mov {v2}, qword ptr [{p2}]",
                "cmp {v1}, {v2}",
                "jne 4f",
                "add {p1}, 8",
                "add {p2}, 8",
                "sub {rem}, 8",
                "jmp 2b",
                "3:",
                "test {rem}, {rem}",
                "jz 5f",
                "movzx {v1:e}, byte ptr [{p1}]",
                "movzx {v2:e}, byte ptr [{p2}]",
                "cmp {v1:l}, {v2:l}",
                "jne 4f",
                "inc {p1}",
                "inc {p2}",
                "dec {rem}",
                "jmp 3b",
                "4:",
                "xor {equal:e}, {equal:e}",
                "5:",
                p1 = inout(reg) p1 => _,
                p2 = inout(reg) p2 => _,
                rem = inout(reg) rem => _,
                equal = inout(reg) equal,
                v1 = out(reg) _,
                v2 = out(reg) _,
                options(readonly, nostack)
            );
        }
        return equal != 0;
    }

    #[cfg(not(target_arch = "x86_64"))]
    {
        a == b
    }
}

/// Computes next Mulberry32 PRNG state + scrambled u32 output in pure x86_64 register assembly.
#[inline]
pub fn fast_mulberry32_step(state: u32) -> (u32, u32) {
    #[cfg(target_arch = "x86_64")]
    {
        let mut next_state = state;
        let out: u32;
        // SAFETY: Pure register-only integer arithmetic, zero memory access or stack writes.
        unsafe {
            core::arch::asm!(
                "add {st:e}, 0x6D2B79F5",
                "mov {t:e}, {st:e}",
                "mov {u:e}, {t:e}",
                "shr {u:e}, 15",
                "xor {t:e}, {u:e}",
                "mov {u:e}, {st:e}",
                "or {u:e}, 1",
                "imul {t:e}, {u:e}",
                "mov {v:e}, {t:e}",
                "shr {v:e}, 7",
                "xor {v:e}, {t:e}",
                "mov {u:e}, {t:e}",
                "or {u:e}, 61",
                "imul {v:e}, {u:e}",
                "add {v:e}, {t:e}",
                "xor {t:e}, {v:e}",
                "mov {out:e}, {t:e}",
                "shr {out:e}, 14",
                "xor {out:e}, {t:e}",
                st = inout(reg) next_state,
                out = lateout(reg) out,
                t = out(reg) _,
                u = out(reg) _,
                v = out(reg) _,
                options(pure, nomem, nostack)
            );
        }
        return (next_state, out);
    }

    #[cfg(not(target_arch = "x86_64"))]
    {
        let next_state = state.wrapping_add(0x6D2B_79F5);
        let mut t = next_state;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        (next_state, t ^ (t >> 14))
    }
}

/// Computes WPM (`(correct_chars / 5) / (elapsed_ms / 60000)`) in register integer assembly,
/// rounded to nearest integer and clamped to `[0, 250]`.
#[inline]
pub fn fast_wpm_rounded(correct_chars: u32, elapsed_ms: u32) -> u32 {
    if correct_chars == 0 || elapsed_ms == 0 {
        return 0;
    }

    #[cfg(target_arch = "x86_64")]
    {
        let chars_u64 = correct_chars as u64;
        let ms_u64 = elapsed_ms as u64;
        let res: u64;
        // SAFETY: Pure integer multiplication/division with non-zero divisor (`ms_u64 > 0`).
        unsafe {
            core::arch::asm!(
                "imul {num}, {chars}, 12000",
                "mov {half}, {ms}",
                "shr {half}, 1",
                "add {num}, {half}",
                "xor edx, edx",
                "mov rax, {num}",
                "div {ms}",
                "cmp rax, 250",
                "jbe 2f",
                "mov rax, 250",
                "2:",
                chars = in(reg) chars_u64,
                ms = in(reg) ms_u64,
                num = out(reg) _,
                half = out(reg) _,
                out("rax") res,
                out("rdx") _,
                options(pure, nomem, nostack)
            );
        }
        return res as u32;
    }

    #[cfg(not(target_arch = "x86_64"))]
    {
        let num = (correct_chars as u64) * 12_000 + (elapsed_ms as u64) / 2;
        ((num / (elapsed_ms as u64)).min(250)) as u32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_fast_needs_normalize_matches_scalar() {
        let samples = [
            "",
            "hello world",
            "the quick brown fox jumps over 1234567890 lazy dogs",
            "line1\r\nline2",
            "\r",
            "abc\u{1780}",
            "01234567\u{17C1}\u{17B6}xyz",
            "0123456789abcdef0123456789abcdef",
            "0123456789abcdef0123456789abcdef\r",
        ];
        for s in samples {
            let b = s.as_bytes();
            let expected = b.iter().any(|&c| c == 0xE1 || c == 0x0D);
            assert_eq!(fast_needs_normalize(b), expected, "mismatch on {:?}", s);
        }
    }

    #[test]
    fn test_fast_bytes_eq_all_lengths_and_offsets() {
        let cases: [(&[u8], &[u8], bool); 7] = [
            (b"", b"", true),
            (b"a", b"a", true),
            (b"a", b"b", false),
            (b"01234567", b"01234567", true),
            (b"0123456789abcdef", b"0123456789abcdef", true),
            (b"0123456789abcdeg", b"0123456789abcdef", false),
            ("កុំពុង".as_bytes(), "កុំពុង".as_bytes(), true),
        ];
        for (a, b, expect) in cases {
            assert_eq!(fast_bytes_eq(a, b), expect);
        }
    }

    #[test]
    fn test_fast_mulberry32_matches_scalar_exact() {
        let mut s_asm = 0x1234_5678_u32;
        let mut s_ref = 0x1234_5678_u32;
        for _ in 0..256 {
            let (ns, out) = fast_mulberry32_step(s_asm);
            s_asm = ns;

            s_ref = s_ref.wrapping_add(0x6D2B_79F5);
            let mut t = s_ref;
            t = (t ^ (t >> 15)).wrapping_mul(t | 1);
            t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
            let ref_out = t ^ (t >> 14);
            assert_eq!(s_asm, s_ref);
            assert_eq!(out, ref_out);
        }
    }

    #[test]
    fn test_fast_wpm_rounded() {
        assert_eq!(fast_wpm_rounded(0, 10_000), 0);
        assert_eq!(fast_wpm_rounded(100, 0), 0);
        assert_eq!(fast_wpm_rounded(250, 60_000), 50);
        assert_eq!(fast_wpm_rounded(5_000, 1_000), 250);
    }
}
