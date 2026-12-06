; =============================================================================
; PK Khmer Type - Standalone Linux x86-64 NASM Assembly CLI Entry Point
; Zero libc, zero Rust, zero C, zero JS. Pure Linux kernel syscall ABI.
; =============================================================================

BITS 64
DEFAULT REL

; -----------------------------------------------------------------------------
; Linux x86-64 Syscall Numbers & File Descriptors
; -----------------------------------------------------------------------------
SYS_READ    equ 0
SYS_WRITE   equ 1
SYS_EXIT    equ 60

FD_STDIN    equ 0
FD_STDOUT   equ 1
FD_STDERR   equ 2

STDIN_CAP   equ 4096

; -----------------------------------------------------------------------------
; Exported Entry & Shared Runtime Primitives (for modular .asm units)
; -----------------------------------------------------------------------------
global _start
global sys_read_fd
global sys_write_fd
global sys_exit_code
global str_len
global str_eq
global write_cstr
global write_u64

section .rodata

msg_banner:
    db "pk-khmer-cli v0.1.0 [x86-64 NASM Linux syscall runtime]", 10
    db "Usage: pk-khmer-cli <command> [args]", 10
    db 10
    db "Commands:", 10
    db "  --help, -h       Show CLI usage and active module targets", 10
    db "  --version, -v    Print pure-assembly engine version", 10
    db "  --stdin          Read UTF-8 bytes via sys_read and echo via sys_write", 10
    db 10
    db "Planned engine modules:", 10
    db "  unicode.asm      Khmer normalization & sequence compare", 10
    db "  adaptive.asm     Mulberry32 PRNG & weak-key mastery weighting", 10
    db "  engine.asm       Typing session cursor & WPM/accuracy metrics", 10, 0

msg_version:
    db "pk-khmer-cli 0.1.0 (linux-x86_64 pure-nasm)", 10, 0

msg_err_unknown:
    db "error: unknown command (run --help)", 10, 0

msg_stdin_prefix:
    db "read bytes=", 0

msg_stdin_sep:
    db ": ", 0

msg_newline:
    db 10, 0

arg_help_long:      db "--help", 0
arg_help_short:     db "-h", 0
arg_ver_long:       db "--version", 0
arg_ver_short:      db "-v", 0
arg_stdin:          db "--stdin", 0

section .bss
    align 16
stdin_buf:  resb STDIN_CAP
u64_buf:    resb 32

section .text

; -----------------------------------------------------------------------------
; _start: Linux ELF64 process entry
; Stack at entry: [rsp] = argc, [rsp+8] = argv[0], [rsp+16] = argv[1], ...
; -----------------------------------------------------------------------------
_start:
    mov     rbx, [rsp]              ; argc
    cmp     rbx, 2
    jl      .cmd_help               ; no subcommand -> print help and exit 0

    mov     r12, [rsp + 16]         ; argv[1]

    ; Align stack to 16 bytes for clean SysV call boundaries
    and     rsp, -16

    ; --help / -h
    mov     rdi, r12
    lea     rsi, [arg_help_long]
    call    str_eq
    test    eax, eax
    jnz     .cmd_help

    mov     rdi, r12
    lea     rsi, [arg_help_short]
    call    str_eq
    test    eax, eax
    jnz     .cmd_help

    ; --version / -v
    mov     rdi, r12
    lea     rsi, [arg_ver_long]
    call    str_eq
    test    eax, eax
    jnz     .cmd_version

    mov     rdi, r12
    lea     rsi, [arg_ver_short]
    call    str_eq
    test    eax, eax
    jnz     .cmd_version

    ; --stdin (exercise direct sys_read -> byte count -> sys_write loop)
    mov     rdi, r12
    lea     rsi, [arg_stdin]
    call    str_eq
    test    eax, eax
    jnz     .cmd_stdin

    ; Unknown command
    mov     rdi, FD_STDERR
    lea     rsi, [msg_err_unknown]
    call    write_cstr
    mov     rdi, 1
    jmp     sys_exit_code

.cmd_help:
    and     rsp, -16
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_banner]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

.cmd_version:
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_version]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

.cmd_stdin:
    mov     rdi, FD_STDIN
    lea     rsi, [stdin_buf]
    mov     rdx, STDIN_CAP
    call    sys_read_fd
    test    rax, rax
    jl      .io_err
    mov     r13, rax                ; bytes read

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_stdin_prefix]
    call    write_cstr

    mov     rdi, FD_STDOUT
    mov     rsi, r13
    call    write_u64

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_stdin_sep]
    call    write_cstr

    test    r13, r13
    jz      .done_stdin
    mov     rdi, FD_STDOUT
    lea     rsi, [stdin_buf]
    mov     rdx, r13
    call    sys_write_fd

    ; Ensure trailing newline if input lacked one
    lea     rax, [stdin_buf]
    cmp     byte [rax + r13 - 1], 10
    je      .done_stdin
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_newline]
    call    write_cstr

.done_stdin:
    xor     edi, edi
    jmp     sys_exit_code

.io_err:
    mov     rdi, 2
    jmp     sys_exit_code

; -----------------------------------------------------------------------------
; ssize_t sys_read_fd(int fd [rdi], void *buf [rsi], size_t count [rdx])
; -----------------------------------------------------------------------------
sys_read_fd:
    mov     rax, SYS_READ
    syscall
    ret

; -----------------------------------------------------------------------------
; ssize_t sys_write_fd(int fd [rdi], const void *buf [rsi], size_t count [rdx])
; -----------------------------------------------------------------------------
sys_write_fd:
    mov     rax, SYS_WRITE
    syscall
    ret

; -----------------------------------------------------------------------------
; void sys_exit_code(int status [rdi]) -> noreturn
; -----------------------------------------------------------------------------
sys_exit_code:
    mov     rax, SYS_EXIT
    syscall

; -----------------------------------------------------------------------------
; size_t str_len(const char *s [rdi])
; -----------------------------------------------------------------------------
str_len:
    xor     rax, rax
.loop:
    cmp     byte [rdi + rax], 0
    je      .done
    inc     rax
    jmp     .loop
.done:
    ret

; -----------------------------------------------------------------------------
; int str_eq(const char *a [rdi], const char *b [rsi]) -> 1 if equal, else 0
; -----------------------------------------------------------------------------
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

; -----------------------------------------------------------------------------
; void write_cstr(int fd [rdi], const char *s [rsi])
; -----------------------------------------------------------------------------
write_cstr:
    push    rbx
    push    r12
    mov     rbx, rdi                ; fd
    mov     r12, rsi                ; s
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

; -----------------------------------------------------------------------------
; void write_u64(int fd [rdi], uint64_t val [rsi])
; -----------------------------------------------------------------------------
write_u64:
    push    rbx
    mov     rbx, rdi                ; fd
    mov     rax, rsi                ; quotient
    lea     rcx, [u64_buf + 31]     ; write backwards from end of scratch buffer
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
    sub     rdx, rsi                ; byte length
    mov     rdi, rbx
    call    sys_write_fd
    pop     rbx
    ret

section .note.GNU-stack noalloc noexec nowrite progbits
