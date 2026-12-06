; =============================================================================
; native/unicode.asm - Pure x86-64 Khmer Unicode Normalization & Unit Slicing
; Implements SWAR 0xE1/0x0D scan, canonical 2-part vowel/shifter normalization,
; whitespace equivalence, sequence compare, and atomic compound unit slicing.
; =============================================================================

BITS 64
DEFAULT REL

extern bytes_eq_fast
extern str_eq

global khmer_needs_normalize
global khmer_normalize
global is_space_equivalent
global compare_typing_sequence
global split_into_typing_units

section .rodata
    align 8
mask_e1:    dq 0xE1E1E1E1E1E1E1E1
mask_0d:    dq 0x0D0D0D0D0D0D0D0D
mask_01:    dq 0x0101010101010101
mask_80:    dq 0x8080808080808080

str_nida:   db "nida", 0
str_std:    db "standard", 0

; Pairs matched by khmer_normalize (each rule: 6-byte src, 3-byte dst + pad, dst_len)
; Matching crates/pk-khmer-core/src/unicode.rs lines 28-36
norm_rules_6_to_3:
    ; \u17C1\u17B6 -> \u17C4 (E1 9F 81 E1 9E B6 -> E1 9F 84)
    db 0xE1, 0x9F, 0x81, 0xE1, 0x9E, 0xB6,  0xE1, 0x9F, 0x84
    ; \u17B6\u17C1 -> \u17C4 (E1 9E B6 E1 9F 81 -> E1 9F 84)
    db 0xE1, 0x9E, 0xB6, 0xE1, 0x9F, 0x81,  0xE1, 0x9F, 0x84
    ; \u17C1\u17B8 -> \u17BE (E1 9F 81 E1 9E B8 -> E1 9E BE)
    db 0xE1, 0x9F, 0x81, 0xE1, 0x9E, 0xB8,  0xE1, 0x9E, 0xBE
    ; \u17B8\u17C1 -> \u17BE (E1 9E B8 E1 9F 81 -> E1 9E BE)
    db 0xE1, 0x9E, 0xB8, 0xE1, 0x9F, 0x81,  0xE1, 0x9E, 0xBE
NORM_6_TO_3_COUNT equ 4

norm_rules_6_to_6:
    ; \u17C6\u17BB -> \u17BB\u17C6
    db 0xE1, 0x9F, 0x86, 0xE1, 0x9E, 0xBB,  0xE1, 0x9E, 0xBB, 0xE1, 0x9F, 0x86
    ; \u17C6\u17B6 -> \u17B6\u17C6
    db 0xE1, 0x9F, 0x86, 0xE1, 0x9E, 0xB6,  0xE1, 0x9E, 0xB6, 0xE1, 0x9F, 0x86
    ; \u17C7\u17BB -> \u17BB\u17C7
    db 0xE1, 0x9F, 0x87, 0xE1, 0x9E, 0xBB,  0xE1, 0x9E, 0xBB, 0xE1, 0x9F, 0x87
    ; \u17C7\u17C1 -> \u17C1\u17C7
    db 0xE1, 0x9F, 0x87, 0xE1, 0x9F, 0x81,  0xE1, 0x9F, 0x81, 0xE1, 0x9F, 0x87
    ; \u17C7\u17C4 -> \u17C4\u17C7
    db 0xE1, 0x9F, 0x87, 0xE1, 0x9F, 0x84,  0xE1, 0x9F, 0x84, 0xE1, 0x9F, 0x87
NORM_6_TO_6_COUNT equ 5

; 5 atomic Khmer compound vowels preserved on nida/standard layouts (6 UTF-8 bytes each)
khmer_compounds:
    db 0xE1, 0x9E, 0xBB, 0xE1, 0x9F, 0x86   ; \u17BB\u17C6
    db 0xE1, 0x9E, 0xBB, 0xE1, 0x9F, 0x87   ; \u17BB\u17C7
    db 0xE1, 0x9E, 0xB6, 0xE1, 0x9F, 0x86   ; \u17B6\u17C6
    db 0xE1, 0x9F, 0x81, 0xE1, 0x9F, 0x87   ; \u17C1\u17C7
    db 0xE1, 0x9F, 0x84, 0xE1, 0x9F, 0x87   ; \u17C4\u17C7
KHMER_COMPOUND_COUNT equ 5

section .bss
    align 16
cmp_norm_a:     resb 256
cmp_norm_b:     resb 256

section .text

