// Reciprocal Seam v5. Inherit the preparation, gate footprints and detector
// calibration only. Never read primary records or electric outcomes from v4.
#define main inherited_primary_main
#include "coupled/coupled_run.cpp"
#undef main
#ifdef __APPLE__
#include <CommonCrypto/CommonDigest.h>
#else
#include <openssl/sha.h>
#endif

namespace {
using Electric = std::array<int8_t,8>;
using Visits = std::array<Byte,12>;
constexpr int8_t absent=-128;
constexpr int charge[7]={0,1,1,1,0,-3,-3};
constexpr Byte load[7]={0,1,1,1,1,1,2};
enum Reference : Byte { NONE, HOME, FORMED, MOVED_HOME, MOVED_FORMED, LOST_MATE };

void require(bool ok,const char* message) {
    if (!ok) throw std::runtime_error(message);
}

// Include the terminating NUL. Keys are native and independent of the cut.
template<size_t N>
std::array<Byte,32> digest(const char (&domain)[N],Key seed,Key shot,Key a,Key b) {
    Byte input[N+32];
    memcpy(input,domain,N);
    store64(input+N,seed);store64(input+N+8,shot);
    store64(input+N+16,a);store64(input+N+24,b);
    std::array<Byte,32> result;
#ifdef __APPLE__
    CC_SHA256(input,sizeof(input),result.data());
#else
    SHA256(input,sizeof(input),result.data());
#endif
    return result;
}

struct Primary : Run {
    Key shot;
    Visits* visits;
    Electric* electric;
    Key odd=0, exchanges=0, liveStrict=0, liveOdd=0, work18=0;
    Key residual=0, coreResidual=0, mobile=0, coreMobile=0;
    Key booked=0, transferred=0, coreCount=0, strictCore=0;
    Key initialLoad=0, terminalLoad=0, initialSquares=0, terminalSquares=0;
    int64_t initialCharge=0, terminalCharge=0;
    std::array<Key,12> status{};
    std::array<Key,6> classes{}, acquired{};
    std::array<Key,7> initial{}, terminal{};

    Primary(Id owners,Key seed_,const Neighbours* graph,const Byte* reverse,
            const Byte* native_mouth,const Byte* core_,const Key* keys_,
            Byte* out,const Table& tab,Key shot_,Visits* visits_,Electric* electric_)
        :Run(owners,seed_,graph,reverse,native_mouth,core_,keys_,out,tab),
         shot(shot_),visits(visits_),electric(electric_) {}

    Byte start(Id i) const {
        if (row(i)[0]!=1) return row(i)[0]==2 ? 6 : 0;
        for (Key trial=0;;++trial) {
            Byte u=digest("reciprocal-seam-electric-stock",seed,shot,key(i),trial)[0];
            if (u<255) return 1+u%5;
        }
    }

    void prepare() {
        initialize();
        for (Id i=0;i<n;++i) {
            require(!core || core[i]<=1,"invalid report mask");
            Byte a=start(i);
            Visits& v=visits[i];v.fill(255);
            v[0]=v[1]=a; v[11]=load[a]==1 ? HOME : NONE;
            Electric& e=electric[i];e.fill(absent);
            e[5]=e[6]=charge[a];
            initialLoad+=load[a];
            initialSquares+=load[a]*load[a];
            initialCharge+=charge[a];++initial[a];
        }
    }

