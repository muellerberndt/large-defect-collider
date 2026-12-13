// Compare both ends of every internal primary contact and every matched idle booking.
// c++ -O3 -std=c++17 census.cpp -o census && ./census WORK EDGES.bin OUTPUT.json
// WORK must be the verified projection made by compact.py. EDGES includes truncated
// components. This tests the material copy at the receiver. Port identities and the
// held partner's material bits require the original rows, outside this projection.
#include <array>
#include <cstdint>
#include <fcntl.h>
#include <fstream>
#include <iostream>
#include <limits>
#include <stdexcept>
#include <string>
#include <sys/mman.h>
#include <sys/stat.h>
#include <unistd.h>
#include <vector>

using namespace std;
using U = uint32_t;
using Byte = uint8_t;
using Count = uint64_t;
using Row = array<Byte,18>;
using Electric = array<int8_t,8>;
using Slots = array<Byte,3>;
using Neighbors = array<U,3>;
struct Edge {
    uint64_t component,left_face,right_face;
    U first,second;
    int8_t first_slot,second_slot,left_curl,right_curl,left_field,right_field,complete,work;
};
static_assert(sizeof(Edge)==40);
constexpr int NA=-128;
constexpr U missing=numeric_limits<U>::max();
constexpr const char *pin="da2481fb5502cd5e7dfe3a99d7962a596a7ad33af50034299f46ba4a97ee5c07";

static void check(bool ok, const char *what, U row=missing) {
    if (!ok) throw runtime_error(string(what)+(row==missing?"":" at row "+to_string(row)));
}
template<class T>
struct Map {
    size_t n;
    const T *v;
    explicit Map(const string &path,size_t expected=0) {
        int fd=open(path.c_str(),O_RDONLY);
        if (fd<0) throw runtime_error("Cannot read "+path);
        struct stat st{};
        if (fstat(fd,&st) || st.st_size<=0 || size_t(st.st_size)%sizeof(T) ||
            (expected && size_t(st.st_size)!=expected*sizeof(T)))
            throw runtime_error("Bad size for "+path);
        n=size_t(st.st_size)/sizeof(T);
        void *p=mmap(nullptr,st.st_size,PROT_READ,MAP_PRIVATE,fd,0);
        close(fd);
        if (p==MAP_FAILED) throw runtime_error("Cannot map "+path);
        v=static_cast<const T*>(p);
    }
    ~Map(){munmap(const_cast<T*>(v),n*sizeof(T));}
    const T &operator[](size_t i) const {return v[i];}
};
struct Pair {
    U a=missing,b=missing;
    int s=0,t=0;
    void keep(U i,int u,U j,int v) {
        if(a==missing) *this={i,j,u,v};
    }
};
template<class T> void numbers(ostream &out,const T &arr) {
    out << '[';
    bool first=true;
    for(auto x:arr) { if(!first) out<<','; out<<x; first=false; }
    out << ']';
}
int rank_of(const Row &r) {return r[8]+256*r[9];}
bool charge(int load,int q) {
    return (load==0 && q==0) || (load==2 && q==-3) ||
           (load==1 && (q==1 || q==0 || q==-3));
}

