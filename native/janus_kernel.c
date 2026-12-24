/* Janus v1 settlement kernel.
 *
 * Executes the moves of model/candidate_laws/janus (law.py, network.py) on a
 * screen of any level: the three replies of every home through signed pulses,
 * the seal, and the growth of collections by union with the neighbours'
 * collections of the same radius. No reply is computed by the direct sign
 * formula and no collection is computed from contact distance.
 *
 *   sphere mode   the complete screen of level L (20 * 4^L homes), Screen(L) numbering
 *   face mode     one triangle refined k times: the homes 4^A - 4^k + local of the
 *                 level-A screen, i.e. the surroundings of the centre of parent face 0
 *
 *   --full        every home collects until a union adds nothing (the law's own end)
 *   --radius R    named observers collect to radius R; a home at distance d from one
 *                 of them collects to radius R - d. Every move made is an enabled move
 *                 of the law, so the records are a prefix of the full settlement.
 *
 * Supplied above 80 homes: the law's atlas gives no local frames. A pulse is then
 * required to carry its signed code unchanged in all 3,600 ordered pairs of the sixty
 * frames, as computed by the reference actuator (PULSE table, see gen_tables.py).
 * At 20 and 80 homes every pulse uses the frame pair of its contact from the atlas.
 *
 * Build: cc -O3 -march=native -fopenmp -o janus_kernel janus_kernel.c
 */
#define _GNU_SOURCE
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
    fprintf(stderr, "janus_kernel: ");
    vfprintf(stderr, fmt, ap);
    fprintf(stderr, "\n");
    va_end(ap);
    exit(1);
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
static void *xcalloc(size_t n, size_t s) {
    void *p = calloc(n ? n : 1, s);
    REQUIRE(p, "out of memory (%zu x %zu bytes)", n, s);
    return p;
}

/* ---------------------------------------------------------------- SHA-512 */
static const uint64_t K512[80] = {
    0x428a2f98d728ae22ULL, 0x7137449123ef65cdULL, 0xb5c0fbcfec4d3b2fULL, 0xe9b5dba58189dbbcULL,
    0x3956c25bf348b538ULL, 0x59f111f1b605d019ULL, 0x923f82a4af194f9bULL, 0xab1c5ed5da6d8118ULL,
    0xd807aa98a3030242ULL, 0x12835b0145706fbeULL, 0x243185be4ee4b28cULL, 0x550c7dc3d5ffb4e2ULL,
    0x72be5d74f27b896fULL, 0x80deb1fe3b1696b1ULL, 0x9bdc06a725c71235ULL, 0xc19bf174cf692694ULL,
    0xe49b69c19ef14ad2ULL, 0xefbe4786384f25e3ULL, 0x0fc19dc68b8cd5b5ULL, 0x240ca1cc77ac9c65ULL,
    0x2de92c6f592b0275ULL, 0x4a7484aa6ea6e483ULL, 0x5cb0a9dcbd41fbd4ULL, 0x76f988da831153b5ULL,
    0x983e5152ee66dfabULL, 0xa831c66d2db43210ULL, 0xb00327c898fb213fULL, 0xbf597fc7beef0ee4ULL,
    0xc6e00bf33da88fc2ULL, 0xd5a79147930aa725ULL, 0x06ca6351e003826fULL, 0x142929670a0e6e70ULL,
    0x27b70a8546d22ffcULL, 0x2e1b21385c26c926ULL, 0x4d2c6dfc5ac42aedULL, 0x53380d139d95b3dfULL,
    0x650a73548baf63deULL, 0x766a0abb3c77b2a8ULL, 0x81c2c92e47edaee6ULL, 0x92722c851482353bULL,
    0xa2bfe8a14cf10364ULL, 0xa81a664bbc423001ULL, 0xc24b8b70d0f89791ULL, 0xc76c51a30654be30ULL,
    0xd192e819d6ef5218ULL, 0xd69906245565a910ULL, 0xf40e35855771202aULL, 0x106aa07032bbd1b8ULL,
    0x19a4c116b8d2d0c8ULL, 0x1e376c085141ab53ULL, 0x2748774cdf8eeb99ULL, 0x34b0bcb5e19b48a8ULL,
    0x391c0cb3c5c95a63ULL, 0x4ed8aa4ae3418acbULL, 0x5b9cca4f7763e373ULL, 0x682e6ff3d6b2b8a3ULL,
    0x748f82ee5defb2fcULL, 0x78a5636f43172f60ULL, 0x84c87814a1f0ab72ULL, 0x8cc702081a6439ecULL,
    0x90befffa23631e28ULL, 0xa4506cebde82bde9ULL, 0xbef9a3f7b2c67915ULL, 0xc67178f2e372532bULL,
    0xca273eceea26619cULL, 0xd186b8c721c0c207ULL, 0xeada7dd6cde0eb1eULL, 0xf57d4f7fee6ed178ULL,
    0x06f067aa72176fbaULL, 0x0a637dc5a2c898a6ULL, 0x113f9804bef90daeULL, 0x1b710b35131c471bULL,
    0x28db77f523047d84ULL, 0x32caab7b40c72493ULL, 0x3c9ebe0a15c9bebcULL, 0x431d67c49c100d4cULL,
    0x4cc5d4becb3e42b6ULL, 0x597f299cfc657e2aULL, 0x5fcb6fab3ad6faecULL, 0x6c44198c4a475817ULL};

#define ROR64(x, n) (((x) >> (n)) | ((x) << (64 - (n))))