; -----------------------------------------------------------------------------
; int khmer_needs_normalize(const u8 *buf [rdi], size_t len [rsi])
; 8-byte SWAR scan checking for byte 0xE1 (Khmer lead byte) or 0x0D ('\r').
; Returns 1 if scan detects either byte, 0 otherwise.
; -----------------------------------------------------------------------------
khmer_needs_normalize:
    test    rsi, rsi
    jz      .not_found
    mov     r8, [mask_e1]
    mov     r9, [mask_0d]
    mov     r10, [mask_01]
    mov     r11, [mask_80]
.qword_loop:
    cmp     rsi, 8
    jb      .tail_loop
    mov     rax, qword [rdi]

    ; ((v ^ 0xE1..) - 0x01..) & ~(v ^ 0xE1..) & 0x80..
    mov     rcx, rax
    xor     rcx, r8
    mov     rdx, rcx
    sub     rcx, r10
    not     rdx
    and     rcx, rdx
    test    rcx, r11
    jnz     .found

    ; ((v ^ 0x0D..) - 0x01..) & ~(v ^ 0x0D..) & 0x80..
    mov     rcx, rax
    xor     rcx, r9
    mov     rdx, rcx
    sub     rcx, r10
    not     rdx
    and     rcx, rdx
    test    rcx, r11
    jnz     .found

    add     rdi, 8
    sub     rsi, 8
    jmp     .qword_loop
.tail_loop:
    test    rsi, rsi
    jz      .not_found
    mov     al, byte [rdi]
    cmp     al, 0xE1
    je      .found
    cmp     al, 0x0D
    je      .found
    inc     rdi
    dec     rsi
    jmp     .tail_loop
.found:
    mov     eax, 1
    ret
.not_found:
    xor     eax, eax
    ret

; -----------------------------------------------------------------------------
; size_t khmer_normalize(const u8 *src [rdi], size_t src_len [rsi],
;                        u8 *dst [rdx], size_t dst_cap [rcx])
; Returns bytes written into dst. Safe even when fast-path needs no changes.
; -----------------------------------------------------------------------------
khmer_normalize:
    push    rbx
    push    r12
    push    r13
    push    r14
    push    r15

    mov     r12, rdi                ; src
    mov     r13, rsi                ; src_len
    mov     r14, rdx                ; dst
    mov     r15, rcx                ; dst_cap

    test    r13, r13
    jz      .done_zero

    ; Fast SWAR skip if no 0xE1 or 0x0D bytes exist
    mov     rdi, r12
    mov     rsi, r13
    call    khmer_needs_normalize
    test    eax, eax
    jnz     .run_pass

    ; Copy raw bytes up to min(src_len, dst_cap)
    mov     rbx, r13
    cmp     rbx, r15
    jbe     .raw_copy
    mov     rbx, r15
.raw_copy:
    xor     rax, rax
.raw_loop:
    cmp     rax, rbx
    jae     .finish
    mov     cl, byte [r12 + rax]
    mov     byte [r14 + rax], cl
    inc     rax
    jmp     .raw_loop

.run_pass:
    xor     r8, r8                  ; si = src index
    xor     r9, r9                  ; di = dst index

.scan_loop:
    cmp     r8, r13
    jae     .scan_done

    ; Remaining source bytes = r10
    mov     r10, r13
    sub     r10, r8

    ; Check "\r\n" -> "\n"
    cmp     r10, 2
    jb      .check_6byte
    cmp     word [r12 + r8], 0x0A0D ; little-endian: byte 0 = 0x0D, byte 1 = 0x0A
    jne     .check_6byte
    cmp     r9, r15
    jae     .scan_done
    mov     byte [r14 + r9], 10
    add     r8, 2
    inc     r9
    jmp     .scan_loop

.check_6byte:
    cmp     r10, 6
    jb      .copy_byte

    ; Load 6-byte window from src[r8] (dword + word check)
    mov     eax, dword [r12 + r8]
    mov     bx, word [r12 + r8 + 4]

    ; Search 6->3 table
    lea     r11, [norm_rules_6_to_3]
    mov     ecx, NORM_6_TO_3_COUNT
.r63_loop:
    cmp     eax, dword [r11]
    jne     .r63_next
    cmp     bx, word [r11 + 4]
    jne     .r63_next
    ; Match: write 3 bytes from r11+6
    mov     rdi, r9
    add     rdi, 3
    cmp     rdi, r15
    ja      .scan_done
    mov     dx, word [r11 + 6]
    mov     word [r14 + r9], dx
    mov     dl, byte [r11 + 8]
    mov     byte [r14 + r9 + 2], dl
    add     r8, 6
    add     r9, 3
    jmp     .scan_loop