    void compare(Id a,unsigned s,Id b,unsigned t) {
        Byte *x=row(a),*y=row(b);
        auto &u=visits[a],&v=visits[b];
        const Byte left=u[1],right=v[1],l=load[left],r=load[right];
        require(x[4+s]==255 && y[4+t]==255,"repeated contact");
        ++offers;boundary.gateway(a,b);
        if (!(x[7]&(1<<s)) || !(y[7]&(1<<t))) {
            ++abstain;
            store16(x+8+2*s,0);store16(y+8+2*t,0);
            x[4+s]=l|(r<<2)|48;y[4+t]=r|(l<<2)|48;
            return;
        }
        std::array<Id,8> support{a,b,nbr[a][0],nbr[a][1],nbr[a][2],nbr[b][0],nbr[b][1],nbr[b][2]};
        unsigned depth=1;
        for (Id i:support) if (i!=missing) depth=std::max<unsigned>(depth,last[i]+1);
        store16(x+8+2*s,depth);store16(y+8+2*t,depth);
        for (Id i:support) if (i!=missing) last[i]=depth;
        maxdepth=std::max(maxdepth,depth);
        u[2+s]=left;v[2+t]=right;
        Byte action=0;
        Key ka=key(a),kb=key(b),lo=std::min(ka,kb),hi=std::max(ka,kb);
        if (l==r) {
            ++quiet;
        } else if (l+r==2) {
            ++strict;action=1;
            if (reporting(a)&&reporting(b)) ++strictCore;
            auto bytes=digest("reciprocal-seam-electric",seed,shot,lo,hi);
            u[1]=((bytes[0]&1)^(ka>kb)) ? 4 : 5;
            v[1]=9-u[1];
            u[8+s]=v[8+t]=bytes[1]&1;
            x[3]=s;y[3]=t;
            u[11]=v[11]=FORMED;
        } else {
            ++odd;action=2;
            const Byte c=(digest("reciprocal-seam-v5-odd",seed,shot,lo,hi)[0]&1)^(ka>kb);
            u[8+s]=c;v[8+t]=1-c;
            if ((l+r)/2+c!=l) {
                ++exchanges;
                std::swap(u[1],v[1]);std::swap(u[11],v[11]);
                auto mark=[](Byte& ref) {
                    if (ref==HOME) ref=MOVED_HOME;
                    if (ref==FORMED) ref=MOVED_FORMED;
                };
                mark(u[11]);mark(v[11]);
                x[3]=y[3]=255;
            }
            require(load[u[1]]==(l+r)/2+c,"wrong tie placement");
        }
        x[4+s]=l|(r<<2)|(action<<4);y[4+t]=r|(l<<2)|(action<<4);
        u[5+s]=u[1];v[5+t]=v[1];
        x[1]=load[u[1]];y[1]=load[v[1]];
        int j=charge[u[1]]-charge[left];
        require(x[1]+y[1]==l+r && j==charge[right]-charge[v[1]],"local load or charge failure");
        electric[a][s]=j;electric[b][t]=-j;
        electric[a][6]=charge[u[1]];electric[b][6]=charge[v[1]];
        work18+=j*j;
        if (j) { liveStrict+=action==1;liveOdd+=action==2; }
    }
    void pass() {
        std::vector<Id> order(n),scratch(n);std::iota(order.begin(),order.end(),0);
        for(unsigned shift=0;shift<64;shift+=16){
            std::vector<Id> position(65536,0);
            for(Id i:order)++position[(ballot[i]>>shift)&65535];
            Id end=0;
            for(auto &bin:position){Id size=bin;bin=end;end+=size;}
            for(Id i:order)scratch[position[(ballot[i]>>shift)&65535]++]=i;
            scratch.swap(order);
        }
        // This lexicographic serialization is a legal linear extension of the sealed
        // Book. Native rank tuples compare high component then low component.
        for(auto it=order.rbegin();it!=order.rend();++it){
            Id a=*it;std::array<unsigned,3> slots{0,1,2};
            std::sort(slots.begin(),slots.end(),[&](unsigned i,unsigned j){
                Id u=nbr[a][i],v=nbr[a][j];
                return u!=missing&&(v==missing||ballot[u]>ballot[v]);
            });
            for(unsigned s:slots){
                Id b=nbr[a][s];if(b==missing||ballot[a]<=ballot[b])continue;
                compare(a,s,b,reciprocal[3*Key(a)+s]);
            }
        }
    }

    void audit() {
        require(offers==abstain+strict+quiet+odd,"missed receipt");
        for (Id a=0;a<n;++a) {
            Byte *r=row(a);
            auto& v=visits[a];
            auto& e=electric[a];
            if (v[11]==FORMED) {
                require(r[3]<3,"unlocated strict reference");
                Id b=nbr[a][r[3]];
                if (visits[b][11]!=FORMED || row(b)[3]!=reciprocal[3*Key(a)+r[3]])
                    v[11]=LOST_MATE;
            }
            r[2]=v[11]==NONE ? 0 : (v[11]==HOME || v[11]==MOVED_HOME ? 1 : 2);
            require(r[1]==load[v[1]] && (r[1]==1)==(r[2]!=0),"terminal provenance failure");
            int div=0;
            for (unsigned s=0;s<3;++s) {
                Id b=nbr[a][s];
                if (b==missing) {
                    require(r[4+s]==255 && e[s]==absent,"receipt at missing edge");
                    continue;
                }
                auto t=reciprocal[3*Key(a)+s];
                Byte other=row(b)[4+t], own=r[4+s];
                bool active=(r[7]&(1<<s)) && (row(b)[7]&(1<<t));
                require(own!=255 && (own>>4)==(other>>4) && (own&3)==((other>>2)&3)
                     && ((own>>2)&3)==(other&3) && (own>>4!=3)==active,"nonreciprocal input");
                if (!active) {require(e[s]==absent,"unenrolled current");continue;}
                require(v[5+s]<7 && v[2+s]<7 && e[s]==-electric[b][t] &&
                        e[s]==charge[v[5+s]]-charge[v[2+s]],"nonreciprocal flux");
                div+=e[s];
                if (a<b) {
                    int d=std::abs(int(r[1])-row(b)[1]);
                    residual+=d==2;mobile+=d==1;
                    if (reporting(a)&&reporting(b)) {coreResidual+=d==2;coreMobile+=d==1;}
                }
            }
            require(div==e[6]-e[5] && e[6]==charge[v[1]],"Gauss residual");
            terminalLoad+=r[1];terminalSquares+=r[1]*r[1];
            terminalCharge+=e[6];++terminal[v[1]];
        }
        require(initialLoad==terminalLoad && initialCharge==terminalCharge
                && initialSquares==terminalSquares+2*strict,"inventory or quadratic drop");
    }