static void sha512_block(uint64_t s[8], const uint8_t *p) {
    uint64_t w[80], a, b, c, d, e, f, g, h;
    for (int i = 0; i < 16; i++) {
        uint64_t v = 0;
        for (int j = 0; j < 8; j++) v = (v << 8) | p[8 * i + j];
        w[i] = v;
    }
    for (int i = 16; i < 80; i++) {
        uint64_t s0 = ROR64(w[i - 15], 1) ^ ROR64(w[i - 15], 8) ^ (w[i - 15] >> 7);
        uint64_t s1 = ROR64(w[i - 2], 19) ^ ROR64(w[i - 2], 61) ^ (w[i - 2] >> 6);
        w[i] = w[i - 16] + s0 + w[i - 7] + s1;
    }
    a = s[0]; b = s[1]; c = s[2]; d = s[3]; e = s[4]; f = s[5]; g = s[6]; h = s[7];
    for (int i = 0; i < 80; i++) {
        uint64_t S1 = ROR64(e, 14) ^ ROR64(e, 18) ^ ROR64(e, 41);
        uint64_t ch = (e & f) ^ (~e & g);
        uint64_t t1 = h + S1 + ch + K512[i] + w[i];
        uint64_t S0 = ROR64(a, 28) ^ ROR64(a, 34) ^ ROR64(a, 39);
        uint64_t mj = (a & b) ^ (a & c) ^ (b & c);
        uint64_t t2 = S0 + mj;
        h = g; g = f; f = e; e = d + t1; d = c; c = b; b = a; a = t1 + t2;
    }
    s[0] += a; s[1] += b; s[2] += c; s[3] += d; s[4] += e; s[5] += f; s[6] += g; s[7] += h;
}

static void sha512(const uint8_t *msg, size_t n, uint8_t out[64]) {
    uint64_t s[8] = {0x6a09e667f3bcc908ULL, 0xbb67ae8584caa73bULL, 0x3c6ef372fe94f82bULL,
                     0xa54ff53a5f1d36f1ULL, 0x510e527fade682d1ULL, 0x9b05688c2b3e6c1fULL,
                     0x1f83d9abfb41bd6bULL, 0x5be0cd19137e2179ULL};
    size_t i = 0;
    for (; i + 128 <= n; i += 128) sha512_block(s, msg + i);
    uint8_t tail[256];
    size_t r = n - i;
    memset(tail, 0, sizeof tail);
    memcpy(tail, msg + i, r);
    tail[r] = 0x80;
    size_t total = (r + 1 + 16 <= 128) ? 128 : 256;
    uint64_t bits = (uint64_t)n * 8;
    for (int j = 0; j < 8; j++) tail[total - 1 - j] = (uint8_t)(bits >> (8 * j));
    for (size_t j = 0; j < total; j += 128) sha512_block(s, tail + j);
    for (int k = 0; k < 8; k++)
        for (int j = 0; j < 8; j++) out[8 * k + j] = (uint8_t)(s[k] >> (56 - 8 * j));
}

/* ------------------------------------------- Python's random.Random(str) */
#define MT_N 624
#define MT_M 397
typedef struct {
    uint32_t mt[MT_N];
    int idx;
} MT;

static void mt_init_genrand(MT *m, uint32_t s) {
    m->mt[0] = s;
    for (int i = 1; i < MT_N; i++)
        m->mt[i] = 1812433253U * (m->mt[i - 1] ^ (m->mt[i - 1] >> 30)) + (uint32_t)i;
    m->idx = MT_N;
}

static void mt_init_by_array(MT *m, const uint32_t *key, int len) {
    mt_init_genrand(m, 19650218U);
    uint32_t *mt = m->mt;
    int i = 1, j = 0;
    int k = MT_N > len ? MT_N : len;
    for (; k; k--) {
        mt[i] = (mt[i] ^ ((mt[i - 1] ^ (mt[i - 1] >> 30)) * 1664525U)) + key[j] + (uint32_t)j;
        i++; j++;
        if (i >= MT_N) { mt[0] = mt[MT_N - 1]; i = 1; }
        if (j >= len) j = 0;
    }
    for (k = MT_N - 1; k; k--) {
        mt[i] = (mt[i] ^ ((mt[i - 1] ^ (mt[i - 1] >> 30)) * 1566083941U)) - (uint32_t)i;
        i++;
        if (i >= MT_N) { mt[0] = mt[MT_N - 1]; i = 1; }
    }
    mt[0] = 0x80000000U;
    m->idx = MT_N;
}

static uint32_t mt_u32(MT *m) {
    uint32_t *mt = m->mt, y;
    if (m->idx >= MT_N) {
        int kk;
        for (kk = 0; kk < MT_N - MT_M; kk++) {
            y = (mt[kk] & 0x80000000U) | (mt[kk + 1] & 0x7fffffffU);
            mt[kk] = mt[kk + MT_M] ^ (y >> 1) ^ ((y & 1U) ? 0x9908b0dfU : 0U);
        }
        for (; kk < MT_N - 1; kk++) {
            y = (mt[kk] & 0x80000000U) | (mt[kk + 1] & 0x7fffffffU);
            mt[kk] = mt[kk + (MT_M - MT_N)] ^ (y >> 1) ^ ((y & 1U) ? 0x9908b0dfU : 0U);
        }
        y = (mt[MT_N - 1] & 0x80000000U) | (mt[0] & 0x7fffffffU);
        mt[MT_N - 1] = mt[MT_M - 1] ^ (y >> 1) ^ ((y & 1U) ? 0x9908b0dfU : 0U);
        m->idx = 0;
    }
    y = mt[m->idx++];
    y ^= y >> 11;
    y ^= (y << 7) & 0x9d2c5680U;
    y ^= (y << 15) & 0xefc60000U;
    y ^= y >> 18;
    return y;
}

/* random.seed(str): the integer of the string bytes followed by their SHA-512,
 * big-endian, handed to init_by_array in 32-bit words, least significant first. */
static void py_seed_str(MT *m, const char *s, size_t n) {
    uint8_t buf[512];
    uint32_t key[160];
    REQUIRE(n + 64 <= sizeof buf, "seed string too long");
    memcpy(buf, s, n);
    sha512((const uint8_t *)s, n, buf + n);
    size_t total = n + 64;
    int len = (int)((total + 3) / 4);
    for (int i = 0; i < len; i++) {
        uint32_t w = 0;
        for (int b = 0; b < 4; b++) {
            long pos = (long)total - 4 * (i + 1) + b;
            w = (w << 8) | (pos >= 0 ? buf[pos] : 0);
        }
        key[i] = w;
    }
    mt_init_by_array(m, key, len);
}

