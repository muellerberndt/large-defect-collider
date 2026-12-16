// Reciprocal Seam v5. Independently read both endpoints in local dependency order.
// Stream every internal comparison and join strict visits by oriented face.
#include <algorithm>
#include <array>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <stdexcept>
#include <map>
#include <string>
#include <tuple>
#include <unordered_map>
#include <vector>
#include <fcntl.h>
#include <sys/stat.h>
#include <sys/mman.h>
#include <unistd.h>
namespace {
using U=uint32_t;
using K=uint64_t;
using B=uint8_t;
using S=int8_t;
using Triple=std::array<B,3>;
using Graph=std::array<U,3>;
using Rows=std::array<B,48>;
using Tape=std::array<B,12>;
using Field=std::array<S,8>;
constexpr U missing=UINT32_MAX;
constexpr int Q[]={0,1,1,1,0,-3,-3};
constexpr B L[]={0,1,1,1,1,1,2};
constexpr const char *group[]={"strict_electric","strict_silent","tie_exchange","tie_stay","quiet","abstain"};
void need(bool ok,const char *s){if(!ok)throw std::runtime_error(s);}
template<class T> const T *readArray(const std::string& path,K n){
    int fd=open(path.c_str(),O_RDONLY);
    struct stat st{};
    need(fd>=0 && fstat(fd,&st)==0 && K(st.st_size)==n*sizeof(T),"array missing or wrong length");
    void *ptr=mmap(nullptr,st.st_size,PROT_READ,MAP_PRIVATE,fd,0);
    close(fd);
    need(ptr!=MAP_FAILED,"mapping failed");
    return static_cast<const T*>(ptr);
}
struct Pair{
    U a,b,directed;
    uint16_t depth;
    B slotB,portA,portB,inputs,outputs;
    S flux;
    B residual,refA,refB,terminal;
};
static_assert(sizeof(Pair)==24);
struct Face{K id; int sign,flux;bool complete;};
struct Birth{
    K component,left,right;
    U i,j;
    S s,t,leftSign,rightSign,leftField,rightField,complete,kept;
};
static_assert(sizeof(Birth)==40);
struct Union{
    std::vector<U> p;
    U root(U i){while(i!=p[i]) {p[i]=p[p[i]];i=p[i];}return i;}
    void join(U a,U b){a=root(a);b=root(b);if(a!=b)p[std::max(a,b)]=std::min(a,b);}
};
unsigned depth(const Rows& r,unsigned s){return r[8+2*s]+256*r[9+2*s];}
B pack(B a,B b){return B(a+(b<<4));}
}
int main(int argc,char **argv) try {
    need(argc==5,"expected MATERIAL OUTPUT OWNERS slice|whole");
    std::string mat=std::string(argv[1])+"/",out=std::string(argv[2])+"/";
    K size=std::stoull(argv[3]);
    need(size>0 && size<=UINT32_MAX/3,"unsupported owner count");
    U n=U(size);
    bool slice=std::string(argv[4])=="slice";
    need(slice||std::string(argv[4])=="whole","scope");
    auto g=readArray<Graph>(mat+"neighbors.u32",n);
    auto rev=readArray<Triple>(mat+"reverse.u8",n);
    auto ports=readArray<Triple>(mat+"ports.u8",n);
    auto row=readArray<Rows>(mat+"rows.u8",n);
    auto tape=readArray<Tape>(mat+"visits.u8",n);
    auto field=readArray<Field>(mat+"electric.i8",n);
    auto keys=slice?readArray<K>(mat+"keys.u64",n):nullptr;
    auto mask=slice?readArray<B>(mat+"core-mask.u8",n):nullptr;
    auto core=[&](U a){return !mask||mask[a]!=0;};
    auto key=[&](U a)->U{return keys?U(keys[a]):a;};
    std::ofstream files[6];
    for(int k=0;k<6;++k)files[k].open(out+group[k]+".bin",std::ios::binary);
    std::array<K,6> count{};
    K reporting=0,cross=0,strict=0,ties=0,swaps=0,retained=0,quiet=0,abstain=0,residual=0,energy=0;
    K movedHome=0,movedBirth=0,atHome=0,localBirth=0,issued=0,otherMate=0;
    std::array<K,7> histogram{};
    std::array<K,49> changes{};
    Union components;
    std::vector<Birth> births;
    std::unordered_map<K,U> seen;
    auto face=[&](U start,unsigned slot){
        U a=start;unsigned s=slot;
        Face f{K(3)*key(a)+s,0,0,true};
        bool measured=true;
        for(unsigned k=1;k<=6;++k){
            U b=g[a][s]; need(b<n,"core footprint touches unknown halo");
            unsigned t=rev[a][s];
            need(t<3 && g[b][t]==a,"face back link");
            f.id=std::min(f.id,K(3)*key(a)+s);
            f.complete=f.complete&&core(a)&&core(b);
            if((row[a][4+s]>>4)==1)f.sign+=int(row[a][4+s]&3)-1;
            if(field[a][s]==-128)measured=false;
            else f.flux+=field[a][s];
            a=b;s=(t+1)%3;
            if(a==start&&s==slot){
                need(k>=5,"short face");
                if(!measured)f.flux=-128;
                return f;
            }
        }
        throw std::runtime_error("unclosed face");
    };
    for(U i=0;i<n;++i) {
        auto &r=row[i]; auto &v=tape[i]; auto &e=field[i];
        need((!keys||keys[i]<=UINT32_MAX) && (i==0||key(i-1)<key(i)),"owner keys");
        need(!core(i)||r[47]==1,"uncertified core");
        need(v[0]<7 && v[1]<7 && L[v[0]]==r[0] && L[v[1]]==r[1] &&
             Q[v[0]]==e[5] && Q[v[1]]==e[6] && v[11]<6,"terminal readings");
        B stock=v[0];
        Triple order{0,1,2};
        std::sort(order.begin(),order.end(),[&](B s,B t){return depth(r,s)<depth(r,t);});
        unsigned prev=0;
        for(B s:order){
            if(g[i][s]==missing || (r[4+s]>>4)==3){
                need(e[s]==-128 && v[2+s]==255 && v[5+s]==255,"spurious read");
                continue;
            }
            need(depth(r,s)>prev && v[2+s]==stock && v[5+s]<7,"broken lineage");
            prev=depth(r,s);
            need(Q[v[5+s]]-Q[stock]==int(e[s]),"charge flow");
            stock=v[5+s];
        }
        need(stock==v[1],"terminal label mismatch");
        if(core(i)){
            ++reporting;++histogram[v[1]];++changes[7*v[0]+v[1]];
            atHome+=v[11]==1; localBirth+=v[11]==2; movedHome+=v[11]==3; movedBirth+=v[11]==4; otherMate+=v[11]==5;
            if(r[22]==1){
                need((v[11]==1||v[11]==2)&&e[7]>=0&&e[7]<3,"ineligible booking");
                ++issued;
            }
        }
        for(B s=0;s<3;++s) {
            U j=g[i][s];if(j==missing){need(!core(i),"unknown core peer");continue;}
            if(j<i) continue;
            B t=rev[i][s];
            need(j>i && j<n && t<3 && g[j][t]==i && rev[j][t]==s,"gateway");
            auto &b=row[j]; auto &w=tape[j]; unsigned action=r[4+s]>>4;
            need(action<=3 && action==unsigned(b[4+t]>>4) && depth(r,s)==depth(b,t)
                && (r[4+s]&3)==((b[4+t]>>2)&3) && (b[4+t]&3)==((r[4+s]>>2)&3),"bilateral receipt");
            bool both=core(i)&&core(j);
            if(core(i)!=core(j))++cross;
            bool pending=action!=3 && std::abs(int(r[1])-b[1])==2;
            B kind=5, inputs=255, outputs=255;
            if(action!=3){
                B a0=v[2+s], b0=w[2+t], a1=v[5+s], b1=w[5+t];
                need(a0<7&&a1<7&&b0<7&&b1<7&&L[a0]==(r[4+s]&3)&&L[b0]==(b[4+t]&3)
                     && e[s]==-field[j][t] && L[a0]+L[b0]==L[a1]+L[b1] && depth(r,s)>0,"pair consistency");
                inputs=pack(a0,b0);outputs=pack(a1,b1);
                if(action==0){
                    need(L[a0]==L[b0]&&inputs==outputs,"quiet");kind=4;++quiet;
                } else if (action==2){
                    need(std::abs(int(L[a0])-L[b0])==1 && (inputs==outputs || (a1==b0&&b1==a0))
                        && v[8+s]+w[8+t]==1 && v[8+s]==(L[a1]>L[b1]),"odd");
                    ++ties;swaps+=a0!=a1; kind=a0==a1?3:2;
                } else {
                    need(std::abs(int(L[a0])-L[b0])==2 && (a1==4||a1==5) && b1==9-a1,"strict");
                    ++strict;kind=e[s]?0:1;
                    if(core(i)||core(j)) {
                        auto p=face(i,s),q=face(j,t);need(p.id!=q.id,"self adjacent face");
                        U id=births.size(); components.p.push_back(id);
                        for(K h:{p.id,q.id}) {
                            auto [entry,added]=seen.emplace(h,id);
                            if(!added)components.join(id,entry->second);
                        }
                        bool held=v[11]==2&&w[11]==2&&r[3]==s&&b[3]==t;
                        retained+=held&&both;
                        births.push_back({0,p.id,q.id,i,j,S(s),S(t),S(p.sign),S(q.sign),S(p.flux),S(q.flux),S(p.complete&&q.complete),S(held)});
                    }
                }
                if(both){energy+=int(e[s])*e[s];residual+=pending;}
            } else {++abstain;need(depth(r,s)==0,"abstention");}
            if(!both)continue;
            need(ports[i][s]<12 && ports[j][t]<12,"port range");
            Pair rec{key(i),key(j),3*i+s,uint16_t(depth(r,s)),t,ports[i][s],ports[j][t],inputs,outputs,e[s],B(pending),v[11],w[11],pack(v[1],w[1])};
            files[kind].write(reinterpret_cast<const char*>(&rec),sizeof(rec));++count[kind];
        }
    }
    K internal=0;
    for(unsigned k=0;k<6;++k){files[k].close();need(bool(files[k]),"record output");internal+=count[k];}
    std::vector<B> whole(births.size(),1);
    std::vector<K> id(births.size(),UINT64_MAX);
    for(U k=0;k<births.size();++k){
        auto root=components.root(k);auto &e=births[k];
        id[root]=std::min(id[root],3*K(key(e.i))+K(e.s));
        whole[root]&=e.complete;
    }
    for(U k=0;k<births.size();++k){
        auto root=components.root(k);births[k].component=id[root];births[k].complete=whole[root];
    }
    std::sort(births.begin(),births.end(),[](auto &a,auto &b){
        return std::tie(a.component,a.i,a.s)<std::tie(b.component,b.i,b.s);
    });
    std::ofstream outEdges(out+"footprints.bin",std::ios::binary);
    if(!births.empty())outEdges.write(reinterpret_cast<const char*>(births.data()),births.size()*sizeof(Birth));
    outEdges.close();need(bool(outEdges),"footprint output");
    std::map<U,K> sizes;
    K completeCount=0,rimCount=0,incompleteField=0,bound=0,loops=0;
    std::ofstream index(out+"formations.bin",std::ios::binary);
    for(U begin=0,end;begin<births.size();begin=end){
        end=begin;bool full=true,measured=true,intact=true;
        std::vector<K> faces;
        K work18=0;
        while(end<births.size()&&births[end].component==births[begin].component) {
            auto& z=births[end++];
            need(z.complete==births[begin].complete,"group status");
            full&=z.complete;intact&=z.kept;
            measured&=z.leftField!=-128&&z.rightField!=-128;
            faces.push_back(z.left);faces.push_back(z.right);
            int flux=field[z.i][z.s];work18+=flux*flux;
        }
        std::sort(faces.begin(),faces.end());
        U nodes=std::unique(faces.begin(),faces.end())-faces.begin();
        U len=end-begin;
        need(nodes<=len+1,"disconnected group");
        if(full){++sizes[len];++completeCount;incompleteField+=!measured;bound+=intact;loops+=nodes<=len;}
        else ++rimCount;
        std::array<K,4> words{births[begin].component,K(begin)|(K(len)<<32),K(nodes)|(K(full)<<32)|(K(measured)<<33)|(K(intact)<<34),work18};
        index.write(reinterpret_cast<const char*>(words.data()),sizeof(words));
    }
    index.close();need(bool(index),"index output");
    std::cout<<"{\"owners\":"<<n<<",\"core\":"<<reporting<<",\"offers\":"<<internal
      <<",\"strict\":"<<count[0]+count[1]<<",\"ties\":"<<count[2]+count[3]<<",\"quiet\":"<<count[4]<<",\"abstained\":"<<count[5]
      <<",\"residual_strict\":"<<residual<<",\"both_retained\":"<<retained<<",\"price_times_18\":"<<energy
      <<",\"crossing\":"<<cross<<",\"all_strict\":"<<strict<<",\"all_odd\":"<<ties<<",\"all_exchanges\":"<<swaps
      <<",\"all_quiet\":"<<quiet<<",\"all_abstained\":"<<abstain<<",\"booked\":"<<issued
      <<",\"home_single\":"<<atHome<<",\"mobile_home\":"<<movedHome<<",\"mobile_birth\":"<<movedBirth
      <<",\"held_birth\":"<<localBirth<<",\"lost_mate\":"<<otherMate<<",\"footprint_edges\":"<<births.size()
      <<",\"complete_footprints\":"<<completeCount<<",\"rim_footprints\":"<<rimCount
      <<",\"complete_with_unread_field\":"<<incompleteField<<",\"all_members_retained\":"<<bound
      <<",\"with_cycle\":"<<loops<<",\"group_counts\":{";
    for(unsigned i=0;i<6;++i)std::cout<<(i?",":"")<<"\""<<group[i]<<"\":"<<count[i];
    std::cout<<"},\"size_counts\":{";bool first=true;
    for(auto [x,y]:sizes){std::cout<<(first?"":",")<<"\""<<x<<"\":"<<y;first=false;}
    std::cout<<"},\"terminal\":[";
    for(unsigned i=0;i<7;++i)std::cout<<(i?",":"")<<histogram[i];
    std::cout<<"],\"transitions\":[";
    for(unsigned i=0;i<49;++i)std::cout<<(i?",":"")<<changes[i];
    std::cout<<"]}\n";
    return 0;
} catch (const std::exception& e){std::cerr<<e.what()<<"\n";return 1;}
