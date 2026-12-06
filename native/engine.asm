; =============================================================================
; native/engine.asm - Pure x86-64 Typing Session State Machine
; Cursor tracking, compound unit stepping, backspace rollback, WPM & accuracy.
; =============================================================================

BITS 64
DEFAULT REL

extern khmer_normalize
extern split_into_typing_units
extern compare_typing_sequence

global session_init
global session_total_units
global session_cursor
global session_current_unit
global session_is_completed
global session_process_input
global session_backspace
global session_calc_wpm
global session_calc_accuracy
global session_get_stats

MAX_SESSION_BYTES equ 4096
MAX_SESSION_UNITS equ 1024

OUTCOME_ALREADY_FINISHED equ 0
OUTCOME_MATCHED          equ 1
OUTCOME_MISSED           equ 2

section .bss
    align 16
sess_norm_buf:      resb MAX_SESSION_BYTES
sess_norm_len:      resq 1
sess_unit_offsets:  resd MAX_SESSION_UNITS
sess_unit_lens:     resb MAX_SESSION_UNITS
sess_total:         resq 1
sess_cursor:        resq 1
sess_correct:       resd 1
sess_mistakes:      resd 1
sess_fixes:         resd 1
sess_streak:        resd 1
sess_best_streak:   resd 1

section .text

; -----------------------------------------------------------------------------
; size_t session_init(const u8 *prompt [rdi], size_t prompt_len [rsi],
;                     const char *layout_id [rdx])
; Normalizes prompt, splits into typing units, resets counters, returns total units.
; -----------------------------------------------------------------------------
session_init:
    push    rbx
    mov     rbx, rdx                ; save layout_id

    ; Reset session state counters
    mov     qword [sess_total], 0
    mov     qword [sess_cursor], 0
    mov     dword [sess_correct], 0
    mov     dword [sess_mistakes], 0
    mov     dword [sess_fixes], 0
    mov     dword [sess_streak], 0
    mov     dword [sess_best_streak], 0

    lea     rdx, [sess_norm_buf]
    mov     rcx, MAX_SESSION_BYTES
    call    khmer_normalize
    mov     [sess_norm_len], rax

    lea     rdi, [sess_norm_buf]
    mov     rsi, rax
    mov     rdx, rbx                ; layout_id
    lea     rcx, [sess_unit_offsets]
    lea     r8, [sess_unit_lens]
    mov     r9, MAX_SESSION_UNITS
    call    split_into_typing_units
    mov     [sess_total], rax

    pop     rbx
    ret

; size_t session_total_units(void)
session_total_units:
    mov     rax, [sess_total]
    ret

; size_t session_cursor(void)
session_cursor:
    mov     rax, [sess_cursor]
    ret

; -----------------------------------------------------------------------------
; int session_current_unit(const u8 **out_ptr [rdi], size_t *out_len [rsi])
; Returns 1 if unit available at cursor, 0 if finished/empty.
; -----------------------------------------------------------------------------
session_current_unit:
    mov     rax, [sess_cursor]
    cmp     rax, [sess_total]
    jae     .none
    lea     rcx, [sess_unit_offsets]
    mov     edx, dword [rcx + rax*4]
    lea     r8, [sess_norm_buf]
    add     r8, rdx
    mov     [rdi], r8
    lea     rcx, [sess_unit_lens]
    movzx   edx, byte [rcx + rax]
    mov     [rsi], rdx
    mov     eax, 1
    ret
.none:
    xor     eax, eax
    ret

; int session_is_completed(void)
session_is_completed:
    mov     rax, [sess_total]
    test    rax, rax
    jz      .no
    cmp     qword [sess_cursor], rax
    jb      .no
    mov     eax, 1
    ret
.no:
    xor     eax, eax
    ret