.r63_next:
    add     r11, 9
    dec     ecx
    jnz     .r63_loop

    ; Search 6->6 table
    lea     r11, [norm_rules_6_to_6]
    mov     ecx, NORM_6_TO_6_COUNT
.r66_loop:
    cmp     eax, dword [r11]
    jne     .r66_next
    cmp     bx, word [r11 + 4]
    jne     .r66_next
    ; Match: write 6 bytes from r11+6
    mov     rdi, r9
    add     rdi, 6
    cmp     rdi, r15
    ja      .scan_done
    mov     edx, dword [r11 + 6]
    mov     dword [r14 + r9], edx
    mov     dx, word [r11 + 10]
    mov     word [r14 + r9 + 4], dx
    add     r8, 6
    add     r9, 6
    jmp     .scan_loop
.r66_next:
    add     r11, 12
    dec     ecx
    jnz     .r66_loop

.copy_byte:
    cmp     r9, r15
    jae     .scan_done
    mov     al, byte [r12 + r8]
    mov     byte [r14 + r9], al
    inc     r8
    inc     r9
    jmp     .scan_loop

.scan_done:
    mov     rax, r9
    jmp     .finish
.done_zero:
    xor     eax, eax
.finish:
    pop     r15
    pop     r14
    pop     r13
    pop     r12
    pop     rbx
    ret

; -----------------------------------------------------------------------------
; static int is_space_token(const u8 *s [rdi], size_t len [rsi])
; Matches " ", "\n", "\r", NBSP (C2 A0), ZWSP (E2 80 8B).
; -----------------------------------------------------------------------------
is_space_token:
    cmp     rsi, 1
    jne     .check2
    mov     al, byte [rdi]
    cmp     al, ' '
    je      .yes
    cmp     al, 10
    je      .yes
    cmp     al, 13
    je      .yes
    jmp     .no
.check2:
    cmp     rsi, 2
    jne     .check3
    cmp     word [rdi], 0xA0C2      ; C2 A0 little-endian
    je      .yes
    jmp     .no
.check3:
    cmp     rsi, 3
    jne     .no
    cmp     byte [rdi], 0xE2
    jne     .no
    cmp     word [rdi + 1], 0x8B80  ; 80 8B little-endian
    je      .yes
.no:
    xor     eax, eax
    ret
.yes:
    mov     eax, 1
    ret

; -----------------------------------------------------------------------------
; int is_space_equivalent(const u8 *a [rdi], size_t alen [rsi],
;                         const u8 *b [rdx], size_t blen [rcx])
; -----------------------------------------------------------------------------
is_space_equivalent:
    push    rdx
    push    rcx
    call    is_space_token
    pop     rcx
    pop     rdx
    test    eax, eax
    jz      .no
    mov     rdi, rdx
    mov     rsi, rcx
    call    is_space_token
    ret
.no:
    xor     eax, eax
    ret

; -----------------------------------------------------------------------------
; int compare_typing_sequence(const u8 *prod [rdi], size_t plen [rsi],
;                             const u8 *exp  [rdx], size_t elen [rcx])
; Fast qword equality -> normalize both -> byte equality or space equivalence.
; -----------------------------------------------------------------------------
compare_typing_sequence:
    push    rbx
    push    r12
    push    r13
    push    r14
    push    r15

    mov     r12, rdi
    mov     r13, rsi
    mov     r14, rdx
    mov     r15, rcx

    ; Direct fast equality check first
    call    bytes_eq_fast
    test    eax, eax
    jnz     .match

    test    r13, r13
    jz      .miss
    test    r15, r15
    jz      .miss

    ; Normalize produced into cmp_norm_a (max 255)
    mov     rdi, r12
    mov     rsi, r13
    lea     rdx, [cmp_norm_a]
    mov     rcx, 255
    call    khmer_normalize
    mov     rbx, rax                ; norm_a_len

    ; Normalize expected into cmp_norm_b (max 255)
    mov     rdi, r14
    mov     rsi, r15
    lea     rdx, [cmp_norm_b]
    mov     rcx, 255
    call    khmer_normalize
    mov     r12, rax                ; norm_b_len

    ; Normalized byte equality
    lea     rdi, [cmp_norm_a]
    mov     rsi, rbx
    lea     rdx, [cmp_norm_b]
    mov     rcx, r12
    call    bytes_eq_fast
    test    eax, eax
    jnz     .match

    ; Whitespace equivalence check
    lea     rdi, [cmp_norm_a]
    mov     rsi, rbx
    lea     rdx, [cmp_norm_b]
    mov     rcx, r12
    call    is_space_equivalent
    test    eax, eax
    jnz     .match

