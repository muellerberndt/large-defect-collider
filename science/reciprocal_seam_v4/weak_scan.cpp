// Stream the verified Level 202 projection made by weak_inputs.py.
// Output aggregate counts and first examples for weak_followup.py.
#include <array>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <limits>
#include <map>
#include <stdexcept>
#include <string>
#include <tuple>
#include <vector>
#include "projection.hpp"

using Id = uint32_t;
using Byte = uint8_t;
using Record = std::array<Byte,24>;
using Electric = std::array<int8_t,8>;
using Slots = std::array<Byte,3>;
using Links = std::array<Id,3>;
constexpr Id N=296040529;
void require(bool condition, Id i) {
    if (!condition) throw std::runtime_error("Unmatched record at row "+std::to_string(i));
}
struct Group {
    uint64_t count=0;
    Id first=N;
    int slot=-1;
    void add(Id i,int s) {
        if (!count) {first=i; slot=s;}
        ++count;
    }
};

int main(int argc,char** argv) {
    if (argc<2) return 2;
    std::string root=std::string(argv[1])+"/";
    verify_projection(root);
    Mapping<Record> m(root+"rows.u8",N);
    Mapping<Slots> back(root+"reverse.u8",N);
    Mapping<Links> links(root+"neighbors.u32",N);
    Mapping<Electric> el(root+"electric.i8",N);
    Mapping<Byte> core(root+"core-mask.u8",N);
    Mapping<Id> keys(root+"keys.u32",N);
    std::vector<Id> selected;
    for(int n=2;n<argc;++n) selected.push_back(std::stoul(argv[n]));
    // Both incident faces must remain inside the cut, with no other strict edge.
    auto alone=[&](Id i) {
        int slot=m[i][3];
        Id j=links[i][slot];
        for (Id start:{i,j}) {
            Id a=start;
            int s=m[start][3];
            for(int step=1;step<=6;++step) {
                Id b=links[a][s];
                if(b>=N || !core[b]) return false;
                if(step>1 && (m[a][4+s]>>4)==1) return false;
                int t=back[a][s];
                require(t<3 && links[b][t]==a,a);
                a=b; s=(t+1)%3;
                if(a==start && s==m[start][3]) {require(step>=5,i);break;}
                require(step<6,i);
            }
        }
        return true;
    };
    // Load 1 at a repaired home and 0 at its neighbour on this quiet visit.
    auto vacancy=[&](Id a) {
        for (int s=0;s<3;++s) {
            if(m[a][4+s]!=1) continue;
            Id b=links[a][s];
            if(!core[b] || m[b][0]!=0 || m[b][1]!=0) continue;
            require(m[b][4+back[a][s]]==4 && el[a][s]==0,a);
            return s;
        }
        return -1;
    };
    uint64_t reported=0,cut=0,cutBooked=0,missingH=0,held=0,moving=0;
    uint64_t primary[4]={}, booking[9]={};
    // axis arm, sequence class, parity, outcome. Codes 0/3 are LL/UU.
    uint64_t readings[2][3][2][9][4]={};
    uint64_t trials[2][157][4]={};
    Group examples[3][4][2];
    std::map<std::array<int,7>,Group> groups, openings;
    for(Id i=0;i<N;++i) {
        if(!core[i]) continue;
        ++reported;
        auto &a=m[i]; auto &p=el[i];
        require(a[23]==1,i);
        for(int s=0;s<3;++s) {
            Id j=links[i][s]; int t=back[i][s];
            require(j<N && i!=j && t<3 && links[j][t]==i && back[j][t]==s,i);
            if(!core[j]) {++cut;cutBooked+=p[7]==s;continue;}
            if(i>j) continue;
            auto &b=m[j]; auto &q=el[j];
            int kind=a[4+s]>>4;
            require(kind==(b[4+t]>>4) && (kind==3 ? (p[s]==-128 && q[t]==-128) :
                    (p[s]!=-128 && p[s]==-q[t])),i);
            require(kind==0 || kind==1 || kind==3,i);
            ++primary[kind];
            if(kind==1) {
                require(a[3]==s && b[3]==t && p[s]==p[6]-p[5] && q[t]==q[6]-q[5] &&
                        p[6]+q[6]==-3 && a[2]==2 && b[2]==2,i);
                moving+=p[s]!=0;
            }
            if(kind!=0 || a[2]!=2 || b[2]!=2) continue;
            // H-i-j-D. A,B here denote the two inner homes i,j.
            require(a[3]<3 && b[3]<3 && p[s]==0,i);
            Id h=links[i][a[3]],d=links[j][b[3]];
            if(!core[h] || !core[d]) continue;
            require(h!=d && h!=j && d!=i && m[h][2]==2 && m[d][2]==2,i);
            int left=a[4+s]&3, right=(a[4+s]>>2)&3;
            require((b[4+t]&3)==right && ((b[4+t]>>2)&3)==left &&
                    (left==1 || left==a[0]) && (right==1 || right==b[0]),i);
            // The load at this quiet visit gives the relative order on each side.
            int dl=p[a[3]],dr=q[b[3]];
            require(dl%3==0 && dr%3==0,i);
            std::array<int,7> key={alone(i)&&alone(j),dl/3,dr/3,p[6]/3,q[6]/3,left==1,right==1};
            groups[key].add(i,s);
            if (key[0] && vacancy(h)>=0 && vacancy(d)>=0) {
                require(links[h][vacancy(h)]!=links[d][vacancy(d)],i);
                openings[key].add(i,s);
            }
        }
        if(a[8]!=1) continue;
        int s=a[9]; require(s<3,i);
        Id j=links[i][s];
        if(!core[j]) continue;
        int t=back[i][s];
        auto &b=m[j]; auto &q=el[j];
        int delta=p[3]-p[s];
        require(p[7]==s && q[7]==t && p[s]!=-128 && p[3]==-q[3] && p[4]==p[s] &&
                q[4]==q[t] && delta==q[6]-p[6] && delta==q[t]-q[3] && std::abs(delta)<=4,i);
        ++booking[delta+4];
        if(a[2]!=2) {
            require(a[2]==1 && b[18+t]==8+2*a[12]+a[13],i);
            ++held;continue;
        }
        require(a[3]<3,i);
        Id h=links[i][a[3]];
        require(b[18+t]==16+2*(a[16]&1)+(a[17]&1),i);
        if(!core[h]) {++missingH;continue;}
        require(m[h][21]==(a[15]>>2) && m[h][22]==(a[16]>>1)+2*(a[17]>>1),i);
        int ax=a[15]&3,ay=a[15]>>2,trial=a[10],out=a[17];
        require(ax<3 && ay<3 && trial<157 && out<4 && a[16]<4,i);
        int group=trial==0?0:trial<=24?1:2;
        ++readings[h==j][group][i%2][3*ax+ay][out];
        if(ax!=2 || ay!=2 || h==j) continue;
        ++trials[keys[i]>keys[j]][trial][out];
        bool excluded=false;
        for(Id k:selected) if(keys[i]==k) excluded=true;
        if(!excluded) examples[group][out][b[0]==0 && b[1]==0].add(i,s);
    }
    std::cout<<"core "<<reported<<" "<<cut<<" "<<cutBooked<<" "<<primary[0]<<" "<<primary[1]
             <<" "<<primary[3]<<" "<<moving<<" "<<held<<" "<<missingH<<"\n";
    std::cout<<"book"; for(auto n:booking) std::cout<<" "<<n; std::cout<<"\n";
    for(int r=0;r<2;r++) for(int g=0;g<3;g++) for(int p=0;p<2;p++) for(int x=0;x<9;x++) {
        std::cout<<"axes "<<r<<" "<<g<<" "<<p<<" "<<x;
        for(auto n:readings[r][g][p][x]) std::cout<<" "<<n;
        std::cout<<"\n";
    }
    for(int i=0;i<2;i++) for(int j=0;j<157;j++) {
        std::cout<<"trial "<<i<<" "<<j;
        for(auto n:trials[i][j]) std::cout<<" "<<n;
        std::cout<<"\n";
    }
    for(int g=0;g<3;g++) for(int o=0;o<4;o++) for(int v=0;v<2;v++) {
        auto &z=examples[g][o][v];
        if(z.count) std::cout<<"sample "<<g<<" "<<o<<" "<<v<<" "<<z.count<<" "<<z.first<<" "<<z.slot<<"\n";
    }
    for(auto &[key,z]:groups) {
        auto &o=openings[key];
        if(o.count) {
            Id i=o.first,j=links[i][o.slot];
            std::cout<<"open";
            for(int value:key) std::cout<<" "<<value;
            std::cout<<" "<<o.count<<" "<<i<<" "<<o.slot<<" "<<vacancy(links[i][m[i][3]])
                     <<" "<<vacancy(links[j][m[j][3]])<<"\n";
        }
        std::cout<<"bridge";
        for(int value:key) std::cout<<" "<<value;
        std::cout<<" "<<z.count<<" "<<z.first<<" "<<z.slot<<"\n";
    }
}
