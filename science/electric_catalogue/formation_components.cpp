// Group reciprocal strict writes by their incident, consistently oriented native faces.
#include <algorithm>
#include <array>
#include <cstdint>
#include <fstream>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <vector>

#ifdef V4_COMPACT
#include "../reciprocal_seam_v4/projection.hpp"
#else
using Row = std::array<uint8_t,48>;
#endif
using Electric = std::array<int8_t,8>;
using Slots = std::array<uint8_t,3>;
using Neighbors = std::array<uint32_t,3>;
constexpr uint32_t missing = std::numeric_limits<uint32_t>::max();
constexpr int8_t unread = -128;
void check(bool yes,const char* message) { if (!yes) throw std::runtime_error(message); }

template<typename T>
std::vector<T> read(const std::string& path,size_t expected=0) {
    std::ifstream stream(path,std::ios::binary|std::ios::ate);
    if (!stream) throw std::runtime_error("Cannot open "+path);
    auto bytes=stream.tellg();
    check(bytes>0 && size_t(bytes)%sizeof(T)==0,"Malformed native file");
    size_t count=size_t(bytes)/sizeof(T);
    check(!expected || count==expected,"Native row counts differ");
    std::vector<T> result(count);
    stream.seekg(0);
    check(bool(stream.read(reinterpret_cast<char*>(result.data()),bytes)),"Truncated native data");
    return result;
}

