; =============================================================================
; native/main.asm - PK Khmer Type Pure x86-64 NASM CLI Entry & Subcommands
; Standalone Linux ELF64 executable using direct syscalls (zero libc).
; =============================================================================

BITS 64
DEFAULT REL

FD_STDIN  equ 0
FD_STDOUT equ 1
FD_STDERR equ 2

IO_BUF_CAP    equ 4096
UNIT_BUF_CAP  equ 1024

extern sys_read_fd
extern sys_write_fd
extern sys_exit_code
extern sys_clock_ms
extern str_len
extern str_eq
extern bytes_eq_fast
extern write_cstr
extern write_u64
extern write_hex32
extern parse_u64
extern parse_hex_u32

extern khmer_needs_normalize
extern khmer_normalize
extern is_space_equivalent
extern compare_typing_sequence
extern split_into_typing_units

extern mulberry32_step
extern adaptive_eval_unit
extern adaptive_state_name

extern session_init
extern session_total_units
extern session_cursor
extern session_current_unit
extern session_is_completed
extern session_process_input
extern session_backspace
extern session_calc_wpm
extern session_calc_accuracy
extern session_get_stats

global _start

section .rodata

msg_help:
    db "pk-khmer-native v0.1.0 [pure Linux x86-64 NASM core engine]", 10
    db "Usage: pk-khmer-native <command> [args]", 10
    db 10
    db "Commands:", 10
    db "  --help, -h                     Show this help message", 10
    db "  --version, -v                  Show binary engine version", 10
    db "  norm <utf8_text>               Canonicalize Khmer vowels & line endings", 10
    db "  split <layout> <utf8_text>     Slice into atomic typing units (nida/standard/english)", 10
    db "  compare <typed> <expected>     Check typing sequence match (exit 0=match, 1=miss)", 10
    db "  prng <hex_or_dec_seed> [n]     Generate deterministic Mulberry32 hex outputs", 10
    db "  wpm <correct> <elapsed_ms>     Compute rounded WPM", 10
    db "  eval <att> <corr> <ms> <avg>   Evaluate adaptive mastery state & weight", 10
    db "  session <layout> <prompt>      Interactive CLI typing drill (stdin line per stroke, :bk = backspace)", 10
    db "  selftest                       Run built-in x86-64 assembly core verification suite", 10, 0

msg_version:    db "pk-khmer-native 0.1.0 (linux-x86_64 nasm pure-syscall)", 10, 0
msg_err_args:   db "error: invalid or missing arguments (run --help)", 10, 0
msg_err_cmd:    db "error: unknown command (run --help)", 10, 0

cmd_help_l:     db "--help", 0
cmd_help_s:     db "-h", 0
cmd_ver_l:      db "--version", 0
cmd_ver_s:      db "-v", 0
cmd_norm:       db "norm", 0
cmd_split:      db "split", 0
cmd_compare:    db "compare", 0
cmd_prng:       db "prng", 0
cmd_wpm:        db "wpm", 0
cmd_eval:       db "eval", 0
cmd_session:    db "session", 0
cmd_selftest:   db "selftest", 0

str_bk_cmd:     db ":bk", 0
str_nida_lit:   db "nida", 0
str_en_lit:     db "english", 0
str_space_lit:  db " ", 0
str_zwsp_lit:   db 0xE2, 0x80, 0x8B, 0
str_x_lit:      db "x", 0

; Khmer test literals for selftest
test_khmer_e_aa:    db 0xE1, 0x9F, 0x81, 0xE1, 0x9E, 0xB6, 0  ; េ + ា -> ោ
test_khmer_o:       db 0xE1, 0x9F, 0x84, 0                    ; ោ
test_khmer_prompt:  db 0xE1, 0x9E, 0x80, 0xE1, 0x9E, 0xBB, 0xE1, 0x9F, 0x86, ' ', 0xE1, 0x9E, 0x91, 0xE1, 0x9F, 0x84, 0xE1, 0x9F, 0x87, 0 ; "កុំ ទោះ"
test_unit_k:        db 0xE1, 0x9E, 0x80, 0                    ; ក
test_unit_um:       db 0xE1, 0x9E, 0xBB, 0xE1, 0x9F, 0x86, 0  ; ុំ