    void detect() {
        // Test stationary custody before invoking the inherited detector.
        // A moved stock needs a new reference experiment. It cannot present
        // the old owner's held contact even if it returned to that address.
        for (Id a=0;a<n;++a) {
            auto r=row(a);
            auto ref=visits[a][11];
            if (ref<=FORMED) probe(a);
            else {
                int s=sibling_slot(a);
                bool clean=s>=0 && boundary.clean(a);
                if (s>=0) {
                    r[23]=s;
                    Id b=nbr[a][s];
                    clean=clean && boundary.clean(b);
                    for (Id p:{a,b}) for (Id j:nbr[p])
                        clean=clean && j!=missing && boundary.clean(j);
                }
                r[47]=clean;
                r[22]=clean ? 6+ref : 6;
            }
            if (reporting(a)) {
                require(r[47]==1,"uncertified appointment at core owner");
                ++coreCount;++classes[ref];++status[r[22]];
                if (r[22]==1) ++acquired[ref];
            }
        }
        for (Id a=0;a<n;++a) {
            auto r=row(a);
            if (r[22]!=1) continue;
            unsigned s=r[23], t=reciprocal[3*Key(a)+s];
            Id b=nbr[a][s];
            row(b)[37+t]=(r[2]==1?8:16)|((r[2]==1?r[31]:r[35]&1)<<1)|(r[2]==1?r[32]:r[36]&1);
            if (r[2]==2) {
                Byte* held=row(nbr[a][r[3]]);
                held[45]=r[34]/4;held[46]=((r[35]>>1)&1)|(((r[36]>>1)&1)<<1);
            }
            Electric& first=electric[a];Electric& second=electric[b];
            require(first[7]==absent && second[7]==absent && first[s]!=absent
                    && first[s]==-second[t],"booked contact collision");
            int diff=second[6]-first[6];
            first[3]=first[s]+diff;second[3]=second[t]-diff;
            first[4]=first[3]-diff;second[4]=second[3]+diff;
            require(first[4]==first[s] && second[4]==second[t] && first[3]==-second[3],"booking inverse");
            first[7]=s;second[7]=t;
            ++booked;transferred+=diff!=0;
        }
    }