/* random.randrange(12): four bits, redrawn while not below twelve */
static inline int rand12(MT *m) {
    uint32_t r;
    do r = mt_u32(m) >> 28; while (r >= 12);
    return (int)r;
}
/* random.getrandbits(64): two words, low word first */
static inline uint64_t rand64(MT *m) {
    uint64_t lo = mt_u32(m), hi = mt_u32(m);
    return lo | (hi << 32);
}

/* -------------------------------------- decimal home index with an offset */
typedef struct {
    uint32_t l[24];
    int n;
} Big; /* base 1e9, little-endian */

static void big_mul(Big *b, uint32_t m) {
    uint64_t c = 0;
    for (int i = 0; i < b->n; i++) {
        uint64_t t = (uint64_t)b->l[i] * m + c;
        b->l[i] = (uint32_t)(t % 1000000000ULL);
        c = t / 1000000000ULL;
    }
    if (c) b->l[b->n++] = (uint32_t)c;
    REQUIRE(b->n < 23, "index too large");
}
static void big_pow4(Big *b, int e) {
    b->n = 1;
    b->l[0] = 1;
    for (int i = 0; i < e; i++) big_mul(b, 4);
}
static void big_sub(Big *a, const Big *b) { /* a -= b, a >= b */
    int64_t c = 0;
    for (int i = 0; i < a->n; i++) {
        int64_t t = (int64_t)a->l[i] - (i < b->n ? b->l[i] : 0) - c;
        c = t < 0;
        if (t < 0) t += 1000000000LL;
        a->l[i] = (uint32_t)t;
    }
    while (a->n > 0 && a->l[a->n - 1] == 0) a->n--;
}
static int big_print_plus(const Big *b, uint64_t add, char *out) {
    uint32_t l[26];
    int n = b->n;
    uint64_t c = add;
    for (int i = 0; i < n; i++) {
        uint64_t t = (uint64_t)b->l[i] + c % 1000000000ULL;
        c /= 1000000000ULL;
        if (t >= 1000000000ULL) { t -= 1000000000ULL; c += 1; }
        l[i] = (uint32_t)t;
    }
    while (c) { l[n++] = (uint32_t)(c % 1000000000ULL); c /= 1000000000ULL; }
    if (n == 0) { out[0] = '0'; out[1] = 0; return 1; }
    int len = sprintf(out, "%u", l[n - 1]);
    for (int i = n - 2; i >= 0; i--) len += sprintf(out + len, "%09u", l[i]);
    return len;
}

/* ----------------------------------------------------------------- screen */
static uint32_t *ACROSS; /* [n][3] */
static uint8_t *BACK;    /* [n][3] */
static uint64_t NH;      /* homes of the screen */

/* Children of home H are 4H..4H+3 with corners (a,x,z), (b,y,x), (c,z,y), (x,y,z),
 * x, y, z the midpoints of sides 0, 1, 2 (hinge/screen.py). Side k of the parent
 * splits into its start half (child k, side 0) and its end half (child k+1, side 2);
 * the start half of one home is the end half of its neighbour. */
static void refine(uint64_t n, const uint32_t *ac, const uint8_t *bk, uint32_t *nac, uint8_t *nbk) {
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
}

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
        refine(n, ac, bk, nac, nbk);
        free(ac); free(bk);
        ac = nac; bk = nbk; n *= 4;
    }
    ACROSS = ac; BACK = bk; NH = n;
}

/* ------------------------------------------------------------ the exchange */
/* A page is one byte: bit 0 x > 0, bit 1 y > 0, bit 2 w > 0, bits 3..6 the request q. */
#define PAGE(x, q, y, w) ((uint8_t)(((x) > 0) | (((y) > 0) << 1) | (((w) > 0) << 2) | ((q) << 3)))
#define PAGE_X(p) (((p) & 1) ? 1 : -1)
#define PAGE_Y(p) (((p) & 2) ? 1 : -1)
#define PAGE_W(p) (((p) & 4) ? 1 : -1)
#define PAGE_Q(p) (((p) >> 3) & 15)
#define NOPAGE 0xFF

static int USE_ATLAS;                    /* 1 at levels 0 and 1 in sphere mode */
static const unsigned char (*FRAMES)[3][4]; /* per home and slot: f,g for h->j; f,g for j->h */

/* One signed pulse. With the atlas: the entry of the reference actuator for this
 * frame pair. Without: the code must be carried in every ordered frame pair. */
static inline int pulse(int f, int g, int code) {
    if (f >= 0) return PULSE[(f * 60 + g) * 24 + code];
    REQUIRE(CARRIED[code], "code %d is not carried in every frame pair", code);
    return code;
}
#define CODE(p, w) (2 * (p) + ((w) > 0))
#define CODE_P(c) ((c) >> 1)
#define CODE_W(c) (((c) & 1) ? 1 : -1)

typedef struct {
    uint8_t *pages;   /* [n][3] the author's own pages */
    uint8_t *opening; /* [n][4] opening direction and the three poles (private input) */
    uint8_t *inbox;   /* [n][3][3] receipt slot per neighbour: the neighbour's pages so far */
    uint8_t *inlen;   /* [n][3] pages in each receipt slot */
} Book;

static Big OFFSET;
static uint64_t SEED;

static void home_input(uint64_t local, int *p0, int q[3], int u[3]) {
    char idx[256], s[400];
    MT m;
    big_print_plus(&OFFSET, local, idx);
    int n = snprintf(s, sizeof s, "two reports/%" PRIu64 "/%s", SEED, idx);
    py_seed_str(&m, s, (size_t)n);
    *p0 = rand12(&m);
    for (int k = 0; k < 3; k++) {
        q[k] = rand12(&m);
        (void)rand12(&m);
        (void)rand12(&m);
    }
    for (int k = 0; k < 3; k++) {
        n = snprintf(s, sizeof s, "shared probe/%" PRIu64 "/%s/%d", SEED, idx, k);
        py_seed_str(&m, s, (size_t)n);
        uint64_t t = rand64(&m);
        int pole = 11;
        for (int i = 0; i < 11; i++) {
            if (t < CUT[q[k]][i]) { pole = i; break; }
            REQUIRE(!(t == CUT[q[k]][i] && STRICT[q[k]][i]),
                    "home %" PRIu64 " slot %d: ticket on a pole boundary, the exact sampler needs a second block", local, k);
        }
        u[k] = pole;
    }
}