msg_match:      db "match", 10, 0
msg_miss:       db "miss", 10, 0
msg_units_hdr:  db "units=", 0
msg_nl:         db 10, 0
msg_sp:         db " ", 0
msg_lb:         db "[", 0
msg_rb:         db "]", 0
msg_0x:         db "0x", 0
msg_eval_s1:    db "state=", 0
msg_eval_s2:    db " accuracy=", 0
msg_eval_s3:    db "% completion=", 0
msg_eval_s4:    db "% weight_x10=", 0

msg_sess_start: db "=== PK Khmer Native Typing Session ===", 10, "Units: ", 0
msg_sess_hint:  db 10, "Type each unit and press Enter (:bk to backspace):", 10, 0
msg_sess_target:db "target [", 0
msg_sess_slash: db "/", 0
msg_sess_arrow: db "]: ", 0
msg_sess_ok:    db "  [ok] streak=", 0
msg_sess_err:   db "  [miss] mistakes=", 0
msg_sess_bk:    db "  [backspace] cursor=", 0
msg_sess_done:  db 10, "Session complete! correct=", 0
msg_sess_mis:   db " mistakes=", 0
msg_sess_acc:   db " accuracy=", 0
msg_sess_wpm:   db "% wpm=", 0

msg_self_ok:    db "SELFTEST PASS: unicode + compound_split + space_eq + mulberry32 + adaptive + session", 10, 0
msg_self_fail:  db "SELFTEST FAIL at check #", 0

section .bss
    align 16
work_buf:       resb IO_BUF_CAP
io_line:        resb IO_BUF_CAP
unit_offsets:   resd UNIT_BUF_CAP
unit_lens:      resb UNIT_BUF_CAP
eval_out:       resd 4
stats_out:      resd 5

section .text

; -----------------------------------------------------------------------------
; _start: parse [rsp]=argc and [rsp+8..]=argv pointers directly
; -----------------------------------------------------------------------------
_start:
    mov     r14, [rsp]              ; argc
    lea     r15, [rsp + 8]          ; &argv[0]
    and     rsp, -16                ; guarantee 16-byte stack alignment

    cmp     r14, 2
    jl      .do_help

    mov     r12, [r15 + 8]          ; argv[1]

    mov     rdi, r12
    lea     rsi, [cmd_help_l]
    call    str_eq
    test    eax, eax
    jnz     .do_help

    mov     rdi, r12
    lea     rsi, [cmd_help_s]
    call    str_eq
    test    eax, eax
    jnz     .do_help

    mov     rdi, r12
    lea     rsi, [cmd_ver_l]
    call    str_eq
    test    eax, eax
    jnz     .do_version

    mov     rdi, r12
    lea     rsi, [cmd_ver_s]
    call    str_eq
    test    eax, eax
    jnz     .do_version

    mov     rdi, r12
    lea     rsi, [cmd_norm]
    call    str_eq
    test    eax, eax
    jnz     .do_norm

    mov     rdi, r12
    lea     rsi, [cmd_split]
    call    str_eq
    test    eax, eax
    jnz     .do_split

    mov     rdi, r12
    lea     rsi, [cmd_compare]
    call    str_eq
    test    eax, eax
    jnz     .do_compare

    mov     rdi, r12
    lea     rsi, [cmd_prng]
    call    str_eq
    test    eax, eax
    jnz     .do_prng

    mov     rdi, r12
    lea     rsi, [cmd_wpm]
    call    str_eq
    test    eax, eax
    jnz     .do_wpm

    mov     rdi, r12
    lea     rsi, [cmd_eval]
    call    str_eq
    test    eax, eax
    jnz     .do_eval

    mov     rdi, r12
    lea     rsi, [cmd_session]
    call    str_eq
    test    eax, eax
    jnz     .do_session

    mov     rdi, r12
    lea     rsi, [cmd_selftest]
    call    str_eq
    test    eax, eax
    jnz     .do_selftest

    mov     rdi, FD_STDERR
    lea     rsi, [msg_err_cmd]
    call    write_cstr
    mov     rdi, 1
    jmp     sys_exit_code