    void receipt(const std::string& primary,const std::string& flux) {
        std::ofstream out(primary),e(flux);
        require(out.good() && e.good(),"cannot open summaries");
        out<<"{\n\"schema\":\"oph.reciprocal-seam-v5.primary.v1\",\"law\":\"reciprocal_seam_v5\""
           <<",\"seed\":"<<seed<<",\"shot\":"<<shot<<",\"passes\":1"
           <<",\"owners_including_halo\":"<<n<<",\"reported_owners\":"<<coreCount
           <<",\"row_bytes\":48,\"visit_bytes\":12,\"max_dependency_depth\":"<<maxdepth
           <<",\"processed_gateway_opportunities_all_owners\":"<<offers
           <<",\"enrolled_all_owners\":"<<offers-abstain<<",\"abstained_all_owners\":"<<abstain
           <<",\"strict_all_owners\":"<<strict<<",\"strict_both_core\":"<<strictCore
           <<",\"quiet_all_owners\":"<<quiet<<",\"odd_all_owners\":"<<odd
           <<",\"exchanges_all_owners\":"<<exchanges
           <<",\"residual_strict_all_owners\":"<<residual<<",\"residual_strict_both_core\":"<<coreResidual
           <<",\"residual_odd_all_owners\":"<<mobile<<",\"residual_odd_both_core\":"<<coreMobile
           <<",\"total_load\":"<<initialLoad<<",\"total_charge_thirds\":"<<initialCharge
           <<",\"initial_squares\":"<<initialSquares<<",\"terminal_squares\":"<<terminalSquares
           <<",\"initial_labels\":";list(out,initial);out<<",\"terminal_labels\":";list(out,terminal);
        out<<",\"core_reference_counts\":";list(out,classes);
        out<<",\"core_acquisitions_by_reference\":";list(out,acquired);
        out<<",\"core_probe_status_counts\":";list(out,status);
        out<<",\"core_trial_counts\":";list(out,trials);
        out<<",\"core_signed_chart_counts\":";list(out,charts);
        out<<",\"core_analyzer_counts\":";list(out,blades);
        out<<",\"terminal_reader\":\"stationary original or intact pair, fresh detector copies\""
           <<",\"all_core_dependencies_certified\":true}\n";
        e<<"{\n\"schema\":\"oph.reciprocal-seam-v5.electric.v1\",\"law\":\"reciprocal_seam_v5\""
         <<",\"owners\":"<<n<<",\"reported_owners\":"<<coreCount<<",\"seed\":"<<seed<<",\"shot\":"<<shot
         <<",\"unit\":\"e/3\",\"record_bytes\":8,\"missing_i8\":-128,\"charge_thirds\":[0,1,1,1,0,-3,-3]"
         <<",\"fields\":[\"primary_slot_0\",\"primary_slot_1\",\"primary_slot_2\",\"booked_idle_outward\","
         <<"\"booked_idle_returned\",\"initial_charge\",\"terminal_charge\",\"booked_slot\"]"
         <<",\"counts\":{\"strict_seams\":"<<strict<<",\"nonzero_strict_seams\":"<<liveStrict
         <<",\"odd_seams\":"<<odd<<",\"nonzero_odd_seams\":"<<liveOdd
         <<",\"odd_exchanges\":"<<exchanges<<",\"quiet_seams\":"<<quiet<<",\"abstained_seams\":"<<abstain
         <<",\"booked_swaps\":"<<booked<<",\"nonzero_booked_transfers\":"<<transferred
         <<",\"sum_primary_flux_squared\":"<<work18<<",\"gauss_residual_failures\":0}}\n";
        out.close();e.close();
        require(out.good() && e.good(),"summary write failed");
    }
};
}

int main(int argc,char** argv) try {
    std::map<std::string,std::string> args;
    require((argc-1)%2==0,"use --argument value");
    for(int i=1;i<argc;i+=2) require(args.emplace(argv[i],argv[i+1]).second,"duplicate argument");
    if (!args.count("--shot")) args["--shot"]="0";
    require(args.size()==12,"expected geometry, owners, keys, core, tables, seed, rows, visits, electric, summary, electric-summary and optional shot");
    Key n=std::stoull(args.at("--owners"));
    require(n && n<missing,"unsupported owner count");
    auto dir=args.at("--geometry")+"/";
    Table tab(args.at("--tables"));
    auto peer=(const Neighbours*)mapped(dir+"neighbors.u32",12*n);
    auto rev=(const Byte*)mapped(dir+"reverse.u8",3*n);
    auto ports=(const Byte*)mapped(dir+"ports.u8",3*n);
    auto core=args.at("--core")=="all" ? nullptr : (const Byte*)mapped(args.at("--core"),n);
    auto keys=args.at("--keys")=="implicit" ? nullptr : (const Key*)mapped(args.at("--keys"),8*n);
    auto out=(Byte*)mapped(args.at("--rows"),48*n,true);
    auto visits=(Visits*)mapped(args.at("--visits"),12*n,true);
    auto electric=(Electric*)mapped(args.at("--electric"),8*n,true);
    Primary run(n,std::stoull(args.at("--seed")),peer,rev,ports,core,keys,out,tab,
                std::stoull(args.at("--shot")),visits,electric);
    run.prepare();run.pass();run.audit();run.detect();
    require(!msync(out,48*n,MS_SYNC) && !msync(visits,12*n,MS_SYNC)
            && !msync(electric,8*n,MS_SYNC),"output flush");
    run.receipt(args.at("--summary"),args.at("--electric-summary"));
    return 0;
} catch(const std::exception& e) {
    std::cerr<<"v5_primary: "<<e.what()<<"\n";return 1;
}
