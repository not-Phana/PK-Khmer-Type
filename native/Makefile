# PK Khmer Type - Standalone Linux/WSL2 x86-64 Pure NASM Assembly Engine
# Zero libc, zero Rust, zero C, zero JS. Direct Linux syscalls only.

NASM      := nasm
LD        := ld
NASMFLAGS := -f elf64 -Wall -Wno-reloc-rel-dword -Werror
LDFLAGS   := -s

BUILD_DIR := build
TARGET    := $(BUILD_DIR)/pk-khmer-native

SRCS := main.asm syscall.asm unicode.asm adaptive.asm engine.asm
OBJS := $(patsubst %.asm,$(BUILD_DIR)/%.o,$(SRCS))

.PHONY: all clean test run

all: $(TARGET)

$(BUILD_DIR):
	mkdir -p $(BUILD_DIR)

$(BUILD_DIR)/%.o: %.asm | $(BUILD_DIR)
	$(NASM) $(NASMFLAGS) $< -o $@

$(TARGET): $(OBJS)
	$(LD) $(LDFLAGS) $(OBJS) -o $@

test: $(TARGET)
	./$(TARGET) selftest

run: $(TARGET)
	./$(TARGET) --help

clean:
	rm -rf $(BUILD_DIR)