.do_help:
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_help]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

.do_version:
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_version]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

.bad_args:
    mov     rdi, FD_STDERR
    lea     rsi, [msg_err_args]
    call    write_cstr
    mov     rdi, 2
    jmp     sys_exit_code

; --- norm <text> ---
.do_norm:
    cmp     r14, 3
    jl      .bad_args
    mov     rbx, [r15 + 16]         ; argv[2]
    mov     rdi, rbx
    call    str_len
    mov     rdi, rbx
    mov     rsi, rax
    lea     rdx, [work_buf]
    mov     rcx, IO_BUF_CAP - 1
    call    khmer_normalize
    lea     rsi, [work_buf]
    mov     byte [rsi + rax], 10
    inc     rax
    mov     rdi, FD_STDOUT
    mov     rdx, rax
    call    sys_write_fd
    xor     edi, edi
    jmp     sys_exit_code

; --- split <layout> <text> ---
.do_split:
    cmp     r14, 4
    jl      .bad_args
    mov     r12, [r15 + 16]         ; layout
    mov     rbx, [r15 + 24]         ; text

    mov     rdi, rbx
    call    str_len
    mov     rdi, rbx
    mov     rsi, rax
    lea     rdx, [work_buf]
    mov     rcx, IO_BUF_CAP - 1
    call    khmer_normalize

    lea     rdi, [work_buf]
    mov     rsi, rax
    mov     rdx, r12
    lea     rcx, [unit_offsets]
    lea     r8, [unit_lens]
    mov     r9, UNIT_BUF_CAP
    call    split_into_typing_units
    mov     r13, rax                ; unit count

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_units_hdr]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     rsi, r13
    call    write_u64

    xor     ebx, ebx
.split_print:
    cmp     rbx, r13
    jae     .split_end
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sp]
    call    write_cstr
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_lb]
    call    write_cstr

    lea     rcx, [unit_offsets]
    mov     eax, dword [rcx + rbx*4]
    lea     rsi, [work_buf]
    add     rsi, rax
    lea     rcx, [unit_lens]
    movzx   edx, byte [rcx + rbx]
    mov     rdi, FD_STDOUT
    call    sys_write_fd

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_rb]
    call    write_cstr
    inc     rbx
    jmp     .split_print
.split_end:
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_nl]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

; --- compare <produced> <expected> ---
.do_compare:
    cmp     r14, 4
    jl      .bad_args
    mov     r12, [r15 + 16]
    mov     r13, [r15 + 24]
    mov     rdi, r12
    call    str_len
    mov     rbx, rax
    mov     rdi, r13
    call    str_len
    mov     rcx, rax
    mov     rdi, r12
    mov     rsi, rbx
    mov     rdx, r13
    call    compare_typing_sequence
    test    eax, eax
    jz      .cmp_miss
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_match]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code
.cmp_miss:
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_miss]
    call    write_cstr
    mov     rdi, 1
    jmp     sys_exit_code

; --- prng <seed> [count] ---
.do_prng:
    cmp     r14, 3
    jl      .bad_args
    mov     rdi, [r15 + 16]
    ; Use hex parser if starts with 0x, else decimal
    cmp     byte [rdi], '0'
    jne     .prng_dec
    mov     al, byte [rdi + 1]
    cmp     al, 'x'
    je      .prng_hex
    cmp     al, 'X'
    je      .prng_hex
.prng_dec:
    call    parse_u64
    jmp     .prng_seed_ok
.prng_hex:
    call    parse_hex_u32
.prng_seed_ok:
    test    edx, edx
    jz      .bad_args
    mov     ebx, eax                ; state (u32)

    mov     r13, 1                  ; default count=1
    cmp     r14, 4
    jl      .prng_loop
    mov     rdi, [r15 + 24]
    call    parse_u64
    test    edx, edx
    jz      .bad_args
    mov     r13, rax

