// Independent count. Start from the higher end, use changed loads for
// repairs and select the surroundings with the outside owners' reports.
#include <array>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <map>
#include <stdexcept>
#include <string>
#include <vector>
#include "projection.hpp"

using I = uint32_t;
using B = uint8_t;
constexpr I N = 296040529;

int main(int argc, char **argv) {
    if (argc != 2) return 2;
    std::string path = std::string(argv[1]) + "/";
    verify_projection(path);
    Mapping<std::array<B,24>> m(path+"rows.u8",N);
    Mapping<std::array<I,3>> g(path+"neighbors.u32",N);
    Mapping<std::array<B,3>> v(path+"reverse.u8",N);
    Mapping<std::array<int8_t,8>> e(path+"electric.i8",N);
    Mapping<B> core(path+"core-mask.u8",N);
    auto held = [&](I i){return core[i] && m[i][0]==1 && m[i][1]==1;};
    std::vector<int8_t> shifted(N);
    I next=N, high=N;
    for (I i=N;i--;) {
        if (!held(i)) continue;
        if (next==N) high=i;
        else shifted[next]=e[i][6];
        next=i;
    }
    shifted[next]=e[high][6];
    std::map<std::array<int,3>,uint64_t> hist;
    auto sum = [&](std::initializer_list<I> centres) {
        I seen[10];
        int n=0, vacancies=0, actual=0, rotated=0;
        for (I i:centres) {
            if (!core[i]) return;
            seen[n++]=i;
            actual+=e[i][6];
            rotated+=e[i][6];
        }
        for (I i:centres) for (int s=0;s<3;++s) {
            I j=g[i][s];
            bool central=false;
            for (int k=0;k<n;++k) if (j==seen[k]) {
                if (k>=int(centres.size())) return;
                central=true;
            }
            if (central) continue;
            if (!core[j] || m[j][4+v[i][s]]>=16) return;
            if (m[j][1]==0) ++vacancies;
            else if (!held(j)) return;
            seen[n++]=j;
            actual+=e[j][6];
            rotated+=shifted[j];
        }
        int pairs=centres.size()/2;
        if (vacancies!=2-pairs || n!=4*pairs+2) return;
        ++hist[{pairs,0,actual}];
        ++hist[{pairs,1,rotated}];
    };
    for (I i=0;i<N;++i) {
        if (!core[i] || m[i][0]==m[i][1]) continue;
        I h=g[i][m[i][3]];
        if (h<i) sum({i,h});
        for (int s=0;s<3;++s) {
            I j=g[i][s];
            if (j<i && core[j] && m[j][0]!=m[j][1] && m[j][4+v[i][s]]<16)
                sum({h,i,j,g[j][m[j][3]]});
        }
    }
    for (auto &[key,value]:hist)
        std::cout<<key[0]<<" "<<key[1]<<" "<<key[2]<<" "<<value<<"\n";
}