/* The three replies of home h, in slot order. Returns the pulses sent.
 * With B == NULL only the home's own input and pages are computed (--tape). */
static int replies(uint64_t h, Book *B, int *tape) {
    int p0, q[3], u[3], pulses = 0;
    home_input(h, &p0, q, u);
    if (B) B->opening[4 * h] = (uint8_t)p0;
    if (tape) tape[0] = p0;
    int p = p0;
    uint8_t own[3];
    for (int k = 0; k < 3; k++) {
        if (B) B->opening[4 * h + 1 + k] = (uint8_t)u[k];
        if (tape) { tape[1 + k] = q[k]; tape[4 + k] = u[k]; }
        uint32_t j = B ? ACROSS[3 * h + k] : 0;
        REQUIRE(j != OUT, "home %" PRIu64 " has no neighbour on side %d", h, k);
        int fo = -1, go = -1, fi = -1, gi = -1;
        if (B && USE_ATLAS) { fo = FRAMES[h][k][0]; go = FRAMES[h][k][1]; fi = FRAMES[h][k][2]; gi = FRAMES[h][k][3]; }
        /* service: the neighbour asks q, the author reports two signs, the neighbour decides */
        int req = pulse(fi, gi, CODE(q[k], 1)); pulses++;
        REQUIRE(req == CODE(q[k], 1), "request changed in transit");
        int rq = CODE_P(req);
        int x = SIDE[p][u[k]], y = SIDE[rq][u[k]];
        int first = pulse(fo, go, CODE(rq, x)), second = pulse(fo, go, CODE(rq, y)); pulses += 2;
        int a = CODE_W(first), b = CODE_W(second);
        int w = (a == b) ? 1 : -1;
        int ret = pulse(fi, gi, CODE(q[k], w)); pulses++;
        REQUIRE(CODE_P(first) == q[k] && CODE_P(second) == q[k] && CODE_P(ret) == q[k], "direction changed in transit");
        REQUIRE(a == x && b == y && CODE_W(ret) == w, "sign changed in transit");
        own[k] = PAGE(a, q[k], b, w);
        if (tape) tape[7 + k] = own[k];
        /* relay: the author's earlier pages, three signed pulses each, then the new page */
        uint8_t scratch[3];
        int slot = B ? BACK[3 * h + k] : 0;
        uint8_t *in = B ? B->inbox + 9 * (uint64_t)j + 3 * slot : scratch;
        for (int e = 0; e < k; e++) {
            int qq = PAGE_Q(own[e]);
            int ra = pulse(fo, go, CODE(qq, PAGE_X(own[e])));
            int rb = pulse(fo, go, CODE(qq, PAGE_Y(own[e])));
            int rc = pulse(fo, go, CODE(qq, PAGE_W(own[e])));
            pulses += 3;
            REQUIRE(CODE_P(ra) == qq && CODE_P(rb) == qq && CODE_P(rc) == qq, "direction changed in relay");
            in[e] = PAGE(CODE_W(ra), qq, CODE_W(rb), CODE_W(rc));
        }
        in[k] = own[k];
        if (B) {
            B->inlen[3 * (uint64_t)j + slot] = (uint8_t)(k + 1);
            B->pages[3 * h + k] = own[k];
        }
        /* working memory: keep the requested direction on agreement, reverse it otherwise */
        p = w > 0 ? q[k] : OPP[q[k]];
        REQUIRE(SIDE[p][u[k]] == a, "updated direction disagrees with the first report");
    }
    return pulses;
}

/* A home seals when its three replies and its three receipt slots are filled. The
 * receipt from neighbour j holds j's pages up to the slot in which j answered h. */
static int seal(uint64_t h, const Book *B) {
    for (int k = 0; k < 3; k++) {
        if (B->pages[3 * h + k] == NOPAGE) return 0;
        uint32_t j = ACROSS[3 * h + k];
        if (j == OUT) return 0;
        int m = BACK[3 * h + k];
        if (B->inlen[3 * h + k] != m + 1) return 0;
        for (int e = 0; e <= m; e++)
            REQUIRE(B->inbox[9 * h + 3 * k + e] == B->pages[3 * (uint64_t)j + e],
                    "receipt of home %" PRIu64 " differs from the author's page", h);
    }
    return 1;
}

/* ------------------------------------------------------------- collections */
typedef struct {
    uint32_t a, b;
} Run; /* homes a..b-1 */
typedef struct {
    Run *p;
    uint32_t n;
    uint64_t cnt;
} Set;

#define CHUNK_RUNS (1u << 22)
typedef struct Chunk {
    struct Chunk *next;
    size_t cap, used;
    Run runs[];
} Chunk;
typedef struct {
    Chunk *head, *cur;
    size_t bytes;
} Arena;

static Run *arena_reserve(Arena *A, size_t n) {
    Chunk *c = A->cur;
    while (c && c->cap - c->used < n) {
        if (!c->next) break;
        c = c->next;
        c->used = 0;
    }
    if (!c || c->cap - c->used < n) {
        size_t cap = n > CHUNK_RUNS ? n : CHUNK_RUNS;
        Chunk *x = xmalloc(sizeof(Chunk) + cap * sizeof(Run));
        x->next = NULL; x->cap = cap; x->used = 0;
        A->bytes += cap * sizeof(Run);
        if (c) { x->next = c->next; c->next = x; } else A->head = x;
        c = x;
    }
    A->cur = c;
    return c->runs + c->used;
}
static void arena_commit(Arena *A, size_t n) { A->cur->used += n; }
static void arena_reset(Arena *A) {
    A->cur = A->head;
    if (A->head) A->head->used = 0;
}