.prng_loop:
    test    r13, r13
    jz      .prng_done
    mov     edi, ebx
    call    mulberry32_step
    mov     ebx, eax                ; updated u32 state
    mov     r12d, edx               ; output u32

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_0x]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     esi, r12d
    call    write_hex32
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_nl]
    call    write_cstr

    dec     r13
    jmp     .prng_loop
.prng_done:
    xor     edi, edi
    jmp     sys_exit_code

; --- wpm <correct> <elapsed_ms> ---
.do_wpm:
    cmp     r14, 4
    jl      .bad_args
    mov     rdi, [r15 + 16]
    call    parse_u64
    test    edx, edx
    jz      .bad_args
    mov     r12, rax
    mov     rdi, [r15 + 24]
    call    parse_u64
    test    edx, edx
    jz      .bad_args
    mov     rdi, r12
    mov     rsi, rax
    call    session_calc_wpm
    mov     rsi, rax
    mov     rdi, FD_STDOUT
    call    write_u64
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_nl]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

; --- eval <attempts> <correct> <avg_ms> <layout_avg_ms> ---
.do_eval:
    cmp     r14, 6
    jl      .bad_args
    mov     rdi, [r15 + 16]
    call    parse_u64
    test    edx, edx
    jz      .bad_args
    mov     r12d, eax               ; attempts

    mov     rdi, [r15 + 24]
    call    parse_u64
    test    edx, edx
    jz      .bad_args
    mov     r13d, eax               ; correct

    mov     rdi, [r15 + 32]
    call    parse_u64
    test    edx, edx
    jz      .bad_args
    mov     ebx, eax                ; avg_ms

    mov     rdi, [r15 + 40]
    call    parse_u64
    test    edx, edx
    jz      .bad_args
    mov     r9d, eax                ; layout_avg_ms

    mov     edi, 1                  ; unlocked=1
    xor     esi, esi                ; is_newly_unlocked=0
    mov     edx, r12d               ; attempts
    mov     ecx, r13d               ; correct
    mov     r8d, ebx                ; avg_ms
    lea     rax, [eval_out]
    sub     rsp, 8
    push    rax
    call    adaptive_eval_unit
    add     rsp, 16

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_eval_s1]
    call    write_cstr

    mov     edi, [eval_out + 0]
    call    adaptive_state_name
    mov     rdi, FD_STDOUT
    mov     rsi, rax
    call    write_cstr

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_eval_s2]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     esi, [eval_out + 4]
    call    write_u64

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_eval_s3]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     esi, [eval_out + 8]
    call    write_u64

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_eval_s4]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     esi, [eval_out + 12]
    call    write_u64

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_nl]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

; --- session <layout> <prompt> ---
.do_session:
    cmp     r14, 4
    jl      .bad_args
    mov     r12, [r15 + 16]         ; layout
    mov     rbx, [r15 + 24]         ; prompt
    mov     rdi, rbx
    call    str_len
    mov     rdi, rbx
    mov     rsi, rax
    mov     rdx, r12
    call    session_init
    mov     r12, rax                ; total units

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_start]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     rsi, r12
    call    write_u64
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_hint]
    call    write_cstr

    call    sys_clock_ms
    mov     r13, rax                ; start_ms

.sess_loop:
    call    session_is_completed
    test    eax, eax
    jnz     .sess_finished

    ; Show prompt "target [cursor/total] 'unit': "
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_target]
    call    write_cstr
    call    session_cursor
    mov     rsi, rax
    inc     rsi
    mov     rdi, FD_STDOUT
    call    write_u64
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_slash]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     rsi, r12
    call    write_u64
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_arrow]
    call    write_cstr

    sub     rsp, 16
    mov     rdi, rsp
    lea     rsi, [rsp + 8]
    call    session_current_unit
    test    eax, eax
    jz      .sess_pop_done
    mov     rsi, [rsp]
    mov     rdx, [rsp + 8]
    mov     rdi, FD_STDOUT
    call    sys_write_fd
    add     rsp, 16

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sp]
    call    write_cstr

    ; Read single line via sys_read until '\n' or EOF (pipe & TTY safe)
    xor     rbx, rbx                ; line length