; -----------------------------------------------------------------------------
; int session_process_input(const u8 *produced [rdi], size_t len [rsi])
; Returns OUTCOME_MATCHED (1), OUTCOME_MISSED (2), or OUTCOME_ALREADY_FINISHED (0).
; -----------------------------------------------------------------------------
session_process_input:
    mov     rax, [sess_cursor]
    cmp     rax, [sess_total]
    jae     .finished

    ; Expected slice ptr/len
    lea     rcx, [sess_unit_offsets]
    mov     r8d, dword [rcx + rax*4]
    lea     rdx, [sess_norm_buf]
    add     rdx, r8                 ; exp_ptr
    lea     r9, [sess_unit_lens]
    movzx   ecx, byte [r9 + rax]    ; exp_len

    call    compare_typing_sequence
    test    eax, eax
    jz      .missed

    ; Matched: advance cursor, increment correct and streak
    inc     qword [sess_cursor]
    inc     dword [sess_correct]
    mov     eax, dword [sess_streak]
    inc     eax
    mov     dword [sess_streak], eax
    cmp     eax, dword [sess_best_streak]
    jbe     .ret_match
    mov     dword [sess_best_streak], eax
.ret_match:
    mov     eax, OUTCOME_MATCHED
    ret

.missed:
    inc     dword [sess_mistakes]
    mov     dword [sess_streak], 0
    mov     eax, OUTCOME_MISSED
    ret

.finished:
    mov     eax, OUTCOME_ALREADY_FINISHED
    ret

; -----------------------------------------------------------------------------
; int session_backspace(void) -> 1 if cursor rolled back, 0 if already at 0
; -----------------------------------------------------------------------------
session_backspace:
    mov     rax, [sess_cursor]
    test    rax, rax
    jz      .no
    dec     rax
    mov     [sess_cursor], rax
    inc     dword [sess_fixes]
    mov     eax, 1
    ret
.no:
    xor     eax, eax
    ret

; -----------------------------------------------------------------------------
; uint64_t session_calc_wpm(uint64_t correct_chars [rdi], uint64_t elapsed_ms [rsi])
; WPM = round((correct * 12000) / elapsed_ms), matching fast_wpm_rounded.
; -----------------------------------------------------------------------------
session_calc_wpm:
    test    rdi, rdi
    jz      .zero
    test    rsi, rsi
    jz      .zero
    mov     rax, rdi
    mov     rcx, 12000
    mul     rcx                     ; rdx:rax = correct * 12000
    mov     rcx, rsi
    shr     rcx, 1                  ; elapsed_ms / 2 rounding bias
    add     rax, rcx
    adc     rdx, 0
    div     rsi
    ret
.zero:
    xor     eax, eax
    ret

; -----------------------------------------------------------------------------
; uint32_t session_calc_accuracy(uint32_t correct [edi], uint32_t mistakes [esi])
; -----------------------------------------------------------------------------
session_calc_accuracy:
    mov     ecx, edi
    add     ecx, esi
    test    ecx, ecx
    jz      .full
    mov     eax, edi
    imul    eax, eax, 100
    mov     r8d, ecx
    shr     r8d, 1
    add     eax, r8d
    xor     edx, edx
    div     ecx
    cmp     eax, 100
    jbe     .ret_ok
.full:
    mov     eax, 100
.ret_ok:
    ret

; -----------------------------------------------------------------------------
; void session_get_stats(uint32_t *out_5x_u32 [rdi])
; Writes: [0]=correct, [1]=mistakes, [2]=fixes, [3]=streak, [4]=best_streak
; -----------------------------------------------------------------------------
session_get_stats:
    mov     eax, [sess_correct]
    mov     [rdi + 0], eax
    mov     eax, [sess_mistakes]
    mov     [rdi + 4], eax
    mov     eax, [sess_fixes]
    mov     [rdi + 8], eax
    mov     eax, [sess_streak]
    mov     [rdi + 12], eax
    mov     eax, [sess_best_streak]
    mov     [rdi + 16], eax
    ret

section .note.GNU-stack noalloc noexec nowrite progbits