/* Union of up to four sorted run lists. */
static uint32_t unite(const Set *in, int k, Run *out, uint64_t *cnt) {
    uint32_t idx[4] = {0, 0, 0, 0}, n = 0;
    uint64_t total = 0;
    int have = 0;
    Run cur = {0, 0};
    for (;;) {
        int best = -1;
        uint32_t lo = 0;
        for (int i = 0; i < k; i++)
            if (idx[i] < in[i].n && (best < 0 || in[i].p[idx[i]].a < lo)) { best = i; lo = in[i].p[idx[i]].a; }
        if (best < 0) break;
        Run r = in[best].p[idx[best]++];
        if (have && r.a <= cur.b) {
            if (r.b > cur.b) cur.b = r.b;
        } else {
            if (have) { out[n++] = cur; total += cur.b - cur.a; }
            cur = r; have = 1;
        }
    }
    if (have) { out[n++] = cur; total += cur.b - cur.a; }
    *cnt = total;
    return n;
}

/* The homes of `big` that are not in `small` (small is a subset of big). */
typedef void (*run_sink)(void *ctx, uint32_t a, uint32_t b);
static void difference(const Set *big, const Set *small, run_sink f, void *ctx) {
    uint32_t j = 0;
    for (uint32_t i = 0; i < big->n; i++) {
        uint32_t a = big->p[i].a, b = big->p[i].b;
        while (j < small->n && small->p[j].b <= a) j++;
        uint32_t jj = j;
        while (jj < small->n && small->p[jj].a < b) {
            if (small->p[jj].a > a) f(ctx, a, small->p[jj].a);
            a = small->p[jj].b;
            jj++;
        }
        if (a < b) f(ctx, a, b);
    }
}

static inline uint64_t mix64(uint64_t z) {
    z += 0x9e3779b97f4a7c15ULL;
    z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
    z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
    return z ^ (z >> 31);
}

typedef struct {
    uint32_t *d;
    size_t n, cap;
} Vec;
static void vec_push(Vec *v, uint32_t x) {
    if (v->n == v->cap) {
        v->cap = v->cap ? 2 * v->cap : 1024;
        v->d = realloc(v->d, v->cap * sizeof *v->d);
        REQUIRE(v->d, "out of memory");
    }
    v->d[v->n++] = x;
}

typedef struct {
    uint64_t *hash; /* running digest of this home's arrivals, or NULL */
    Vec *journal;   /* journal of a named home, or NULL */
    uint64_t runs;
} Sink;
static void sink_run(void *ctx, uint32_t a, uint32_t b) {
    Sink *s = ctx;
    if (s->hash) *s->hash = mix64(*s->hash ^ (((uint64_t)a << 32) | b));
    if (s->journal) { vec_push(s->journal, a); vec_push(s->journal, b); }
    s->runs++;
}

/* --------------------------------------------------------------------- main */
static void write_file(const char *dir, const char *name, const void *p, size_t n) {
    char path[1024];
    snprintf(path, sizeof path, "%s/%s", dir, name);
    FILE *f = fopen(path, "wb");
    REQUIRE(f, "cannot write %s", path);
    REQUIRE(fwrite(p, 1, n, f) == n, "short write to %s", path);
    fclose(f);
}

