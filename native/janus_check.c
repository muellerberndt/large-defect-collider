/* Janus delivery check from contact distance.
 *
 * The kernel settles a screen by the moves of the law: a collection grows by union
 * with the neighbours' collections of the same radius. This program runs none of
 * those moves. It computes contact distances by breadth-first search and derives
 * what a home must hold: at version 4 + r the seals of the homes exactly r contacts
 * away, and a last version of 4 + its eccentricity. It compares that with
 *
 *   collections.u64     the kernel's digest of every home's arrivals     (--full)
 *   last_version.u32    the last version of every home                   (--full)
 *   journal-<h>.u32     the journal of a named observer, run for run
 *   journals-all.u32    every journal of a small screen
 *
 * It reads no page: which seals arrive when depends on the contacts alone.
 *
 *   janus_check --mode sphere|face --level L (--full | --radius R) --dir RUN [--stride K]
 *
 * --stride K checks every K-th home of a full run instead of every home.
 * Build: cc -O3 -march=native -fopenmp -o janus_check janus_check.c
 */
#define _GNU_SOURCE
#include <dirent.h>
#include <inttypes.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>
#ifdef _OPENMP
#include <omp.h>
#else
static int omp_get_max_threads(void) { return 1; }
static int omp_get_thread_num(void) { return 0; }
#endif
#include "janus_tables.h"

#define OUT UINT32_MAX

static void die(const char *fmt, ...) {
    va_list ap;
    va_start(ap, fmt);
    fprintf(stderr, "janus_check: ");
    vfprintf(stderr, fmt, ap);
    fprintf(stderr, "\n");
    va_end(ap);
    exit(2);
}
#define REQUIRE(c, ...) do { if (!(c)) die(__VA_ARGS__); } while (0)

static double now(void) {
    struct timespec t;
    clock_gettime(CLOCK_MONOTONIC, &t);
    return t.tv_sec + 1e-9 * t.tv_nsec;
}
static void *xmalloc(size_t n) {
    void *p = malloc(n ? n : 1);
    REQUIRE(p, "out of memory (%zu bytes)", n);
    return p;
}

/* The screen, as hinge/screen.py numbers it: children of home H are 4H..4H+3. */
static uint32_t *ACROSS;
static uint64_t NH;

static void build_screen(int face, int level) {
    uint64_t n = face ? 1 : 20;
    uint32_t *ac = xmalloc(3 * n * sizeof *ac);
    uint8_t *bk = xmalloc(3 * n);
    for (uint64_t h = 0; h < n; h++)
        for (int k = 0; k < 3; k++) {
            ac[3 * h + k] = face ? OUT : BASE_ACROSS[h][k];
            bk[3 * h + k] = face ? 0 : BASE_BACK[h][k];
        }
    for (int l = 0; l < level; l++) {
        REQUIRE(4 * n < OUT, "screen too large for 32-bit home numbers");
        uint32_t *nac = xmalloc(3 * 4 * n * sizeof *nac);
        uint8_t *nbk = xmalloc(3 * 4 * n);
#pragma omp parallel for schedule(static)
        for (int64_t H = 0; H < (int64_t)n; H++) {
            uint32_t c = (uint32_t)(4 * H);
            for (int k = 0; k < 3; k++) {
                uint32_t N = ac[3 * H + k];
                int m = bk[3 * H + k];
                uint32_t s = c + k, e = c + (k + 1) % 3;
                if (N == OUT) {
                    nac[3 * (uint64_t)s + 0] = OUT; nbk[3 * (uint64_t)s + 0] = 0;
                    nac[3 * (uint64_t)e + 2] = OUT; nbk[3 * (uint64_t)e + 2] = 0;
                } else {
                    nac[3 * (uint64_t)s + 0] = 4 * N + (m + 1) % 3; nbk[3 * (uint64_t)s + 0] = 2;
                    nac[3 * (uint64_t)e + 2] = 4 * N + m;           nbk[3 * (uint64_t)e + 2] = 0;
                }
            }
            nac[3 * (uint64_t)(c + 0) + 1] = c + 3; nbk[3 * (uint64_t)(c + 0) + 1] = 2;
            nac[3 * (uint64_t)(c + 1) + 1] = c + 3; nbk[3 * (uint64_t)(c + 1) + 1] = 0;
            nac[3 * (uint64_t)(c + 2) + 1] = c + 3; nbk[3 * (uint64_t)(c + 2) + 1] = 1;
            nac[3 * (uint64_t)(c + 3) + 0] = c + 1; nbk[3 * (uint64_t)(c + 3) + 0] = 1;
            nac[3 * (uint64_t)(c + 3) + 1] = c + 2; nbk[3 * (uint64_t)(c + 3) + 1] = 1;
            nac[3 * (uint64_t)(c + 3) + 2] = c + 0; nbk[3 * (uint64_t)(c + 3) + 2] = 1;
        }
        free(ac); free(bk);
        ac = nac; bk = nbk; n *= 4;
    }
    free(bk);
    ACROSS = ac; NH = n;
}

