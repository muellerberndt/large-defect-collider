#!/bin/sh
# Build the Janus kernel and its delivery check. OpenMP is used when the compiler has it.
set -e
cd "$(dirname "$0")"
CC=${CC:-cc}
FLAGS="-O3 -Wall -Wextra -Wno-unused-function"
if echo 'int main(void){return 0;}' | $CC -fopenmp -x c - -o /dev/null 2>/dev/null; then FLAGS="$FLAGS -fopenmp"; fi
mkdir -p build
$CC $FLAGS -o build/janus_kernel janus_kernel.c
$CC $FLAGS -o build/janus_check janus_check.c
$CC $FLAGS -o build/dump_screen audit/dump_screen.c
echo "built native/build/janus_kernel, janus_check, dump_screen"