int main(int argc, char **argv) {
    int face = 0, level = -1, label = -1, full = 0, noatlas = 0, nbr = 0, all = 0;
    long radius = -1;
    const char *out = NULL, *seeds = "321", *named = "0", *tape = NULL;
    for (int i = 1; i < argc; i++) {
        if (!strcmp(argv[i], "--mode") && i + 1 < argc) face = !strcmp(argv[++i], "face");
        else if (!strcmp(argv[i], "--level") && i + 1 < argc) level = atoi(argv[++i]);
        else if (!strcmp(argv[i], "--label-level") && i + 1 < argc) label = atoi(argv[++i]);
        else if (!strcmp(argv[i], "--seeds") && i + 1 < argc) seeds = argv[++i];
        else if (!strcmp(argv[i], "--named") && i + 1 < argc) named = argv[++i];
        else if (!strcmp(argv[i], "--neighbours")) nbr = 1;
        else if (!strcmp(argv[i], "--radius") && i + 1 < argc) radius = atol(argv[++i]);
        else if (!strcmp(argv[i], "--full")) full = 1;
        else if (!strcmp(argv[i], "--no-atlas")) noatlas = 1;
        else if (!strcmp(argv[i], "--out") && i + 1 < argc) out = argv[++i];
        else if (!strcmp(argv[i], "--tape") && i + 1 < argc) tape = argv[++i];
        else die("unknown argument %s", argv[i]);
    }
    if (tape) {
        /* own input and pages of single homes, without a screen: for checks of the tape */
        REQUIRE(level >= 0, "--tape needs --level");
        if (face) {
            Big sub;
            REQUIRE(label >= level, "face mode needs --label-level >= --level");
            big_pow4(&OFFSET, label);
            big_pow4(&sub, level);
            big_sub(&OFFSET, &sub);
        } else OFFSET.n = 0;
        char *sc = strdup(seeds), *ss = NULL;
        printf("[");
        int first = 1;
        for (char *st = strtok_r(sc, ",", &ss); st; st = strtok_r(NULL, ",", &ss)) {
            SEED = strtoull(st, NULL, 10);
            char *tc = strdup(tape), *ts = NULL;
            for (char *t = strtok_r(tc, ",", &ts); t; t = strtok_r(NULL, ",", &ts)) {
                uint64_t local = strtoull(t, NULL, 10);
                int v[10];
                char idx[256];
                replies(local, NULL, v);
                big_print_plus(&OFFSET, local, idx);
                printf("%s{\"seed\":%" PRIu64 ",\"home\":\"%s\",\"opening\":%d,\"requests\":[%d,%d,%d],\"poles\":[%d,%d,%d],\"pages\":[",
                       first ? "" : ",", SEED, idx, v[0], v[1], v[2], v[3], v[4], v[5], v[6]);
                for (int k = 0; k < 3; k++)
                    printf("%s[%d,%d,%d,%d]", k ? "," : "", PAGE_X(v[7 + k]), PAGE_Q(v[7 + k]), PAGE_Y(v[7 + k]), PAGE_W(v[7 + k]));
                printf("]}");
                first = 0;
            }
            free(tc);
        }
        printf("]\n");
        return 0;
    }
    REQUIRE(level >= 0 && out, "usage: --mode sphere|face --level L [--label-level A] --seeds a,b --named 0,centre,last|all [--neighbours] (--full | --radius R) --out DIR");
    REQUIRE(full != (radius >= 0), "give exactly one of --full and --radius");
    REQUIRE(!(face && full), "a face is no closed screen: use --radius");
    double t0 = now();

    /* the pulse table certifies CARRIED */
    for (int c = 0; c < 24; c++) {
        int ok = 1;
        for (int fg = 0; fg < 3600; fg++) ok &= PULSE[fg * 24 + c] == c;
        REQUIRE(ok == CARRIED[c], "pulse table and carried flags disagree");
    }

    build_screen(face, level);
    uint64_t n = NH;
    USE_ATLAS = !face && level <= 1 && !noatlas;
    FRAMES = level == 0 ? FRAME_L0 : FRAME_L1;
    if (face) {
        REQUIRE(label >= level, "face mode needs --label-level >= --level");
        Big sub;
        big_pow4(&OFFSET, label);
        big_pow4(&sub, level);
        big_sub(&OFFSET, &sub);
    } else {
        OFFSET.n = 0;
    }
    double t_screen = now() - t0;

    /* named observers */
    uint32_t centre = (uint32_t)((face ? n : n / 20) - 1);
    Vec obs = {0};
    if (!strcmp(named, "all")) {
        all = 1;
        REQUIRE(n <= 100000, "--named all is for small screens");
        for (uint64_t h = 0; h < n; h++) vec_push(&obs, (uint32_t)h);
    } else {
        char *copy = strdup(named), *save = NULL;
        for (char *t = strtok_r(copy, ",", &save); t; t = strtok_r(NULL, ",", &save)) {
            uint32_t h = !strcmp(t, "centre") ? centre : !strcmp(t, "last") ? (uint32_t)(n - 1) : (uint32_t)strtoull(t, NULL, 10);
            REQUIRE(h < n, "named home outside the screen");
            int dup = 0;
            for (size_t i = 0; i < obs.n; i++) dup |= obs.d[i] == h;
            if (!dup) vec_push(&obs, h);
        }
        free(copy);
    }
    size_t nprimary = obs.n;
    if (nbr)
        for (size_t i = 0; i < nprimary; i++)
            for (int k = 0; k < 3; k++) {
                uint32_t j = ACROSS[3 * (uint64_t)obs.d[i] + k];
                int dup = j == OUT;
                for (size_t x = 0; x < obs.n; x++) dup |= obs.d[x] == j;
                if (!dup) vec_push(&obs, j);
            }

    /* target radius of every home: T = max over primary observers of R - distance */
    int32_t *T = NULL;
    uint8_t *need = NULL; /* homes that reply (face mode: within R+1) */
    uint32_t *members = NULL, *pos = NULL;
    uint64_t nmem = 0;
    if (!full) {
        T = xmalloc(n * sizeof *T);
        for (uint64_t h = 0; h < n; h++) T[h] = -2;
        uint32_t *queue = xmalloc(n * sizeof *queue);
        int32_t *dist = xmalloc(n * sizeof *dist);
        for (uint64_t h = 0; h < n; h++) dist[h] = -1;
        for (size_t i = 0; i < nprimary; i++) {
            uint64_t head = 0, tail = 0;
            queue[tail++] = obs.d[i];
            dist[obs.d[i]] = 0;
            while (head < tail) {
                uint32_t h = queue[head++];
                int32_t d = dist[h];
                int32_t t = (int32_t)radius - d; /* -1 for the ring that only replies */
                if (t > T[h]) T[h] = t;
                if (d == radius + 1) continue;
                for (int k = 0; k < 3; k++) {
                    uint32_t j = ACROSS[3 * (uint64_t)h + k];
                    if (j != OUT && dist[j] < 0) { dist[j] = d + 1; queue[tail++] = j; }
                }
            }
            for (uint64_t x = 0; x < tail; x++) dist[queue[x]] = -1;
        }
        free(queue); free(dist);
        for (uint64_t h = 0; h < n; h++) nmem += T[h] >= 0;
        members = xmalloc(nmem * sizeof *members);
        pos = xmalloc(n * sizeof *pos);
        uint64_t c = 0;
        for (uint64_t h = 0; h < n; h++) {
            pos[h] = OUT;
            if (T[h] >= 0) { pos[h] = (uint32_t)c; members[c++] = (uint32_t)h; }
        }
        if (face) {
            need = xmalloc(n);
            for (uint64_t h = 0; h < n; h++) need[h] = T[h] >= -1;
        }
    } else {
        nmem = n;
    }
    double t_target = now() - t0 - t_screen;

    /* ---- replies and seals, once per seed */
    Book B;
    B.pages = xmalloc(3 * n);
    B.opening = xmalloc(4 * n);
    B.inbox = xmalloc(9 * n);
    B.inlen = xmalloc(3 * n);
    uint8_t *sealed = xcalloc(n, 1);
    char name[256];
    char *scopy = strdup(seeds), *ssave = NULL;
    size_t statcap = 512 * (strlen(seeds) / 2 + 2); /* one entry per seed */
    char *statbuf = xmalloc(statcap);
    int statlen = 0, nseeds = 0;
    for (char *tok = strtok_r(scopy, ",", &ssave); tok; tok = strtok_r(NULL, ",", &ssave), nseeds++) {
        SEED = strtoull(tok, NULL, 10);
        double ts = now();
        memset(B.pages, NOPAGE, 3 * n);
        memset(B.opening, 0xFF, 4 * n);
        memset(B.inbox, NOPAGE, 9 * n);
        memset(B.inlen, 0, 3 * n);
        uint64_t pulses = 0, authors = 0, dis = 0, nsealed = 0;
#pragma omp parallel for schedule(dynamic, 4096) reduction(+ : pulses, authors)
        for (int64_t h = 0; h < (int64_t)n; h++) {
            if (need && !need[h]) continue;
            pulses += (uint64_t)replies((uint64_t)h, &B, NULL);
            authors++;
        }
        double tr = now() - ts;
#pragma omp parallel for schedule(static) reduction(+ : dis, nsealed)
        for (int64_t h = 0; h < (int64_t)n; h++) {
            int ok = (T && T[h] < 0 && face) ? 0 : seal((uint64_t)h, &B);
            if (nseeds == 0) sealed[h] = (uint8_t)ok;
            else REQUIRE(sealed[h] == ok, "sealing differs between seeds");
            nsealed += (uint64_t)ok;
            if (B.pages[3 * h] != NOPAGE)
                for (int k = 0; k < 3; k++) dis += PAGE_W(B.pages[3 * h + k]) < 0;
        }
        if (!face) REQUIRE(nsealed == n, "a home of the sphere did not seal");
        snprintf(name, sizeof name, "pages-%" PRIu64 ".bin", SEED);
        write_file(out, name, B.pages, 3 * n);
        snprintf(name, sizeof name, "opening-%" PRIu64 ".bin", SEED);
        write_file(out, name, B.opening, 4 * n);
        REQUIRE((size_t)statlen + 512 <= statcap, "too many seeds for the statistics buffer");
        statlen += snprintf(statbuf + statlen, statcap - statlen,
                            "%s{\"seed\":%" PRIu64 ",\"authors\":%" PRIu64 ",\"exchanges\":%" PRIu64
                            ",\"disagreements\":%" PRIu64 ",\"pulses\":%" PRIu64 ",\"sealed\":%" PRIu64
                            ",\"seconds_replies\":%.3f,\"seconds_seals\":%.3f}",
                            nseeds ? "," : "", SEED, authors, 3 * authors, dis, pulses, nsealed, tr, now() - ts - tr);
        fprintf(stderr, "seed %" PRIu64 ": %" PRIu64 " authors, %" PRIu64 " disagreements, %.1f s\n", SEED, authors, dis, now() - ts);
    }
    free(scopy);
    free(B.pages); free(B.opening); free(B.inbox); free(B.inlen);

    /* ---- collections: the first is the home's own seal, then unions with the neighbours */
    double tc = now();
    int nthreads = omp_get_max_threads();
    Arena *gen[2];
    gen[0] = xcalloc((size_t)nthreads, sizeof(Arena));
    gen[1] = xcalloc((size_t)nthreads, sizeof(Arena));
    Set *cur = xmalloc(nmem * sizeof *cur), *nxt = xmalloc(nmem * sizeof *nxt);
    uint8_t *state = xcalloc(nmem, 1); /* 0 unsealed, 1 live, 2 stopped with every seal */
    uint8_t *flag = xcalloc(nmem, 1);  /* this round: 1 grew, 2 stopped */
    uint32_t *rad = xcalloc(nmem, sizeof *rad);
    uint64_t *hash = full ? xcalloc(nmem, sizeof *hash) : NULL;
    int32_t *named_of = xmalloc(nmem * sizeof *named_of);
    for (uint64_t i = 0; i < nmem; i++) named_of[i] = -1;
    Vec *journal = xcalloc(obs.n, sizeof *journal);
    for (size_t i = 0; i < obs.n; i++) {
        uint32_t p = full ? obs.d[i] : pos[obs.d[i]];
        REQUIRE(p != OUT, "named home outside the collected region");
        named_of[p] = (int32_t)i;
    }
    Run *singles = xmalloc(nmem * sizeof *singles);
    uint64_t live = 0;
    for (uint64_t i = 0; i < nmem; i++) {
        uint32_t h = full ? (uint32_t)i : members[i];
        if (!sealed[h]) continue;
        state[i] = 1;
        live++;
        singles[i].a = h; singles[i].b = h + 1;
        cur[i].p = &singles[i]; cur[i].n = 1; cur[i].cnt = 1;
        if (hash) hash[i] = mix64(mix64(4) ^ (((uint64_t)h << 32) | (h + 1)));
        if (named_of[i] >= 0) {
            Vec *J = &journal[named_of[i]];
            vec_push(J, 4); vec_push(J, 1); vec_push(J, h); vec_push(J, h + 1);
        }
    }
    if (!full) REQUIRE(live == nmem, "a home of the collected region did not seal");
    Run whole = {0, (uint32_t)n};
    uint64_t growth = 0, stops = 0, runsteps = 0, maxruns = 0, peak = 0;
    uint32_t r = 0;
    for (;; r++) {
        Arena *dst = gen[(r + 1) & 1];
        for (int t = 0; t < nthreads; t++) arena_reset(&dst[t]);
        uint64_t done = 0, grew = 0, stopped = 0, steps = 0, mx = 0;
#pragma omp parallel for schedule(dynamic, 64) reduction(+ : done, grew, stopped, steps) reduction(max : mx)
        for (int64_t i = 0; i < (int64_t)nmem; i++) {
            if (state[i] != 1) continue;
            if (!full && T[members[i]] <= (int32_t)r) continue;
            uint32_t h = full ? (uint32_t)i : members[i];
            REQUIRE(rad[i] == r, "home %u is not at the radius of the round", h);
            Set in[4];
            int k = 0, complete = 0;
            in[k++] = cur[i];
            size_t reserve = cur[i].n;
            for (int s = 0; s < 3; s++) {
                uint32_t j = ACROSS[3 * (uint64_t)h + s];
                REQUIRE(j != OUT, "home %u lacks a neighbour", h);
                uint32_t pj = full ? j : pos[j];
                /* enabled only when every neighbour has reached this radius or stopped */
                REQUIRE(pj != OUT && state[pj] != 0, "home %u reads an unsealed neighbour", h);
                if (state[pj] == 2) { complete = 1; continue; }
                REQUIRE(rad[pj] == r, "home %u reads a neighbour at another radius", h);
                in[k++] = cur[pj];
                reserve += cur[pj].n;
            }
            Arena *A = &dst[omp_get_thread_num()];
            Set nw;
            if (complete) {
                nw.p = arena_reserve(A, 1);
                nw.p[0] = whole; nw.n = 1; nw.cnt = n;
                arena_commit(A, 1);
            } else {
                nw.p = arena_reserve(A, reserve);
                nw.n = unite(in, k, nw.p, &nw.cnt);
                arena_commit(A, nw.n);
                steps += reserve;
            }
            done++;
            if (nw.cnt == cur[i].cnt) {
                /* nothing new: the collection holds every seal of the screen */
                REQUIRE(full && nw.cnt == n, "home %u stopped before holding every seal", h);
                flag[i] = 2;
                stopped++;
            } else {
                Sink s = {hash ? &hash[i] : NULL, named_of[i] >= 0 ? &journal[named_of[i]] : NULL, 0};
                size_t at = 0;
                if (s.hash) *s.hash = mix64(*s.hash ^ (uint64_t)(5 + r));
                if (s.journal) { vec_push(s.journal, 5 + r); at = s.journal->n; vec_push(s.journal, 0); }
                if (s.hash || s.journal) difference(&nw, &cur[i], sink_run, &s);
                if (s.journal) s.journal->d[at] = (uint32_t)s.runs;
                nxt[i] = nw;
                flag[i] = 1;
                grew++;
                if (nw.n > mx) mx = nw.n;
            }
        }
        if (!done) break;
#pragma omp parallel for schedule(static)
        for (int64_t i = 0; i < (int64_t)nmem; i++) {
            if (flag[i] == 1) { cur[i] = nxt[i]; rad[i] = r + 1; }
            else if (flag[i] == 2) state[i] = 2;
            flag[i] = 0;
        }
        growth += grew; stops += stopped; runsteps += steps;
        if (mx > maxruns) maxruns = mx;
        uint64_t bytes = 0;
        for (int t = 0; t < nthreads; t++) bytes += gen[0][t].bytes + gen[1][t].bytes;
        if (bytes > peak) peak = bytes;
        if ((r & 63) == 63 || grew == 0)
            fprintf(stderr, "radius %u: %" PRIu64 " grew, %" PRIu64 " stopped, widest set %" PRIu64 " runs, %.1f GB, %.0f s\n",
                    r + 1, grew, stopped, mx, bytes / 1e9, now() - tc);
    }
    double t_coll = now() - tc;

    /* ---- records of the delivery */
    uint32_t maxver = 0, minver = OUT;
    if (full) {
        uint32_t *last = xmalloc(n * sizeof *last);
        for (uint64_t i = 0; i < n; i++) {
            REQUIRE(state[i] == 2, "a home did not finish");
            last[i] = 4 + rad[i];
            if (last[i] > maxver) maxver = last[i];
            if (last[i] < minver) minver = last[i];
        }
        write_file(out, "last_version.u32", last, n * sizeof *last);
        write_file(out, "collections.u64", hash, n * sizeof *hash);
        free(last);
    }
    if (!all)
        for (size_t i = 0; i < obs.n; i++) {
            snprintf(name, sizeof name, "journal-%u.u32", obs.d[i]);
            write_file(out, name, journal[i].d, journal[i].n * sizeof(uint32_t));
        }
    else {
        /* small screens: every journal in one file, each preceded by its home and length */
        Vec cat = {0};
        for (size_t i = 0; i < obs.n; i++) {
            vec_push(&cat, obs.d[i]);
            vec_push(&cat, (uint32_t)journal[i].n);
            for (size_t x = 0; x < journal[i].n; x++) vec_push(&cat, journal[i].d[x]);
        }
        write_file(out, "journals-all.u32", cat.d, cat.n * sizeof(uint32_t));
    }

    char off[256];
    big_print_plus(&OFFSET, 0, off);
    char path[1024];
    snprintf(path, sizeof path, "%s/kernel.json", out);
    FILE *f = fopen(path, "w");
    REQUIRE(f, "cannot write %s", path);
    fprintf(f, "{\"mode\":\"%s\",\"level\":%d,\"label_level\":%d,\"homes\":%" PRIu64 ",\"index_offset\":\"%s\",", face ? "face" : "sphere", level, face ? label : level, n, off);
    fprintf(f, "\"pulses\":\"%s\",\"pulse_table_sha256\":\"%s\",", USE_ATLAS ? "atlas frame pair of each contact" : "every ordered frame pair", TABLES_PULSE_SHA256);
    fprintf(f, "\"delivery\":\"%s\",\"radius\":%ld,\"collecting_homes\":%" PRIu64 ",", full ? "full" : "named observers", radius, nmem);
    fprintf(f, "\"growth_moves\":%" PRIu64 ",\"stop_checks\":%" PRIu64 ",\"rounds\":%u,\"run_steps\":%" PRIu64 ",\"widest_set_runs\":%" PRIu64 ",\"peak_set_bytes\":%" PRIu64 ",", growth, stops, r, runsteps, maxruns, peak);
    if (full) fprintf(f, "\"last_version_min\":%u,\"last_version_max\":%u,", minver, maxver);
    fprintf(f, "\"named\":[");
    for (size_t i = 0; i < obs.n; i++) {
        uint32_t p = full ? obs.d[i] : pos[obs.d[i]];
        fprintf(f, "%s{\"home\":%u,\"primary\":%s,\"last_version\":%u,\"finished\":%s}", i ? "," : "", obs.d[i], i < nprimary ? "true" : "false", 4 + rad[p], state[p] == 2 ? "true" : "false");
    }
    fprintf(f, "],\"seeds\":[%s],", statbuf);
    fprintf(f, "\"threads\":%d,\"seconds\":{\"screen\":%.3f,\"targets\":%.3f,\"collections\":%.3f,\"total\":%.3f}}\n", nthreads, t_screen, t_target, t_coll, now() - t0);
    fclose(f);
    fprintf(stderr, "done: %" PRIu64 " growth moves, %" PRIu64 " stops, %u rounds, %.1f s\n", growth, stops, r, now() - t0);
    return 0;
}