static inline uint64_t mix64(uint64_t z) {
    z += 0x9e3779b97f4a7c15ULL;
    z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
    z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
    return z ^ (z >> 31);
}

typedef struct {
    int32_t *dist;    /* [n], -1 where not reached */
    uint32_t *queue;  /* homes in order of search */
    uint32_t *order;  /* homes sorted by (distance, home) */
    uint64_t *start;  /* ring d is order[start[d] .. start[d+1]) */
    uint64_t reached;
    int ecc;
} Work;

static void work_init(Work *w, uint64_t n, long limit) {
    w->dist = xmalloc(n * sizeof *w->dist);
    memset(w->dist, 0xFF, n * sizeof *w->dist);
    uint64_t cap = n;
    if (limit >= 0) {
        /* a ball of radius R on this screen holds at most 1 + 3R(R+1)/2 homes */
        uint64_t ball = 1 + 3ULL * (uint64_t)limit * ((uint64_t)limit + 1) / 2 + 16;
        if (ball < cap) cap = ball;
    }
    w->queue = xmalloc(cap * sizeof *w->queue);
    w->order = limit >= 0 ? w->queue : xmalloc(cap * sizeof *w->order);
    w->start = xmalloc((limit >= 0 ? (uint64_t)limit + 3 : n + 2) * sizeof *w->start);
}

static int cmp_u32(const void *a, const void *b) {
    uint32_t x = *(const uint32_t *)a, y = *(const uint32_t *)b;
    return x < y ? -1 : x > y;
}

/* Rings around h. limit < 0: the whole screen. Otherwise to distance limit; a missing
 * neighbour inside that range is an error (the face would be too small). */
static void rings(uint32_t h, long limit, Work *w, uint64_t n) {
    uint64_t head = 0, tail = 0;
    w->queue[tail++] = h;
    w->dist[h] = 0;
    while (head < tail) {
        uint32_t x = w->queue[head++];
        int32_t d = w->dist[x];
        if (limit >= 0 && d == limit) continue;
        for (int k = 0; k < 3; k++) {
            uint32_t j = ACROSS[3 * (uint64_t)x + k];
            REQUIRE(j != OUT, "home %u at distance %d from %u has no neighbour on side %d", x, d, h, k);
            if (w->dist[j] < 0) { w->dist[j] = d + 1; w->queue[tail++] = j; }
        }
    }
    w->reached = tail;
    w->ecc = w->dist[w->queue[tail - 1]];
    if (limit < 0) {
        REQUIRE(tail == n, "the screen is not connected");
        for (int d = 0; d <= w->ecc + 1; d++) w->start[d] = 0;
        for (uint64_t x = 0; x < n; x++) w->start[w->dist[x] + 1]++;
        for (int d = 0; d <= w->ecc; d++) w->start[d + 1] += w->start[d];
        /* stable placement in index order; start[] is advanced and then restored */
        for (uint64_t x = 0; x < n; x++) w->order[w->start[w->dist[x]]++] = (uint32_t)x;
        for (int d = w->ecc + 1; d > 0; d--) w->start[d] = w->start[d - 1];
        w->start[0] = 0;
        memset(w->dist, 0xFF, n * sizeof *w->dist);
    } else {
        /* the queue is already grouped by distance: sort each ring by home number */
        uint64_t s = 0;
        int d = 0;
        w->start[0] = 0;
        for (uint64_t x = 0; x <= tail; x++) {
            if (x == tail || w->dist[w->queue[x]] != d) {
                qsort(w->queue + s, x - s, sizeof(uint32_t), cmp_u32);
                w->start[++d] = x;
                s = x;
            }
        }
        for (uint64_t x = 0; x < tail; x++) w->dist[w->queue[x]] = -1;
    }
}

