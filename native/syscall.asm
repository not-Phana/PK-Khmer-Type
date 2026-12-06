; =============================================================================
; native/syscall.asm - Linux x86-64 Kernel Syscall & Utility Primitives
; Zero libc dependencies. System V AMD64 ABI for internal calls.
; =============================================================================

BITS 64
DEFAULT REL

SYS_READ          equ 0
SYS_WRITE         equ 1
SYS_EXIT          equ 60
SYS_CLOCK_GETTIME equ 228

CLOCK_MONOTONIC   equ 1

global sys_read_fd
global sys_write_fd
global sys_exit_code
global sys_clock_ms
global str_len
global str_eq
global bytes_eq_fast
global write_cstr
global write_u64
global write_hex32
global parse_u64
global parse_hex_u32

section .rodata
hex_digits: db "0123456789abcdef"

section .bss
    align 16
num_scratch:    resb 32
timespec_buf:   resq 2

section .text

; ssize_t sys_read_fd(int fd [rdi], void *buf [rsi], size_t count [rdx])
sys_read_fd:
    mov     rax, SYS_READ
    syscall
    ret

; ssize_t sys_write_fd(int fd [rdi], const void *buf [rsi], size_t count [rdx])
sys_write_fd:
    mov     rax, SYS_WRITE
    syscall
    ret

; void sys_exit_code(int status [rdi])
sys_exit_code:
    mov     rax, SYS_EXIT
    syscall

; uint64_t sys_clock_ms(void)
; Reads CLOCK_MONOTONIC via Linux syscall 228 and converts to milliseconds.
sys_clock_ms:
    mov     rax, SYS_CLOCK_GETTIME
    mov     rdi, CLOCK_MONOTONIC
    lea     rsi, [timespec_buf]
    syscall
    test    rax, rax
    jl      .err
    mov     rax, [timespec_buf]         ; tv_sec
    imul    rax, rax, 1000
    mov     rcx, [timespec_buf + 8]     ; tv_nsec
    xor     rdx, rdx
    push    rbx
    mov     rbx, 1000000
    push    rax
    mov     rax, rcx
    div     rbx
    pop     rcx
    add     rax, rcx
    pop     rbx
    ret
.err:
    xor     eax, eax
    ret

; size_t str_len(const char *s [rdi])
str_len:
    xor     rax, rax
.loop:
    cmp     byte [rdi + rax], 0
    je      .done
    inc     rax
    jmp     .loop
.done:
    ret

; int str_eq(const char *a [rdi], const char *b [rsi]) -> 1 if equal, else 0
str_eq:
.loop:
    mov     al, byte [rdi]
    mov     dl, byte [rsi]
    cmp     al, dl
    jne     .neq
    test    al, al
    jz      .eq
    inc     rdi
    inc     rsi
    jmp     .loop
.eq:
    mov     eax, 1
    ret
.neq:
    xor     eax, eax
    ret

; int bytes_eq_fast(const u8 *a [rdi], size_t alen [rsi], const u8 *b [rdx], size_t blen [rcx])
; 8-byte chunked qword comparison + byte tail.
bytes_eq_fast:
    cmp     rsi, rcx
    jne     .neq
    test    rsi, rsi
    jz      .eq
.qword_loop:
    cmp     rsi, 8
    jb      .byte_loop
    mov     rax, qword [rdi]
    mov     r8, qword [rdx]
    cmp     rax, r8
    jne     .neq
    add     rdi, 8
    add     rdx, 8
    sub     rsi, 8
    jmp     .qword_loop
.byte_loop:
    test    rsi, rsi
    jz      .eq
    mov     al, byte [rdi]
    cmp     al, byte [rdx]
    jne     .neq
    inc     rdi
    inc     rdx
    dec     rsi
    jmp     .byte_loop
.eq:
    mov     eax, 1
    ret
.neq:
    xor     eax, eax
    ret

; void write_cstr(int fd [rdi], const char *s [rsi])
write_cstr:
    push    rbx
    push    r12
    mov     rbx, rdi
    mov     r12, rsi
    mov     rdi, rsi
    call    str_len
    test    rax, rax
    jz      .done
    mov     rdi, rbx
    mov     rsi, r12
    mov     rdx, rax
    call    sys_write_fd
.done:
    pop     r12
    pop     rbx
    ret

; void write_u64(int fd [rdi], uint64_t val [rsi])
write_u64:
    push    rbx
    mov     rbx, rdi
    mov     rax, rsi
    lea     rcx, [num_scratch + 31]
    mov     rsi, rcx
    mov     r8, 10
    test    rax, rax
    jnz     .digits
    dec     rsi
    mov     byte [rsi], '0'
    jmp     .emit
.digits:
    xor     rdx, rdx
    div     r8
    add     dl, '0'
    dec     rsi
    mov     byte [rsi], dl
    test    rax, rax
    jnz     .digits
.emit:
    mov     rdx, rcx
    sub     rdx, rsi
    mov     rdi, rbx
    call    sys_write_fd
    pop     rbx
    ret

; void write_hex32(int fd [rdi], uint32_t val [esi]) -> prints 8 hex chars
write_hex32:
    push    rbx
    mov     rbx, rdi
    lea     r8, [hex_digits]
    lea     r9, [num_scratch]
    mov     ecx, 8
    mov     eax, esi
.loop:
    rol     eax, 4
    mov     edx, eax
    and     edx, 0x0F
    mov     dl, byte [r8 + rdx]
    mov     byte [r9], dl
    inc     r9
    dec     ecx
    jnz     .loop
    mov     rdi, rbx
    lea     rsi, [num_scratch]
    mov     rdx, 8
    call    sys_write_fd
    pop     rbx
    ret

; uint64_t parse_u64(const char *s [rdi]) -> value in rax, rdx=1 if valid else 0
parse_u64:
    xor     rax, rax
    xor     edx, edx
    mov     cl, byte [rdi]
    test    cl, cl
    jz      .done
.loop:
    movzx   ecx, byte [rdi]
    test    ecx, ecx
    jz      .ok
    sub     ecx, '0'
    cmp     ecx, 9
    ja      .bad
    imul    rax, rax, 10
    add     rax, rcx
    inc     rdi
    jmp     .loop
.ok:
    mov     edx, 1
.done:
    ret
.bad:
    xor     eax, eax
    xor     edx, edx
    ret

; uint32_t parse_hex_u32(const char *s [rdi]) -> supports optional 0x prefix
parse_hex_u32:
    xor     eax, eax
    xor     edx, edx
    cmp     byte [rdi], '0'
    jne     .loop
    mov     cl, byte [rdi + 1]
    cmp     cl, 'x'
    je      .skip_prefix
    cmp     cl, 'X'
    jne     .loop
.skip_prefix:
    add     rdi, 2
.loop:
    movzx   ecx, byte [rdi]
    test    ecx, ecx
    jz      .ok
    cmp     ecx, '0'
    jb      .bad
    cmp     ecx, '9'
    jbe     .digit
    or      ecx, 0x20               ; lowercase ASCII letter
    cmp     ecx, 'a'
    jb      .bad
    cmp     ecx, 'f'
    ja      .bad
    sub     ecx, 'a' - 10
    jmp     .accum
.digit:
    sub     ecx, '0'
.accum:
    shl     eax, 4
    or      eax, ecx
    inc     rdi
    jmp     .loop
.ok:
    mov     edx, 1
    ret
.bad:
    xor     eax, eax
    xor     edx, edx
    ret

section .note.GNU-stack noalloc noexec nowrite progbits
