// Compare load differences at participating homes with separate stored gateway
// receipts on geodesic rims. Bin simultaneous independent comparisons by rank.
#[allow(dead_code)]
#[path = "repair-history.rs"]
pub(crate) mod history;
use history::{Archive, Change, Trial, MISSING, STRIDE};
use std::collections::HashMap;
use std::env;
use std::fs::{self,File};
use std::io::{BufWriter,Write};

const FIELDS:usize=17;
type Book = HashMap<(u32,u32),i32>;

fn current(own:u8,strict:bool)->i32 {if strict {i32::from(own)-1} else {0}}

pub(crate) struct Rim {
    pub(crate) region:Vec<u32>,
    pub(crate) edges:Vec<(u32,usize,u32,usize)>,
    pub(crate) complete:bool,
}
impl Rim {
    pub(crate) fn measure_geometry(ar:&Archive,center:u32,radius:usize)->Self {
        let mut region=vec![center];
        let mut complete=true;
        let mut first=0;
        for _ in 0..radius {
            let last=region.len();
            for i in first..last {
                for slot in 0..3 {
                    let b=ar.peer(region[i],slot);
                    if b==MISSING {complete=false;} else if !region.contains(&b) {region.push(b);}
                }
            }
            first=last;
        }
        let mut edges=vec![];
        for &a in &region {for s in 0..3 {
            let b=ar.peer(a,s);
            if b==MISSING {complete=false;continue;}
            if region.contains(&b) {continue;}
            let back=ar.reverse(a,b);
            if ar.flags(a)&(1<<s)!=0 && ar.flags(b)&(1<<back)!=0 &&
                (ar.rank(a,s)==0 || ar.rank(a,s)==255 || ar.receipt(a,s)==255 || ar.receipt(b,back)==255) {complete=false;}
            edges.push((a,s,b,back));
        }}
        Self{region,edges,complete}
    }
    // Each rim observer reads the enrolled barrel through its own directed byte.
    fn inward(&self, ar:&Archive, alternate:&Book, at:u8)->(i32,i32) {
        let (mut ordinary,mut held)=(0,0);
        for &(a,s,b,back) in &self.edges {
            let r=ar.rank(a,s);let word=ar.receipt(a,s);
            if r==0 || r==255 || r>at || word==255 {continue;}
            let incoming=current(word&3,word>>4==1);
            let other=ar.receipt(b,back);
            assert_eq!(current(other&3,other>>4==1),-incoming);
            assert_eq!(ar.rank(b,back),r);
            ordinary-=incoming;
            held-=alternate.get(&(a,b)).copied().unwrap_or(incoming);
        }
        (ordinary,held)
    }
}

