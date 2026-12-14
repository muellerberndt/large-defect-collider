// Enumerate every group of strict repairs that enrolled quiet contacts join, on the
// verified projection of one Level 202 run made by project.py.
//
//   c++ -O3 -std=c++17 groups.cpp -o groups && ./groups WORK OUT > OUT/census.txt
//
// A seam is a strict contact with at least one reporting end. A repair is a seam with
// both ends reporting. A bridge is a quiet contact between two homes of different
// repairs, both reporting; the enumerator requires both ends to be enrolled. Groups are
// the connected components of repairs and bridges.
// Footprints join seams along shared native faces, by the walk and face keys of
// science/electric_catalogue/formation_components.cpp, so each repair keeps the
// footprint the published catalogue gives it.
//
// Writes OUT/seams.bin, OUT/bridges.bin and OUT/groups.bin (layouts in collective.py)
// and prints the census, one line per reading. catalogue.py reads it as OUT/census.txt.
#include <algorithm>
#include <array>
#include <cstdint>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <iterator>
#include <map>
#include <stdexcept>
#include <string>
#include <vector>
#include "../reciprocal_seam_v4/projection.hpp"

using Id = uint32_t;
using Byte = uint8_t;
using Record = std::array<Byte,24>;
using Electric = std::array<int8_t,8>;
using Slots = std::array<Byte,3>;
using Links = std::array<Id,3>;
static Id N = 0;            // owners of the run, from the verified projection
constexpr Id NONE = 0xffffffffu;
constexpr int UNREAD = -128;

static void require(bool ok, const char* what, uint64_t at = UINT64_MAX) {
    if (!ok) throw std::runtime_error(std::string(what) + (at == UINT64_MAX ? "" : " at " + std::to_string(at)));
}

#pragma pack(push, 1)
struct SeamOut {            // every seam with a reporting end, in increasing (a, s)
    Id a, b;                // dense rows, a < b
    Byte s, t;              // slots at a and b
    int8_t left_curl, right_curl;
    Byte flags;             // 1 a reports, 2 b reports, 4 left face reports, 8 right face reports, 16 footprint complete
    Byte pad[3];
    uint64_t left_face, right_face;  // face keys: min 3 * offset + slot along the oriented face
    uint64_t footprint;     // min 3 * offset(a) + s over the seams of the footprint
    Id group;               // dense group index, NONE outside a group of two or more repairs
    Id footprint_seams;
};
struct BridgeOut {          // one per bridge, in increasing (i, s), i < j
    Id i, j;
    Byte si, sj;
    Byte pad[2];
    Id seam_i, seam_j;
    Id group;
};
struct GroupOut {           // one per group of two or more repairs, in increasing first seam
    Id first_seam, repairs, bridges;
    Byte flags;             // 1 a member contact leaves the reporting core, 2 a quiet contact reaches
                            // a seam with one reporting end, 4 an abstention reaches the home of
                            // another seam
    Byte pad[3];
};
#pragma pack(pop)
static_assert(sizeof(SeamOut) == 48 && sizeof(BridgeOut) == 24 && sizeof(GroupOut) == 16);