.read_byte_loop:
    cmp     rbx, IO_BUF_CAP - 1
    jae     .line_ready
    mov     rdi, FD_STDIN
    lea     rsi, [io_line]
    add     rsi, rbx
    mov     rdx, 1
    call    sys_read_fd
    test    rax, rax
    js      .sess_finished
    jz      .eof_or_line
    lea     r8, [io_line]
    mov     cl, byte [r8 + rbx]
    cmp     cl, 10
    je      .line_ready
    cmp     cl, 13
    je      .read_byte_loop         ; skip '\r'
    inc     rbx
    jmp     .read_byte_loop
.eof_or_line:
    test    rbx, rbx
    jz      .sess_finished
.line_ready:
    lea     r8, [io_line]
    mov     byte [r8 + rbx], 0

    ; Check ":bk"
    lea     rdi, [io_line]
    lea     rsi, [str_bk_cmd]
    call    str_eq
    test    eax, eax
    jz      .submit_stroke

    call    session_backspace
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_bk]
    call    write_cstr
    call    session_cursor
    mov     rsi, rax
    mov     rdi, FD_STDOUT
    call    write_u64
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_nl]
    call    write_cstr
    jmp     .sess_loop

.submit_stroke:
    ; Empty line counts as Spacebar (" ") so pressing Enter for space works naturally
    test    rbx, rbx
    jnz     .have_stroke
    mov     byte [io_line], ' '
    mov     rbx, 1
.have_stroke:
    lea     rdi, [io_line]
    mov     rsi, rbx
    call    session_process_input
    cmp     eax, 1
    jne     .stroke_miss

    lea     rdi, [stats_out]
    call    session_get_stats
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_ok]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     esi, [stats_out + 12]
    call    write_u64
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_nl]
    call    write_cstr
    jmp     .sess_loop

.stroke_miss:
    lea     rdi, [stats_out]
    call    session_get_stats
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_err]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     esi, [stats_out + 4]
    call    write_u64
    mov     rdi, FD_STDOUT
    lea     rsi, [msg_nl]
    call    write_cstr
    jmp     .sess_loop

.sess_pop_done:
    add     rsp, 16
.sess_finished:
    call    sys_clock_ms
    sub     rax, r13
    test    rax, rax
    jnz     .elapsed_ok
    mov     rax, 1
.elapsed_ok:
    mov     r14, rax                ; elapsed_ms

    lea     rdi, [stats_out]
    call    session_get_stats

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_done]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     esi, [stats_out + 0]
    call    write_u64

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_mis]
    call    write_cstr
    mov     rdi, FD_STDOUT
    mov     esi, [stats_out + 4]
    call    write_u64

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_acc]
    call    write_cstr
    mov     edi, [stats_out + 0]
    mov     esi, [stats_out + 4]
    call    session_calc_accuracy
    mov     rsi, rax
    mov     rdi, FD_STDOUT
    call    write_u64

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_sess_wpm]
    call    write_cstr
    mov     edi, [stats_out + 0]
    mov     rsi, r14
    call    session_calc_wpm
    mov     rsi, rax
    mov     rdi, FD_STDOUT
    call    write_u64

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_nl]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