/* Digest of the arrivals of h, as the kernel chains it. */
static uint64_t digest(uint32_t h, const Work *w) {
    uint64_t z = mix64(mix64(4) ^ (((uint64_t)h << 32) | (h + 1)));
    for (int d = 1; d <= w->ecc; d++) {
        z = mix64(z ^ (uint64_t)(4 + d));
        uint64_t i = w->start[d], e = w->start[d + 1];
        while (i < e) {
            uint32_t a = w->order[i], b = a + 1;
            i++;
            while (i < e && w->order[i] == b) { b++; i++; }
            z = mix64(z ^ (((uint64_t)a << 32) | b));
        }
    }
    return z;
}

/* Compare a journal (version, runs, a b ...) with the rings. Returns the versions compared,
 * or -1 at the first difference. */
static long compare_journal(uint32_t h, const uint32_t *J, size_t m, const Work *w, uint64_t *seals) {
    size_t k = 0;
    long versions = 0;
    uint64_t total = 0;
    while (k < m) {
        if (k + 2 > m) return -1;
        uint32_t v = J[k], nr = J[k + 1];
        k += 2;
        if (v != 4 + (uint32_t)versions || (int)(v - 4) > w->ecc || k + 2 * (size_t)nr > m) return -1;
        int d = (int)(v - 4);
        uint64_t i = w->start[d], e = w->start[d + 1];
        for (uint32_t r = 0; r < nr; r++) {
            if (i >= e) return -1;
            uint32_t a = w->order[i], b = a + 1;
            i++;
            while (i < e && w->order[i] == b) { b++; i++; }
            if (J[k + 2 * r] != a || J[k + 2 * r + 1] != b) return -1;
            total += b - a;
        }
        if (i != e) return -1;
        k += 2 * (size_t)nr;
        versions++;
    }
    if (versions == 0 || w->order[w->start[0]] != h) return -1;
    *seals = total;
    return versions;
}

static void *read_file(const char *dir, const char *name, size_t *bytes) {
    char path[1024];
    snprintf(path, sizeof path, "%s/%s", dir, name);
    FILE *f = fopen(path, "rb");
    if (!f) return NULL;
    fseek(f, 0, SEEK_END);
    long n = ftell(f);
    fseek(f, 0, SEEK_SET);
    void *p = xmalloc((size_t)n);
    REQUIRE(fread(p, 1, (size_t)n, f) == (size_t)n, "short read of %s", path);
    fclose(f);
    *bytes = (size_t)n;
    return p;
}

typedef struct {
    uint32_t home;
    const uint32_t *body;
    size_t len;
    long versions;
    uint64_t seals;
} Entry;