int main(int argc,char **argv) try {
    check(argc==4,"Expected WORK EDGES.bin OUTPUT.json");
    uint16_t one=1;
    check(*reinterpret_cast<Byte*>(&one)==1,"Little-endian data required");
    const string dir=string(argv[1])+"/";
    string stamp;
    ifstream verified(dir+"verified");
    getline(verified,stamp);
    Map<U> keys(dir+"keys.u32");
    check(keys.n<missing,"Owner count overflow");
    const U n=U(keys.n);
#ifdef CENSUS_FIXTURE
    check(stamp=="synthetic" && n<10000,"Expected synthetic test");
    const char *run="synthetic";
#else
    check(stamp==pin && n==296040529,"Expected verified Level 202 projection");
    const char *run="level202-r13952";
#endif
    Map<Row> r(dir+"compact.u8",n);
    Map<Electric> e(dir+"electric.i8",n);
    Map<Byte> core(dir+"core-mask.u8",n);
    Map<Neighbors> g(dir+"neighbors.u32",n);
    Map<Slots> rev(dir+"reverse.u8",n);

    // Bits 1 and 2 are exclusive strict memberships. Bit 4 records a receiver
    // indexed in the complete route table, including a return to the partner.
    vector<Byte> flags(n);
    Count complete=0,incomplete=0,additional=0,thirdComplete=0;
    {
        Map<Edge> edges(argv[2]);
        uint64_t prev=0;
        int last=-1;
        for(size_t k=0;k<edges.n;++k) {
            const auto &d=edges[k];
            const U a=d.first,b=d.second;
            int s=d.first_slot,t=d.second_slot;
            check(a<b && b<n && (core[a]||core[b]) && s>=0 && s<3 && t>=0 && t<3 &&
                  g[a][s]==b && g[b][t]==a && rev[a][s]==t && rev[b][t]==s,"Edge identity",a);
            check((d.complete==0 || d.complete==1) && (!d.complete || (core[a]&&core[b])) &&
                  (!k || d.component>prev || (d.component==prev && d.complete==last)),
                  "Edge component order or coverage",a);
            prev=d.component; last=d.complete;
            check(!(flags[a]&3) && !(flags[b]&3) && r[a][4+s]>>4==1 && r[b][4+t]>>4==1 &&
                  rank_of(r[a])>0 && rank_of(r[a])<65535 && rank_of(r[a])==rank_of(r[b]),
                  "Strict edge coverage or rank",a);
            for(U i:{a,b}) if(core[i]) flags[i]|=d.complete?1:2;
            if(!d.complete) {++incomplete; additional+=core[a]+core[b]; continue;}
            ++complete;
            if(r[a][10]==1) {
                int slot=r[a][11];
                check(slot<3 && g[a][slot]<n,"Complete source route",a);
                U y=g[a][slot];
                flags[y]|=4;
                thirdComplete+=(y!=b && core[y]);
            }
        }
    }

    Count reporting=0,formed=0,strict=0,moving=0,quiet=0,abstained=0,boundary=0;
    Count cross=0,crossStrict=0,crossBooked=0,crossMove=0;
    Count booked=0,transfer=0,neither=0,neitherMove=0,noStation=0,noStationMove=0;
    Count singles=0,equal=0,partner=0,third=0,completeThird=0;
    Count outward=0,falseNeg=0,falsePos=0,finalOnly=0;
    Count changedLoad=0,changedCharge=0,issuerCount=0,issuerTransfer=0;
    Count stations=0,receivers=0,thirdInternal=0,thirdLower=0,thirdUpper=0;
    array<Count,9> terminal{};
    array<Count,157> trials{};
    array<array<Count,9>,4> hist{};
    Pair idleMove,idleEqual,birthMove,birthZero,silent,thirdCase,partnerCase,cancelled,external;

    for(U i=0;i<n;++i) {
        check((!i||keys[i]>keys[i-1]) && core[i]<=1,"Offset or core",i);
        if(!core[i]) continue;
        ++reporting;
        const auto &a=r[i];
        const auto &p=e[i];
        bool birth=a[2]==2, issuer=a[10]==1, has=p[7]!=NA;
        check(a[7]==1 && a[10]<terminal.size() && charge(a[0],p[5]) && charge(a[1],p[6]),
              "Certificate, terminal or charge",i);
        ++terminal[a[10]];
        if(issuer) {
            check(a[12]<trials.size() && has && a[11]==p[7],"Issuer route or trial",i);
            ++trials[a[12]];
        }
        check(birth==bool(flags[i]&3) && birth==(a[0]!=a[1]) &&
              a[2]==(birth?2:int(a[0]==1)) &&
              (!birth || (a[1]==1 && a[3]<3 && p[6]!=1)),"Formation inventory",i);
        formed+=birth;
        stations+=flags[i]!=0;
        receivers+=(flags[i]==4);
        check(has ? (p[7]>=0 && p[7]<3 && p[7]==a[16] && p[3]!=NA && p[4]!=NA &&
                    a[17]!=255 && p[p[7]]!=NA && p[4]==p[p[7]]) :
                    (a[16]==255 && a[17]==255 && p[3]==NA && p[4]==NA),"Reservation or inverse",i);
        int balance=0;
        for(int s=0;s<3;++s) {
            U j=g[i][s];
            int t=rev[i][s];
            check(j<n && i!=j && t<3 && g[j][t]==i && rev[j][t]==s,"Reciprocal slot",i);
            int h=a[4+s]>>4;
            check((h==1)==(birth && a[3]==s) &&
                  ((h==0 && p[s]==0) || (h==3 && p[s]==NA) ||
                   (h==1 && (a[4+s]==18 || a[4+s]==24) && (a[4+s]&3)==a[0] &&
                    p[s]==p[6]-p[5])),"Primary guard or charge",i);
            if(p[s]!=NA) balance+=p[s];
            bool reserved=p[7]==s;
            if(!core[j]) {
                ++cross; crossStrict+=h==1; crossBooked+=reserved;
                crossMove+=reserved && p[3]!=p[s];
                continue;
            }
            // Independent endpoint controls count changed loads/charges and use
            // material issuer records with settled charges, before pair ordering.
            if(a[0]!=a[1] && a[3]==s) {
                ++changedLoad; changedCharge+=p[5]!=p[6];
            }
            if(issuer && a[11]==s) {
                ++issuerCount; issuerTransfer+=p[6]!=e[j][6];
            }
            if(i>j) continue;
            const auto &b=r[j];
            const auto &q=e[j];
            check((b[4+t]>>4)==h && (h==3 ? q[t]==NA : q[t]==-p[s]) &&
                  (a[4+s]&3)==((b[4+t]>>2)&3) && (b[4+t]&3)==((a[4+s]>>2)&3) &&
                  reserved==(q[7]==t),"Primary or reservation copies",i);
            if(h==1) {
                check(a[0]+b[0]==2 && a[0]!=b[0] && p[6]+q[6]==-3 &&
                      (flags[i]&3)==(flags[j]&3),"Strict partners",i);
                ++strict; moving+=p[s]!=0; boundary+=bool(flags[i]&2);
                if(!reserved) (p[s]?birthMove:birthZero).keep(i,s,j,t);
            } else if(h==0) {
                ++quiet;
                if(!reserved) silent.keep(i,s,j,t);
            } else ++abstained;
            if(!reserved) continue;
            check(issuer!=(b[10]==1),"Issuer not unique",i);
            U x=issuer?i:j,y=issuer?j:i;
            int u=issuer?s:t,v=issuer?t:s;
            const auto &src=r[x];
            const auto &dst=r[y];
            const auto &f=e[x];
            const auto &z=e[y];
            bool isFormed=src[2]==2, same=isFormed && src[3]==u;
            bool held=!isFormed, both=held && dst[2]==1;
            check((dst[2]==2)==same && src[16]==u && dst[16]==v && src[17]==dst[17] &&
                  (isFormed ? (src[14]<4 && src[15]<4 && (src[13]&3)<3 && (src[13]>>2)<3 &&
                      src[17]==16+2*(src[14]&1)+(src[15]&1)) :
                      (src[2]==1 && src[17]>=8 && src[17]<=11)),
                  "Material issuer and receiver copy",x);
            int d=f[3]-f[u];
            check(f[u]!=NA && f[3]==-z[3] && f[4]==f[u] && z[4]==z[v] &&
                  d==z[6]-f[6] && d==z[4]-z[3] && d>=-4 && d<=4 && d!=2 && d!=-2,
                  "Outward charge, signed transfer or return",x);
            bool moved=d!=0, absent=!flags[x]&&!flags[y];
            check(absent==held,"Station membership and booking class",x);
            ++booked; transfer+=moved;
            neither+=held; neitherMove+=held && moved;
            noStation+=absent; noStationMove+=absent && moved;
            singles+=both; equal+=both && !moved;
            partner+=same;
            if(isFormed && !same) {
                ++third;
                completeThird+=bool(flags[x]&1);
                if(flags[x]&1) thirdCase.keep(x,u,y,v);
                else external.keep(x,u,y,v);
                if(core[g[x][src[3]]]) {
                    ++thirdInternal;
                    if((src[13]&3)==2) {
                        if(src[15]&1) ++thirdUpper; else ++thirdLower;
                    }
                }
            }
            outward+=f[3]!=0; falsePos+=f[3]!=0 && !moved;
            falseNeg+=f[3]==0 && moved; finalOnly+=f[4]!=f[u];
            ++hist[held?(both?0:1):(same?3:2)][d+4];
            if(both) (moved?idleMove:idleEqual).keep(x,u,y,v);
            if(same) partnerCase.keep(x,u,y,v);
            if(moved && !f[3]) cancelled.keep(x,u,y,v);
        }
        check(balance==p[6]-p[5],"Home charge balance",i);
    }
    check(2*(strict+quiet+abstained)+cross==3*reporting && 2*strict+crossStrict==formed &&
          2*complete+additional==formed && strict==complete+boundary &&
          boundary+crossStrict==incomplete && completeThird==thirdComplete &&
          changedLoad==2*strict && changedCharge==2*moving &&
          issuerCount==booked && issuerTransfer==transfer &&
          booked==neither+partner+third && outward+falseNeg==transfer+falsePos &&
          finalOnly==0 && noStation==neither && noStationMove==neitherMove,"Census coverage");
#ifndef CENSUS_FIXTURE
    check(reporting==292008385 && formed==25004519 && strict==12501370 && moving==6248172 &&
          crossStrict==1779 && thirdInternal==1605211 && thirdLower==268164 && thirdUpper==267069,
          "Disagreement with independent opposite-home scan");
    check(idleMove.a!=missing && idleEqual.a!=missing && birthMove.a!=missing &&
          birthZero.a!=missing && silent.a!=missing,"Missing control examples");
#endif
    ofstream out(argv[3]);
    check(out.good(),"Output file");
    auto endpoint=[&](U i,int s) {
        const auto &a=r[i];
        const auto &p=e[i];
        bool has=p[7]==s;
        out<<"{\"row\":"<<i<<",\"offset\":"<<keys[i]<<",\"slot\":"<<s
           <<",\"port\":null,\"formed\":"<<(a[2]==2?"true":"false")
           <<",\"initial\":"<<int(p[5])<<",\"settled\":"<<int(p[6])
           <<",\"primary\":"<<int(p[s])
           <<",\"outward\":"<<(has?to_string(p[3]):"null")
           <<",\"returned\":"<<(has?to_string(p[4]):"null")
           <<",\"initial_load\":"<<int(a[0])<<",\"settled_load\":"<<int(a[1])
           <<",\"gateway_byte\":"<<int(a[4+s])
           <<",\"strict_rank\":"<<((a[4+s]>>4)==1?to_string(rank_of(a)):"null")
           <<",\"terminal_status\":"<<int(a[10])
           <<",\"material_byte\":"<<(has?to_string(a[17]):"null")
           <<",\"station_flags\":"<<int(flags[i])<<"}";
    };
    auto pair=[&](const char *name,const Pair &h) {
        out<<'"'<<name<<"\":";
        if(h.a==missing) {out<<"null";return;}
        out<<"{\"a\":"; endpoint(h.a,h.s);
        out<<",\"b\":"; endpoint(h.b,h.t);
        const auto &a=r[h.a];
        if(e[h.a][7]==h.s) {
            out<<",\"issuer_delta\":"<<e[h.a][3]-e[h.a][h.s]
               <<",\"trial\":"<<int(a[12]);
            if(a[2]==2) {
                out<<",\"axes\":"<<int(a[13])<<",\"raw\":"<<int(a[14])
                   <<",\"corrected\":"<<int(a[15])<<",\"strict_partner_offset\":"
                   <<keys[g[h.a][a[3]]];
            }
        }
        out<<'}';
    };
    out<<"{\"schema\":\"oph.observer-census.v4\",\"release\":\"20261203-electric-seams-v1\","
       <<"\"run\":\""<<run<<"\",\"manifest_sha256\":\""<<stamp<<"\",\"shot\":0,"
       <<"\"reporting\":"<<reporting<<",\"primary\":{\"strict\":"<<strict<<",\"moving\":"<<moving
       <<",\"quiet\":"<<quiet<<",\"abstained\":"<<abstained<<",\"strict_boundary\":"<<boundary<<"},"
       <<"\"booked\":{\"total\":"<<booked<<",\"moving\":"<<transfer
       <<",\"neither_formed\":"<<neither<<",\"neither_moving\":"<<neitherMove
       <<",\"no_station\":"<<noStation<<",\"no_station_moving\":"<<noStationMove
       <<",\"held_singles\":"<<singles<<",\"held_singles_equal\":"<<equal
       <<",\"original_partner\":"<<partner<<",\"formed_third\":"<<third
       <<",\"formed_third_complete\":"<<completeThird<<",\"outward_nonzero\":"<<outward
       <<",\"outward_false_negative\":"<<falseNeg<<",\"outward_false_positive\":"<<falsePos
       <<",\"final_only\":"<<finalOnly<<"},"
       <<"\"one_reporting_end\":{\"primary_slots\":"<<cross<<",\"strict_slots\":"<<crossStrict
       <<",\"booked_slots\":"<<crossBooked<<",\"moving_booked_slots\":"<<crossMove<<"},"
       <<"\"coverage\":{\"owners\":"<<n<<",\"core_strict_halves\":"<<formed
       <<",\"complete_seams\":"<<complete<<",\"incomplete_seams\":"<<incomplete
       <<",\"additional_stations\":"<<additional<<",\"indexed_core_stations\":"<<stations
       <<",\"receiver_only_core_stations\":"<<receivers<<"},"
       <<"\"controls\":{\"changed_load_ends\":"<<changedLoad<<",\"changed_charge_ends\":"<<changedCharge
       <<",\"material_issuers\":"<<issuerCount<<",\"unequal_charge_issuers\":"<<issuerTransfer
       <<",\"third_receipts_all_three_core\":"<<thirdInternal<<",\"third_z_lower\":"<<thirdLower
       <<",\"third_z_upper\":"<<thirdUpper<<"},\"terminal_status\":";
    numbers(out,terminal);
    out<<",\"acquired_trial_counts\":"; numbers(out,trials);
    out<<",\"signed_change_from_minus4_to_plus4\":{";
    const char *names[]={"held_to_held","held_to_nonsingle","formed_to_third","formed_to_partner"};
    for(int k=0;k<4;++k) {
        if(k) out<<',';
        out<<'"'<<names[k]<<"\":";
        numbers(out,hist[k]);
    }
    out<<"},\"examples\":{";
    pair("idle_moving",idleMove); out<<',';pair("idle_equal",idleEqual);
    out<<',';pair("primary_moving",birthMove); out<<',';pair("primary_zero",birthZero);
    out<<',';pair("quiet",silent);
    out<<"},\"witnesses\":{";
    pair("formed_to_third",thirdCase);out<<',';pair("formed_to_partner",partnerCase);
    out<<',';pair("outward_cancellation",cancelled);out<<',';pair("incomplete_to_third",external);
    out<<"}}\n";
    out.close();
    check(out.good(),"Failed to write census");
    return 0;
} catch(const exception &err) {
    cerr<<"Census failed: "<<err.what()<<'\n';
    return 1;
}