.miss:
    xor     eax, eax
    jmp     .done
.match:
    mov     eax, 1
.done:
    pop     r15
    pop     r14
    pop     r13
    pop     r12
    pop     rbx
    ret

; -----------------------------------------------------------------------------
; static size_t utf8_cp_len(u8 first_byte [dil], size_t remaining [rsi])
; -----------------------------------------------------------------------------
utf8_cp_len:
    mov     al, dil
    cmp     al, 0x80
    jb      .len1
    and     al, 0xE0
    cmp     al, 0xC0
    je      .len2
    mov     al, dil
    and     al, 0xF0
    cmp     al, 0xE0
    je      .len3
    mov     al, dil
    and     al, 0xF8
    cmp     al, 0xF0
    je      .len4
.len1:
    mov     eax, 1
    ret
.len2:
    mov     eax, 2
    cmp     rsi, 2
    jae     .ok2
    mov     rax, rsi
.ok2:
    ret
.len3:
    mov     eax, 3
    cmp     rsi, 3
    jae     .ok3
    mov     rax, rsi
.ok3:
    ret
.len4:
    mov     eax, 4
    cmp     rsi, 4
    jae     .ok4
    mov     rax, rsi
.ok4:
    ret

; -----------------------------------------------------------------------------
; size_t split_into_typing_units(const u8 *norm_buf [rdi], size_t norm_len [rsi],
;                                const char *layout_id [rdx],
;                                u32 *out_offsets [rcx], u8 *out_lens [r8],
;                                size_t max_units [r9])
; Splits pre-normalized UTF-8 into typing units.
; Returns number of units populated in out_offsets/out_lens.
; -----------------------------------------------------------------------------
split_into_typing_units:
    push    rbx
    push    r12
    push    r13
    push    r14
    push    r15
    push    rbp

    mov     r12, rdi                ; norm_buf
    mov     r13, rsi                ; norm_len
    mov     r14, rcx                ; out_offsets
    mov     r15, r8                 ; out_lens
    mov     rbp, r9                 ; max_units

    ; Determine is_khmer_layout ("nida" or "standard")
    mov     rbx, rdx
    mov     rdi, rbx
    lea     rsi, [str_nida]
    call    str_eq
    test    eax, eax
    jnz     .khmer_yes
    mov     rdi, rbx
    lea     rsi, [str_std]
    call    str_eq
    mov     ebx, eax
    jmp     .start_scan
.khmer_yes:
    mov     ebx, 1

.start_scan:
    xor     r8, r8                  ; byte index i
    xor     r9, r9                  ; unit count

.unit_loop:
    cmp     r8, r13
    jae     .done
    cmp     r9, rbp
    jae     .done

    mov     rsi, r13
    sub     rsi, r8                 ; rem bytes

    ; Check 6-byte Khmer compound pair if khmer layout and rem >= 6
    test    ebx, ebx
    jz      .single_cp
    cmp     rsi, 6
    jb      .single_cp

    mov     eax, dword [r12 + r8]
    mov     dx, word [r12 + r8 + 4]
    lea     r10, [khmer_compounds]
    mov     ecx, KHMER_COMPOUND_COUNT
.cmp_loop:
    cmp     eax, dword [r10]
    jne     .cmp_next
    cmp     dx, word [r10 + 4]
    jne     .cmp_next
    ; Found 6-byte compound unit
    mov     dword [r14 + r9*4], r8d
    mov     byte [r15 + r9], 6
    add     r8, 6
    inc     r9
    jmp     .unit_loop
.cmp_next:
    add     r10, 6
    dec     ecx
    jnz     .cmp_loop

.single_cp:
    movzx   edi, byte [r12 + r8]
    ; rsi already holds remaining bytes
    call    utf8_cp_len
    test    rax, rax
    jz      .done
    mov     dword [r14 + r9*4], r8d
    mov     byte [r15 + r9], al
    add     r8, rax
    inc     r9
    jmp     .unit_loop

.done:
    mov     rax, r9
    pop     rbp
    pop     r15
    pop     r14
    pop     r13
    pop     r12
    pop     rbx
    ret

section .note.GNU-stack noalloc noexec nowrite progbits