int main(int argc, char **argv) {
    int face = 0, level = -1, full = 0;
    long radius = -1, stride = 1;
    const char *dir = NULL;
    for (int i = 1; i < argc; i++) {
        if (!strcmp(argv[i], "--mode") && i + 1 < argc) face = !strcmp(argv[++i], "face");
        else if (!strcmp(argv[i], "--level") && i + 1 < argc) level = atoi(argv[++i]);
        else if (!strcmp(argv[i], "--radius") && i + 1 < argc) radius = atol(argv[++i]);
        else if (!strcmp(argv[i], "--stride") && i + 1 < argc) stride = atol(argv[++i]);
        else if (!strcmp(argv[i], "--full")) full = 1;
        else if (!strcmp(argv[i], "--dir") && i + 1 < argc) dir = argv[++i];
        else die("unknown argument %s", argv[i]);
    }
    REQUIRE(level >= 0 && dir && full != (radius >= 0) && stride >= 1, "usage: --mode sphere|face --level L (--full | --radius R) --dir RUN [--stride K]");
    double t0 = now();
    build_screen(face, level);
    uint64_t n = NH;
    int nthreads = omp_get_max_threads();
    int bad = 0;

    /* ---- journals of named observers */
    Entry *E = NULL;
    size_t ne = 0, cap = 0;
    DIR *D = opendir(dir);
    REQUIRE(D, "cannot open %s", dir);
    for (struct dirent *de; (de = readdir(D));) {
        unsigned home;
        char tail[8];
        if (sscanf(de->d_name, "journal-%u.u3%1[2]", &home, tail) != 2) continue;
        size_t bytes;
        uint32_t *J = read_file(dir, de->d_name, &bytes);
        REQUIRE(J && home < n, "bad journal file %s", de->d_name);
        if (ne == cap) { cap = cap ? 2 * cap : 64; E = realloc(E, cap * sizeof *E); REQUIRE(E, "out of memory"); }
        E[ne++] = (Entry){home, J, bytes / 4, 0, 0};
    }
    closedir(D);
    size_t allbytes = 0;
    uint32_t *all = read_file(dir, "journals-all.u32", &allbytes);
    size_t nall = 0;
    if (all) {
        size_t m = allbytes / 4, k = 0;
        while (k < m) {
            REQUIRE(k + 2 <= m && k + 2 + all[k + 1] <= m, "broken journals-all.u32");
            if (ne == cap) { cap = cap ? 2 * cap : 64; E = realloc(E, cap * sizeof *E); REQUIRE(E, "out of memory"); }
            E[ne++] = (Entry){all[k], all + k + 2, all[k + 1], 0, 0};
            k += 2 + all[k + 1];
            nall++;
        }
    }
    long limit = full ? -1 : radius;
    int jthreads = nthreads;
    if (!full && n > (1u << 24) && jthreads > 16) jthreads = 16;
    long jbad = 0;
#pragma omp parallel num_threads(jthreads) reduction(+ : jbad)
    {
        Work w;
        int ready = 0;
#pragma omp for schedule(dynamic, 1)
        for (int64_t i = 0; i < (int64_t)ne; i++) {
            if (!ready) { work_init(&w, n, limit); ready = 1; }
            rings(E[i].home, limit, &w, n);
            E[i].versions = compare_journal(E[i].home, E[i].body, E[i].len, &w, &E[i].seals);
            if (E[i].versions < 0) jbad++;
            /* a full journal ends at the eccentricity; a named observer's at its radius or one short of it */
            else if (full ? E[i].versions != w.ecc + 1 : (E[i].versions != radius + 1 && E[i].versions != radius)) jbad++;
        }
    }
    bad |= jbad != 0;

    /* ---- every home of a full run */
    uint64_t checked = 0, heq = 0, veq = 0;
    uint32_t vmin = OUT, vmax = 0;
    if (full) {
        size_t hb = 0, lb = 0;
        uint64_t *hash = read_file(dir, "collections.u64", &hb);
        uint32_t *last = read_file(dir, "last_version.u32", &lb);
        REQUIRE(hash && last && hb == 8 * n && lb == 4 * n, "collections.u64 or last_version.u32 missing or of the wrong size");
#pragma omp parallel reduction(+ : checked, heq, veq) reduction(min : vmin) reduction(max : vmax)
        {
            Work w;
            work_init(&w, n, -1);
#pragma omp for schedule(dynamic, 16)
            for (int64_t h = 0; h < (int64_t)n; h += stride) {
                rings((uint32_t)h, -1, &w, n);
                checked++;
                heq += digest((uint32_t)h, &w) == hash[h];
                veq += last[h] == 4 + (uint32_t)w.ecc;
                uint32_t v = 4 + (uint32_t)w.ecc;
                if (v < vmin) vmin = v;
                if (v > vmax) vmax = v;
            }
        }
        bad |= heq != checked || veq != checked;
    }

    printf("{\"check\":\"contact distance by breadth-first search\",\"mode\":\"%s\",\"level\":%d,\"homes\":%" PRIu64 ",", face ? "face" : "sphere", level, n);
    if (full) printf("\"delivery\":\"full\",\"stride\":%ld,\"homes_checked\":%" PRIu64 ",\"digests_equal\":%" PRIu64 ",\"last_versions_equal\":%" PRIu64 ",\"last_version_min\":%u,\"last_version_max\":%u,", stride, checked, heq, veq, vmin, vmax);
    else printf("\"delivery\":\"named observers\",\"radius\":%ld,", radius);
    printf("\"journals\":%zu,\"journals_equal\":%zu,", ne, ne - (size_t)jbad);
    if (nall) printf("\"journals_of_every_home\":%zu,", nall);
    printf("\"named\":[");
    int first = 1;
    for (size_t i = 0; i < ne && ne - nall <= 64; i++) {
        if (all && E[i].body >= all && E[i].body < all + allbytes / 4) continue;
        printf("%s{\"home\":%u,\"versions\":%ld,\"last_version\":%ld,\"seals\":%" PRIu64 "}", first ? "" : ",", E[i].home, E[i].versions, E[i].versions + 3, E[i].seals);
        first = 0;
    }
    printf("],\"ok\":%s,\"threads\":%d,\"seconds\":%.1f}\n", bad ? "false" : "true", nthreads, now() - t0);
    return bad;
}