struct Face { uint64_t key; int curl,field; bool core; };
struct Edge {
    uint64_t component,left_face,right_face;
    uint32_t first,second;
    int8_t first_slot,second_slot,left_curl,right_curl,left_field,right_field,complete,work;
};
static_assert(sizeof(Edge)==40);
struct Union {
    std::vector<uint32_t> parent;
    uint32_t add(){uint32_t i=parent.size();parent.push_back(i);return i;}
    uint32_t root(uint32_t i){while(parent[i]!=i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
    void join(uint32_t a,uint32_t b){a=root(a);b=root(b);if(a!=b)parent[std::max(a,b)]=std::min(a,b);}
};

int main(int argc,char** argv) try {
    check(argc==3,"Expected MATERIAL OUTPUT");
    const std::string path=std::string(argv[1])+"/";
#ifdef V4_COMPACT
    verify_projection(path);
    const Mapping<uint32_t> keys(path+"keys.u32",296040529);
    const size_t n=keys.size();
    const Mapping<Neighbors> graph(path+"neighbors.u32",n);
    const Mapping<Slots> reverse(path+"reverse.u8",n);
    const Mapping<uint8_t> core(path+"core-mask.u8",n);
    const Mapping<Row> rows(path+"compact.u8",n);
    const Mapping<Electric> flux(path+"electric.i8",n);
    auto rank=[&](uint32_t i,unsigned s) {
        check((rows[i][4+s]>>4)==1, "Rank requested on non-strict receipt");
        return unsigned(rows[i][8])+(unsigned(rows[i][9])<<8);
    };
#else
    const auto keys=read<uint64_t>(path+"keys.u64");
    const size_t n=keys.size();
    check(n<missing,"Dense native owner exceeds uint32");
    const auto graph=read<Neighbors>(path+"neighbors.u32",n);
    const auto reverse=read<Slots>(path+"reverse.u8",n);
    const auto core=read<uint8_t>(path+"core-mask.u8",n);
    const auto rows=read<Row>(path+"rows.u8",n);
    const auto flux=read<Electric>(path+"electric.i8",n);
    auto rank=[&](uint32_t i,unsigned s) {return unsigned(rows[i][8+2*s])+(unsigned(rows[i][9+2*s])<<8);};
#endif
    auto face=[&](uint32_t start,unsigned port) {
        uint32_t a=start;unsigned s=port;
        Face f{uint64_t(3)*keys[a]+s,0,0,true};
        bool measured=true;
        for(unsigned step=1;step<=6;++step) {
            uint32_t b=graph[a][s];
            if(b==missing) return Face{(uint64_t(1)<<63)|(uint64_t(3)*keys[start]+port),0,unread,false};
            const unsigned t=reverse[a][s];
            check(b<n && t<3 && graph[b][t]==a && reverse[b][t]==s,"Nonreciprocal face");
            const unsigned v=rows[a][4+s],w=rows[b][4+t];
            check((v>>4)==(w>>4) && (v&3)==((w>>2)&3) && ((v>>2)&3)==(w&3),"Local face receipts disagree");
            f.key=std::min(f.key,uint64_t(3)*keys[a]+s);f.core &= core[a] && core[b];
            if((v>>4)==1) f.curl+=int(v&3)-1;
            if(flux[a][s]==unread) measured=false;
            else {check(flux[b][t]==-flux[a][s],"Measured face flux disagrees");f.field+=flux[a][s];}
            a=b;s=(t+1)%3;
            if(a==start && s==port) {
                check(step>=5,"Unexpected short face");
                if (!measured) f.field=unread;
                return f;
            }
        }
        throw std::runtime_error("Native contour failed to close");
    };
    auto bond=[&](uint32_t a,uint32_t b,unsigned cut) {
        int payout=0;
        for(unsigned s=0;s<3;++s) {
            auto k=graph[a][s];
            if(k==b || k==missing || (rows[a][4+s]>>4)==3) continue;
            int load=rows[k][0];
            for(unsigned t=0;t<3;++t) if((rows[k][4+t]>>4)==1 && rank(k,t)<cut) load=1;
            payout+=rows[a][0]+load==2;
        }
        return payout;
    };
    std::unordered_map<uint64_t,uint32_t> seen;
    std::vector<Edge> edges;
    Union components;
    uint64_t total_strict=0,zero=0,positive=0,negative=0,quiet_reported=0,abstained_reported=0;
    for(uint32_t a=0;a<n;++a) {
        check(a==0 || keys[a]>keys[a-1],"Native addresses not increasing");
        check(uint64_t(keys[a])<static_cast<uint64_t>(1)<<48,"Unexpected native address offset");
        for(unsigned s=0;s<3;++s) {
            uint32_t b=graph[a][s]; if(b==missing || b<a) continue;
            check(b>a && b<n,"Invalid native peer");
            unsigned v=rows[a][4+s];
            if((v>>4)!=1) {
                if(core[a] && core[b]) {
                    if((v>>4)==0) {check(flux[a][s]==0,"Quiet seam changed flux");++quiet_reported;}
                    else {check((v>>4)==3 && flux[a][s]==unread,"Invalid abstention");++abstained_reported;}
                }
                continue;
            }
            ++total_strict;
            if(!core[a]&&!core[b]) continue;
            unsigned t=reverse[a][s],cut=rank(a,s);
            check(t<3 && graph[b][t]==a && reverse[b][t]==s,"Unpaired formation");
            if(core[a]&&core[b]) {
                check(rows[a][47] && rows[b][47] && rows[a][2]==2 && rows[b][2]==2
                      && rows[a][1]==1 && rows[b][1]==1 && rows[a][3]==s && rows[b][3]==t,
                      "Strict formation failed its persistent partner check");
            }
            auto w=rows[b][4+t];
            check(cut>0 && cut!=65535 && rank(b,t)==cut && (w>>4)==1 && ((v&3)==0 || (v&3)==2)
                  && (v&3)+(w&3)==2 && rows[a][0]==(v&3) && rows[b][0]==(w&3),"Strict source/rank disagreement");
            check(flux[a][s]!=unread && flux[a][s]==-flux[b][t] && flux[a][6]-flux[a][5]==flux[a][s]
                  && flux[b][6]-flux[b][5]==flux[b][t],"Endpoint Gauss failure");
            if(core[a] && core[b]){
                (flux[a][s]==0 ? zero : flux[a][s]>0 ? positive : negative)++;
            }
            Face l=face(a,s), r=face(b,t);
            check(l.key!=r.key,"Formation has duplicate faces");
            uint32_t idx=components.add();
            for(auto id:{l.key,r.key}){
                auto entry=seen.emplace(id,idx);if(!entry.second)components.join(idx,entry.first->second);
            }
            edges.push_back({0,l.key,r.key,a,b,int8_t(s),int8_t(t),int8_t(l.curl),int8_t(r.curl),
                int8_t(l.field),int8_t(r.field),int8_t(l.core&&r.core),int8_t(1+bond(a,b,cut)+bond(b,a,cut))});
        }
    }
    std::vector<bool> complete(edges.size(),true); std::vector<uint64_t> ids(edges.size(),UINT64_MAX);
    for(uint32_t i=0;i<edges.size();++i){
        auto root=components.root(i); const Edge& e=edges[i];
        ids[root]=std::min(ids[root],uint64_t(3)*keys[e.first]+uint64_t(e.first_slot));
        if(!e.complete)complete[root]=false;
    }
    for(uint32_t i=0;i<edges.size();++i){
        auto root=components.root(i);
        edges[i].component=ids[root];edges[i].complete=complete[root];
    }
    std::sort(edges.begin(),edges.end(),[](const Edge&a,const Edge&b){
        return a.component!=b.component?a.component<b.component:a.first<b.first;
    });
    std::ofstream dest(argv[2],std::ios::binary);
    check(bool(dest.write(reinterpret_cast<char const*>(edges.data()),edges.size()*sizeof(Edge))),"Cannot write formations");
    std::cout<<"{\"strict_seams_in_buffer\":"<<total_strict<<",\"core_or_crossing_strict_seams\":"<<edges.size()
             <<",\"core_quiet\":"<<quiet_reported<<",\"core_abstained\":"<<abstained_reported
             <<",\"core_first_total_negative\":"<<negative<<",\"core_first_total_zero\":"<<zero
             <<",\"core_first_total_positive\":"<<positive<<"}\n";
} catch(const std::exception& e) { std::cerr<<e.what()<<"\n";return 1; }
