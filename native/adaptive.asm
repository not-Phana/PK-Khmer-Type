; =============================================================================
; native/adaptive.asm - Deterministic Mulberry32 PRNG & Adaptive Mastery Engine
; Matches js/adaptive.js, js/review.js, and crates/pk-khmer-core/src/adaptive.rs
; =============================================================================

BITS 64
DEFAULT REL

global mulberry32_step
global adaptive_eval_unit
global adaptive_state_name

; Mastery state codes
STATE_LOCKED         equ 0
STATE_ACTIVE         equ 1
STATE_STRONG         equ 2
STATE_NEEDS_PRACTICE equ 3
STATE_WEAK           equ 4

; Default AdaptiveConfig integer-scaled thresholds
CFG_TARGET_UNITS     equ 20
CFG_MIN_ATTEMPTS     equ 4
CFG_STRONG_PCT       equ 92
CFG_NEEDS_PCT        equ 80

; Drill weights scaled x10 (4.0->40, 3.5->35, 2.2->22, 1.0->10)
WEIGHT_WEAK_X10      equ 40
WEIGHT_NEW_X10       equ 35
WEIGHT_NEEDS_X10     equ 22
WEIGHT_STRONG_X10    equ 10

section .rodata
name_locked:         db "locked", 0
name_active:         db "active", 0
name_strong:         db "strong", 0
name_needs_practice: db "needs-practice", 0
name_weak:           db "weak", 0

section .text

; -----------------------------------------------------------------------------
; uint64_t mulberry32_step(uint32_t state [edi])
; Pure 32-bit register arithmetic matching JS Math.imul Mulberry32 bit-for-bit.
; Returns: eax = next_state (low 32 bits), edx = scrambled_output (also in rax[63:32])
; Note SysV ABI returns rax/rdx: rax[31:0]=next_state, rax[63:32]=out, edx=out
; -----------------------------------------------------------------------------
mulberry32_step:
    add     edi, 0x6D2B79F5         ; next_state = state + 0x6D2B79F5
    mov     ecx, edi                ; t = next_state
    mov     r8d, ecx
    shr     r8d, 15
    xor     ecx, r8d                ; t ^ (t >>> 15)
    mov     r8d, edi
    or      r8d, 1                  ; next_state | 1
    imul    ecx, r8d                ; t = imul(...)

    mov     r9d, ecx
    shr     r9d, 7
    xor     r9d, ecx                ; t ^ (t >>> 7)
    mov     r8d, ecx
    or      r8d, 61                 ; t | 61
    imul    r9d, r8d
    add     r9d, ecx
    xor     ecx, r9d                ; t ^= (t + imul(...))

    mov     edx, ecx
    shr     edx, 14
    xor     edx, ecx                ; out = t ^ (t >>> 14)

    mov     eax, edi                ; zero-extends eax into rax[31:0]
    mov     r8d, edx
    shl     r8, 32
    or      rax, r8                 ; pack [out:next_state] in rax, out also in edx
    ret

; -----------------------------------------------------------------------------
; const char *adaptive_state_name(uint32_t state_code [edi])
; -----------------------------------------------------------------------------
adaptive_state_name:
    cmp     edi, STATE_ACTIVE
    je      .active
    cmp     edi, STATE_STRONG
    je      .strong
    cmp     edi, STATE_NEEDS_PRACTICE
    je      .needs
    cmp     edi, STATE_WEAK
    je      .weak
    lea     rax, [name_locked]
    ret
.active:
    lea     rax, [name_active]
    ret
.strong:
    lea     rax, [name_strong]
    ret
.needs:
    lea     rax, [name_needs_practice]
    ret
.weak:
    lea     rax, [name_weak]
    ret

; -----------------------------------------------------------------------------
; void adaptive_eval_unit(uint32_t unlocked [edi],
;                         uint32_t is_newly_unlocked [esi],
;                         uint32_t attempts [edx],
;                         uint32_t correct [ecx],
;                         uint32_t avg_latency_ms [r8d],
;                         uint32_t layout_avg_latency_ms [r9d],
;                         uint32_t *out_4x_u32 [rsp+8 after call -> rbx?])
; Outputs 4 u32 values at [out_ptr]:
;   [0] = state (0..4)
;   [1] = accuracy_pct (0..100 rounded)
;   [2] = completion_pct (0..100 capped)
;   [3] = weight_x10 (0, 10, 22, 35, 40)
; Signature passes pointer to 4-u32 result struct via 7th stack arg [rsp+8]
; -----------------------------------------------------------------------------
adaptive_eval_unit:
    mov     r10, [rsp + 8]          ; out ptr (4 x u32)
    push    rbx
    push    r12

    test    edi, edi
    jnz     .is_unlocked
    mov     dword [r10 + 0], STATE_LOCKED
    mov     dword [r10 + 4], 0
    mov     dword [r10 + 8], 0
    mov     dword [r10 + 12], 0
    jmp     .done

.is_unlocked:
    mov     r11d, edx               ; attempts
    mov     ebx, ecx                ; correct
    mov     r12d, esi               ; is_newly_unlocked

    ; accuracy_pct = attempts > 0 ? round(correct * 100 / attempts) : 100
    test    r11d, r11d
    jnz     .calc_acc
    mov     eax, 100
    jmp     .acc_ready
.calc_acc:
    mov     eax, ebx
    imul    eax, eax, 100
    mov     ecx, r11d
    shr     ecx, 1
    add     eax, ecx                ; + attempts/2 for rounding
    xor     edx, edx
    div     r11d
    cmp     eax, 100
    jbe     .acc_ready
    mov     eax, 100
.acc_ready:
    mov     dword [r10 + 4], eax    ; out.accuracy_pct

    ; completion_pct = min(100, (correct * 100) / 20) = min(100, correct * 5)
    mov     ecx, ebx
    imul    ecx, ecx, 5
    cmp     ecx, 100
    jbe     .comp_ok
    mov     ecx, 100
.comp_ok:
    mov     dword [r10 + 8], ecx    ; out.completion_pct

    ; Classify state
    cmp     r11d, CFG_MIN_ATTEMPTS
    jb      .state_active
    cmp     eax, CFG_NEEDS_PCT
    jb      .state_weak
    cmp     eax, CFG_STRONG_PCT
    jb      .state_needs

    ; Latency ratio check: avg_latency_ms * 10 > layout_avg_latency_ms * 15 (1.5x)
    test    r9d, r9d
    jz      .state_strong
    imul    eax, r8d, 10
    imul    ecx, r9d, 15
    cmp     eax, ecx
    ja      .state_needs

.state_strong:
    mov     eax, STATE_STRONG
    mov     ecx, WEIGHT_STRONG_X10
    jmp     .apply_new_boost

.state_active:
    mov     eax, STATE_ACTIVE
    mov     ecx, WEIGHT_NEW_X10
    jmp     .apply_new_boost

.state_needs:
    mov     eax, STATE_NEEDS_PRACTICE
    mov     ecx, WEIGHT_NEEDS_X10
    jmp     .apply_new_boost

.state_weak:
    mov     eax, STATE_WEAK
    mov     ecx, WEIGHT_WEAK_X10

.apply_new_boost:
    test    r12d, r12d
    jz      .store_final
    cmp     ecx, WEIGHT_NEW_X10
    jae     .store_final
    mov     ecx, WEIGHT_NEW_X10

.store_final:
    mov     dword [r10 + 0], eax
    mov     dword [r10 + 12], ecx

.done:
    pop     r12
    pop     rbx
    ret

section .note.GNU-stack noalloc noexec nowrite progbits
