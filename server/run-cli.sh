#!/bin/zsh
# 加载 nvm 环境
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# 清除 IDE 相关变量
unset $(env | grep -E '^(VSCODE_|ELECTRON_|__CFBundle|WORKBUDDY|CODEBUDDY_COPILOT)' | cut -d= -f1) 2>/dev/null

# 使用正确的 Node 版本
nvm use 22 > /dev/null 2>&1 || true

# 输入文件和输出文件
INPUT_FILE="$1"
OUTPUT_FILE="$2"
CWD="$3"

cd "$CWD" 2>/dev/null || cd "$HOME"

# 读取 prompt
PROMPT=$(cat "$INPUT_FILE")

# 执行 codebuddy
codebuddy -p --output-format stream-json -y "$PROMPT" > "$OUTPUT_FILE" 2>/dev/null

# 写结束标记
echo "__DONE__" >> "$OUTPUT_FILE"
