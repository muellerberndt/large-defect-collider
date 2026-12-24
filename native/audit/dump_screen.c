/* Write the contact table the kernel settles on, exactly as build_screen makes it.
 *
 *   dump_screen sphere|face LEVEL OUTDIR
 *
 * Files: <mode>-<level>.across.u32 (three per home, 0xFFFFFFFF outside a face)
 *        <mode>-<level>.back.u8    (three per home)
 * The kernel source is included unchanged; only its main is renamed. */
#define main kernel_main
#include "../janus_kernel.c"
#undef main

int main(int argc, char **argv) {
    REQUIRE(argc == 4, "usage: dump_screen sphere|face LEVEL OUTDIR");
    int face = !strcmp(argv[1], "face"), level = atoi(argv[2]);
    build_screen(face, level);
    char name[256];
    snprintf(name, sizeof name, "%s-%d.across.u32", argv[1], level);
    write_file(argv[3], name, ACROSS, 3 * NH * sizeof *ACROSS);
    snprintf(name, sizeof name, "%s-%d.back.u8", argv[1], level);
    write_file(argv[3], name, BACK, 3 * NH);
    printf("%s level %d: %" PRIu64 " homes\n", argv[1], level, NH);
    return 0;
}
