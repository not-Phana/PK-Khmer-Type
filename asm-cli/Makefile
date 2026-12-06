# Standalone Linux x86-64 Pure NASM Assembly CLI Build

NASM      := nasm
LD        := ld
NASMFLAGS := -f elf64 -Wall -Wno-reloc-rel-dword
LDFLAGS   := -s

BUILD_DIR := build
TARGET    := $(BUILD_DIR)/pk-khmer-cli

# Modular assembly sources (add new .asm modules here as they are created)
SRCS := main.asm
OBJS := $(patsubst %.asm,$(BUILD_DIR)/%.o,$(SRCS))

.PHONY: all clean run

all: $(TARGET)

$(BUILD_DIR):
	mkdir -p $(BUILD_DIR)

$(BUILD_DIR)/%.o: %.asm | $(BUILD_DIR)
	$(NASM) $(NASMFLAGS) $< -o $@

$(TARGET): $(OBJS)
	$(LD) $(LDFLAGS) $(OBJS) -o $@

run: $(TARGET)
	./$(TARGET) --help

clean:
	rm -rf $(BUILD_DIR)