struct Union {
    std::vector<Id> parent;
    explicit Union(size_t n) : parent(n) { for (size_t i = 0; i < n; ++i) parent[i] = Id(i); }
    Id root(Id i) { while (parent[i] != i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; }
    void join(Id a, Id b) { a = root(a); b = root(b); if (a != b) parent[std::max(a, b)] = std::min(a, b); }
};

// Rank structure: the dense index of a home among the seam ends.
struct Ends {
    std::vector<uint64_t> bits;
    std::vector<Id> before;
    std::vector<Id> seam;
    Ends() : bits((size_t(N) + 63) / 64, 0) {}
    void mark(Id h) { bits[h >> 6] |= uint64_t(1) << (h & 63); }
    bool has(Id h) const { return h < N && (bits[h >> 6] >> (h & 63) & 1); }
    void finish() {
        before.resize(bits.size());
        Id n = 0;
        for (size_t w = 0; w < bits.size(); ++w) { before[w] = n; n += Id(__builtin_popcountll(bits[w])); }
        seam.assign(n, NONE);
    }
    Id rank(Id h) const {
        uint64_t word = bits[h >> 6] & ((uint64_t(1) << (h & 63)) - 1);
        return before[h >> 6] + Id(__builtin_popcountll(word));
    }
    Id& of(Id h) { return seam[rank(h)]; }
    Id get(Id h) const { return has(h) ? seam[rank(h)] : NONE; }
};

template<class T> static void dump(const std::string& path, const std::vector<T>& v) {
    std::ofstream f(path, std::ios::binary);
    require(bool(f.write(reinterpret_cast<const char*>(v.data()), v.size() * sizeof(T))), "Cannot write output");
}

// The projection of project.py: run.json names the manifest digest that verified holds, and the owners.
static Id owners_of(const std::string& root) {
    std::string digest, json;
    std::ifstream(root + "verified") >> digest;
    std::ifstream in(root + "run.json");
    json.assign(std::istreambuf_iterator<char>(in), {});
    require(digest.size() == 64 && json.find("\"manifest_sha256\": \"" + digest + "\"") != std::string::npos, "Unverified projection");
    const auto at = json.find("\"owners\": ");
    require(at != std::string::npos, "Unverified projection");
    const uint64_t owners = std::stoull(json.substr(at + 10));
    std::ifstream core(root + "core-mask.u8", std::ios::binary | std::ios::ate);
    require(owners > 0 && owners < NONE && uint64_t(core.tellg()) == owners, "Projection of another size");
    return Id(owners);
}

int main(int argc, char** argv) try {
    if (argc != 3) { std::cerr << "usage: groups WORK OUT\n"; return 2; }
    const std::string root = std::string(argv[1]) + "/", out = std::string(argv[2]) + "/";
    N = owners_of(root);
    const Mapping<Record> m(root + "rows.u8", N);
    const Mapping<Slots> back(root + "reverse.u8", N);
    const Mapping<Links> links(root + "neighbors.u32", N);
    const Mapping<Electric> el(root + "electric.i8", N);
    const Mapping<Byte> core(root + "core-mask.u8", N);
    const Mapping<Id> keys(root + "keys.u32", N);
    auto kind = [&](Id a, int s) { return m[a][4 + s] >> 4; };

    // 1. Seams, in the order of the footprint builder: increasing a, then slot, b > a.
    std::vector<SeamOut> seams;
    Ends ends;
    uint64_t strict_slice = 0;
    for (Id a = 0; a < N; ++a) {
        require(a == 0 || keys[a] > keys[a - 1], "Native addresses not increasing", a);
        for (int s = 0; s < 3; ++s) {
            Id b = links[a][s];
            if (b == NONE || b < a || kind(a, s) != 1) continue;
            ++strict_slice;
            require(b < N && b != a, "Invalid peer", a);
            if (!core[a] && !core[b]) continue;
            int t = back[a][s];
            require(t < 3 && links[b][t] == a && back[b][t] == s && kind(b, t) == 1, "Unpaired strict contact", a);
            if (core[a] && core[b])
                require(m[a][23] == 1 && m[b][23] == 1 && m[a][2] == 2 && m[b][2] == 2 && m[a][3] == s && m[b][3] == t,
                        "Strict repair failed its partner check", a);
            require(!ends.has(a) && !ends.has(b), "Home in two strict contacts", a);
            ends.mark(a); ends.mark(b);
            SeamOut x{};
            x.a = a; x.b = b; x.s = Byte(s); x.t = Byte(t);
            x.flags = Byte((core[a] ? 1 : 0) | (core[b] ? 2 : 0));
            x.group = NONE;
            seams.push_back(x);
        }
    }
    ends.finish();
    for (Id k = 0; k < seams.size(); ++k) { ends.of(seams[k].a) = k; ends.of(seams[k].b) = k; }
    const Id S = Id(seams.size());

    // 2. Faces and footprints. The walk follows (t + 1) mod 3 and must close in five or six steps.
    Union faces(S);
    auto walk = [&](Id k, Id start, int port, uint64_t& key, int8_t& curl) {
        Id a = start; int s = port;
        key = 3 * uint64_t(keys[a]) + s;
        bool reported = true;
        int c = 0, found = 0;
        Id other[6];
        for (int step = 1; step <= 6; ++step) {
            Id b = links[a][s];
            if (b == NONE) { key = (uint64_t(1) << 63) | (3 * uint64_t(keys[start]) + port); curl = 0; return false; }
            int t = back[a][s];
            require(b < N && t < 3 && links[b][t] == a && back[b][t] == s, "Nonreciprocal face", a);
            unsigned v = m[a][4 + s], w = m[b][4 + t];
            require((v >> 4) == (w >> 4) && (v & 3) == ((w >> 2) & 3) && ((v >> 2) & 3) == (w & 3), "Face receipts disagree", a);
            key = std::min(key, 3 * uint64_t(keys[a]) + s);
            reported = reported && core[a] && core[b];
            if ((v >> 4) == 1) {
                c += int(v & 3) - 1;
                Id seam = ends.get(a);
                if (seam != NONE && seam != k) other[found++] = seam;
            }
            a = b; s = (t + 1) % 3;
            if (a == start && s == port) {
                require(step >= 5, "Unexpected short face", start);
                // Only a closed face is shared. A face that leaves the slice keeps its own key.
                for (int f = 0; f < found; ++f) faces.join(k, other[f]);
                curl = int8_t(c);
                return reported;
            }
        }
        throw std::runtime_error("Native face failed to close at " + std::to_string(start));
    };
    for (Id k = 0; k < S; ++k) {
        auto& x = seams[k];
        bool l = walk(k, x.a, x.s, x.left_face, x.left_curl);
        bool r = walk(k, x.b, x.t, x.right_face, x.right_curl);
        require(x.left_face != x.right_face, "Seam with one face", x.a);
        x.flags |= Byte((l ? 4 : 0) | (r ? 8 : 0));
    }
    {
        std::vector<uint64_t> id(S, UINT64_MAX);
        std::vector<Id> size(S, 0);
        std::vector<Byte> whole(S, 1);
        for (Id k = 0; k < S; ++k) {
            Id r = faces.root(k);
            id[r] = std::min(id[r], 3 * uint64_t(keys[seams[k].a]) + seams[k].s);
            ++size[r];
            if ((seams[k].flags & 12) != 12) whole[r] = 0;
        }
        uint64_t complete = 0, incomplete = 0, complete_seams = 0, single = 0;
        Id largest = 0;
        std::map<Id, uint64_t> sizes;
        for (Id k = 0; k < S; ++k) {
            Id r = faces.root(k);
            seams[k].footprint = id[r];
            seams[k].footprint_seams = size[r];
            if (whole[r]) { seams[k].flags |= 16; ++complete_seams; }
            if (r == k) {
                if (whole[r]) { ++complete; ++sizes[size[r]]; single += size[r] == 1; largest = std::max(largest, size[r]); }
                else ++incomplete;
            }
        }
        std::cout << "footprints " << complete << " " << incomplete << " " << complete_seams << " " << single << " " << largest << "\n";
        for (auto& [n, c] : sizes) std::cout << "footprint_size " << n << " " << c << "\n";
    }

    // 3. Repairs, bridges and the boundary of each repair.
    auto repair = [&](Id k) { return k != NONE && (seams[k].flags & 3) == 3; };
    Union groups(S);
    std::vector<BridgeOut> bridges;
    std::vector<Byte> edge(S, 0);       // flags of GroupOut, per seam
    std::vector<Byte> degree(S, 0);
    uint64_t repairs = 0, straddling = 0, to_straddling = 0, abstained_between = 0, quiet_out = 0, abstained_out = 0;
    for (Id k = 0; k < S; ++k) {
        if (!repair(k)) { ++straddling; continue; }
        ++repairs;
        for (Id h : {seams[k].a, seams[k].b}) {
            int own = m[h][3];
            for (int s = 0; s < 3; ++s) {
                if (s == own) continue;
                Id j = links[h][s];
                if (j == NONE || !core[j]) { edge[k] |= 1; continue; }
                int t = back[h][s], q = kind(h, s);
                require(t < 3 && links[j][t] == h && q == kind(j, t) && q != 1, "Contact kinds disagree", h);
                Id other = ends.get(j);
                if (q == 3) {
                    require(el[h][s] == UNREAD && el[j][t] == UNREAD, "Abstention with a reading", h);
                    if (other != NONE) { edge[k] |= 4; abstained_between += !repair(other) || h < j; }
                    else ++abstained_out;
                    continue;
                }
                require(q == 0 && el[h][s] == 0 && el[j][t] == 0, "Quiet contact with a write", h);
                if (other == NONE) { ++quiet_out; continue; }
                require(other != k, "Quiet contact inside a repair", h);
                if (!repair(other)) { edge[k] |= 2; ++to_straddling; continue; }
                require((m[h][7] >> s & 1) && (m[j][7] >> t & 1), "Bridge not enrolled", h);
                if (h > j) continue;
                BridgeOut x{};
                x.i = h; x.j = j; x.si = Byte(s); x.sj = Byte(t); x.seam_i = k; x.seam_j = other; x.group = NONE;
                bridges.push_back(x);
                groups.join(k, other);
                ++degree[k]; ++degree[other];
            }
        }
    }

    // 4. Groups of two or more repairs, numbered by their first seam.
    std::vector<Id> members(S, 0), links_in(S, 0);
    std::vector<Byte> flags(S, 0);
    for (Id k = 0; k < S; ++k) if (repair(k)) { Id r = groups.root(k); ++members[r]; flags[r] |= edge[k]; }
    for (auto& x : bridges) ++links_in[groups.root(x.seam_i)];
    std::vector<GroupOut> list;
    std::vector<Id> number(S, NONE);
    std::map<Id, uint64_t> by_size, by_cycles, by_bridges;
    std::map<std::pair<Id, Id>, uint64_t> size_bridges;
    uint64_t grouped = 0, open_groups = 0;
    for (Id k = 0; k < S; ++k) {
        if (!repair(k) || groups.root(k) != k) continue;
        Id n = members[k], e = links_in[k];
        if (n < 2) { require(e == 0, "Bridge in a single repair"); continue; }
        number[k] = Id(list.size());
        list.push_back(GroupOut{k, n, e, flags[k], {0, 0, 0}});
        ++by_size[n]; ++by_cycles[e - n + 1]; ++size_bridges[{n, e}];
        grouped += n;
        open_groups += (flags[k] & 3) != 0;
    }
    for (Id k = 0; k < S; ++k) if (repair(k)) seams[k].group = number[groups.root(k)];
    for (auto& x : bridges) x.group = number[groups.root(x.seam_i)];

    uint64_t degrees[5] = {};
    for (Id k = 0; k < S; ++k) if (repair(k)) { require(degree[k] <= 4, "Degree above four", k); ++degrees[degree[k]]; }
    std::cout << "seams " << S << " " << strict_slice << " " << repairs << " " << straddling << "\n";
    std::cout << "bridges " << bridges.size() << " " << to_straddling << " " << abstained_between << " " << quiet_out << " " << abstained_out << "\n";
    std::cout << "degrees"; for (auto d : degrees) std::cout << " " << d; std::cout << "\n";
    std::cout << "groups " << list.size() << " " << grouped << " " << open_groups << "\n";
    for (auto& [n, c] : by_size) std::cout << "size " << n << " " << c << "\n";
    for (auto& [n, c] : by_cycles) std::cout << "cycles " << n << " " << c << "\n";
    for (auto& [ne, c] : size_bridges) std::cout << "size_bridges " << ne.first << " " << ne.second << " " << c << "\n";
    dump(out + "seams.bin", seams);
    dump(out + "bridges.bin", bridges);
    dump(out + "groups.bin", list);
    return 0;
} catch (const std::exception& e) {
    std::cerr << e.what() << "\n";
    return 1;
}