; --- selftest ---
.do_selftest:
    ; Check 1: Khmer normalize (េ+ា -> ោ)
    lea     rdi, [test_khmer_e_aa]
    mov     rsi, 6
    lea     rdx, [work_buf]
    mov     rcx, IO_BUF_CAP
    call    khmer_normalize
    cmp     rax, 3
    mov     ebx, 1
    jne     .self_fail
    lea     rdi, [work_buf]
    mov     rsi, 3
    lea     rdx, [test_khmer_o]
    mov     rcx, 3
    call    bytes_eq_fast
    test    eax, eax
    mov     ebx, 2
    jz      .self_fail

    ; Check 2: Space equivalence (" " == ZWSP)
    lea     rdi, [str_space_lit]
    mov     rsi, 1
    lea     rdx, [str_zwsp_lit]
    mov     rcx, 3
    call    compare_typing_sequence
    test    eax, eax
    mov     ebx, 3
    jz      .self_fail

    ; Check 3: Split "កុំ ទោះ" under nida (4 units: ក, ុំ, ' ', ទ, ោះ = 5 units!)
    lea     rdi, [test_khmer_prompt]
    mov     rsi, 19
    lea     rdx, [str_nida_lit]
    lea     rcx, [unit_offsets]
    lea     r8, [unit_lens]
    mov     r9, UNIT_BUF_CAP
    call    split_into_typing_units
    cmp     rax, 5
    mov     ebx, 4
    jne     .self_fail

    ; Check 4: Split same string under english -> 7 UTF-8 codepoints
    lea     rdi, [test_khmer_prompt]
    mov     rsi, 19
    lea     rdx, [str_en_lit]
    lea     rcx, [unit_offsets]
    lea     r8, [unit_lens]
    mov     r9, UNIT_BUF_CAP
    call    split_into_typing_units
    cmp     rax, 7
    mov     ebx, 5
    jne     .self_fail

    ; Check 5: Mulberry32 deterministic 2-step sequence from 0x1337BEEF
    ; Step 1 expected output matches Rust/JS Mulberry32 cleanly:
    mov     edi, 0x1337BEEF
    call    mulberry32_step
    cmp     edx, 0x469D145E
    mov     ebx, 6
    jne     .self_fail

    ; Check 6: WPM calculation (250 chars in 60000 ms = 50 WPM)
    mov     rdi, 250
    mov     rsi, 60000
    call    session_calc_wpm
    cmp     rax, 50
    mov     ebx, 7
    jne     .self_fail

    ; Check 7: TypingSession flow ("កុំ ទោះ", nida): match ក, match ុំ, miss x, backspace, stats
    lea     rdi, [test_khmer_prompt]
    mov     rsi, 19
    lea     rdx, [str_nida_lit]
    call    session_init
    cmp     rax, 5
    mov     ebx, 8
    jne     .self_fail

    lea     rdi, [test_unit_k]
    mov     rsi, 3
    call    session_process_input
    cmp     eax, 1
    mov     ebx, 9
    jne     .self_fail

    lea     rdi, [test_unit_um]
    mov     rsi, 6
    call    session_process_input
    cmp     eax, 1
    mov     ebx, 10
    jne     .self_fail

    lea     rdi, [str_x_lit]
    mov     rsi, 1
    call    session_process_input
    cmp     eax, 2
    mov     ebx, 11
    jne     .self_fail

    call    session_backspace
    cmp     eax, 1
    mov     ebx, 12
    jne     .self_fail
    call    session_cursor
    cmp     rax, 1
    mov     ebx, 13
    jne     .self_fail

    lea     rdi, [stats_out]
    call    session_get_stats
    cmp     dword [stats_out + 0], 2    ; correct=2
    mov     ebx, 14
    jne     .self_fail
    cmp     dword [stats_out + 4], 1    ; mistakes=1
    mov     ebx, 15
    jne     .self_fail
    cmp     dword [stats_out + 8], 1    ; fixes=1
    mov     ebx, 16
    jne     .self_fail

    mov     rdi, FD_STDOUT
    lea     rsi, [msg_self_ok]
    call    write_cstr
    xor     edi, edi
    jmp     sys_exit_code

.self_fail:
    mov     rdi, FD_STDERR
    lea     rsi, [msg_self_fail]
    call    write_cstr
    mov     rdi, FD_STDERR
    mov     esi, ebx
    call    write_u64
    mov     rdi, FD_STDERR
    lea     rsi, [msg_nl]
    call    write_cstr
    mov     rdi, 1
    jmp     sys_exit_code

section .note.GNU-stack noalloc noexec nowrite progbits