struct Monitor {
    counts:[i32;FIELDS],
    homes:HashMap<u32,i32>,
    alternate:Book,
    rims:HashMap<(u32,usize),Rim>,
    previous:Option<[(u32,[bool;2]);2]>,
    trace:bool,
}
impl Monitor {
    fn new(trace:bool)->Self {
        Self{counts:[0;FIELDS],homes:HashMap::new(),alternate:HashMap::new(),rims:HashMap::new(),previous:None,trace}
    }
    fn update(&mut self,e:&Change) {
        for (i,(a,b)) in [(e.a,e.b),(e.b,e.a)].into_iter().enumerate() {
            let before=i32::from(e.control_in[i])-i32::from(e.baseline_in[i]);
            let after=i32::from(e.control_out[i])-i32::from(e.baseline_out[i]);
            let old=current(e.baseline_in[i],e.baseline_strict);
            let new=current(e.control_in[i],e.control_strict);
            assert_eq!(self.homes.get(&a).copied().unwrap_or(0),before);
            assert_eq!(after-before,old-new,"Local comparison continuity failed");
            if after==0 {self.homes.remove(&a);} else {self.homes.insert(a,after);}
            if old!=new {assert!(self.alternate.insert((a,b),new).is_none());}
        }
    }
    fn cut(&mut self,ar:&Archive,rank:u8,changed_here:&[(u32,u32)]) {
        self.counts[1]+=1;
        if self.homes.is_empty() {
            assert!(self.previous.is_some());
            self.counts[3]+=1;self.previous=None;
            if self.trace {println!("C {rank} -1 -1");}
            return;
        }
        assert_eq!(self.homes.len(),2,"More than one charge and compensator in one held-write history");
        let mut ends=[(0,[false;2]);2];
        for (&p,&sign) in &self.homes {
            assert_eq!(sign.abs(),1);
            ends[usize::from(sign<0)].0=p;
        }
        assert_ne!(ends[0].0,ends[1].0);
        self.counts[2]+=1;
        if self.trace {println!("C {rank} {} {}",ends[0].0,ends[1].0);}
        for i in 0..2 {for radius in 1..=2 {
            let center=ends[i].0;
            let rim=self.rims.entry((center,radius)).or_insert_with(||Rim::measure_geometry(ar,center,radius));
            if !rim.complete {
                self.counts[7]+=1;
                if self.trace {println!("R {rank} {i} {center} {radius} 0 0 0 0 {}",rim.edges.len());}
                continue;
            }
            self.counts[6]+=1;
            let (base,controlled)=rim.inward(ar,&self.alternate,rank);
            let local=self.homes.iter().filter(|(p,_)|rim.region.contains(p)).map(|(_,q)|q).sum::<i32>();
            assert_eq!(controlled-base,local,"Perimeter byte currents and enclosed home loads disagree");
            if self.trace {
                println!("R {rank} {i} {center} {radius} 1 {base} {controlled} {local} {}",rim.edges.len());
                for &(a,s,b,back) in &rim.edges {println!("B {rank} {i} {radius} {a} {s} {b} {back}");}
            }
            let isolated=!rim.region.contains(&ends[1-i].0);
            ends[i].1[radius-1]=isolated;
            assert_eq!(local, if isolated {if i==0 {1} else {-1}}else{0});
            self.counts[if isolated {7+radius}else{9+radius}]+=1;
        }}
        if let Some(previous)=self.previous {
            let mut moved=0;
            for i in 0..2 {
                if previous[i].0!=ends[i].0 {
                    let (from,to)=(previous[i].0,ends[i].0);
                    assert!(changed_here.iter().any(|&e|e==(from,to)||e==(to,from)),
                            "A signed home difference moved without a native edge current");
                    moved+=1;self.counts[4+i]+=1;
                    if previous[i].1[0]&&ends[i].1[0] {
                        self.counts[12]+=1;
                        if previous[i].1[1]&&ends[i].1[1] {self.counts[13]+=1;}
                    }
                }
            }
            if moved==2 {self.counts[14]+=1;}
        }
        self.counts[15]+=i32::from(ends.iter().any(|p|p.1[0]&&p.1[1]));
        self.previous=Some(ends);
    }
    fn run(mut self,ar:&Archive,a:u32,slot:usize)->[i32;FIELDS] {
        let mut changes=vec![];
        let summary=Trial::default().run_with(ar,a,slot,|e|changes.push(e));
        self.counts[0]=summary[9];self.counts[16]=summary[10];
        if self.counts[0]!=0{return self.counts;}
        let mut rank=0;
        let mut gates=vec![];
        for e in &changes {
            if rank!=e.rank&&!gates.is_empty() {self.cut(ar,rank,&gates);gates.clear();}
            rank=e.rank;
            self.update(e);
            if e.baseline_strict!=e.control_strict {gates.push((e.a,e.b));}
        }
        if !gates.is_empty() {self.cut(ar,rank,&gates);}
        assert_eq!(summary[4] as usize,self.homes.len());
        assert!(self.counts[3]<=1);
        self.counts
    }
}

fn main(){
    let args:Vec<String>=env::args().collect();
    assert!(args.len()==4||args.len()==5,"Use packed native chart, seed list, result path and optional trace number");
    let ar=Archive(fs::read(&args[1]).unwrap());
    assert_eq!(ar.0.len()%STRIDE,0);
    let starts=fs::read(&args[2]).unwrap();
    assert_eq!(starts.len()%8,0);
    let selected=args.get(4).map(|s|s.parse::<usize>().unwrap());
    let mut out=BufWriter::new(File::create(&args[3]).unwrap());
    for (i,row) in starts.chunks_exact(8).enumerate() {
        if selected.is_some_and(|k|i!=k){continue;}
        let a=u32::from_le_bytes(row[0..4].try_into().unwrap());
        let slot=u32::from_le_bytes(row[4..8].try_into().unwrap());
        for n in Monitor::new(selected.is_some()).run(&ar,a,slot as usize) {out.write_all(&n.to_le_bytes()).unwrap();}
    }
    out.flush().unwrap();
}
