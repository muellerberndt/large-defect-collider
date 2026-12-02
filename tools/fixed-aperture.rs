// Compare fixed, preselected gateway perimeters and complete shell reporter
// journals in an original versus one booked held-write preparation.
#[allow(dead_code)]
#[path = "enclosing-currents.rs"]
mod enclosure;
use enclosure::history::{Archive,Change,Trial,MISSING,STRIDE};
use enclosure::Rim;
use std::collections::{HashMap,HashSet};
use std::env;
use std::fs::{self,File};
use std::io::{BufWriter,Write};

const FIELDS:usize=18;
struct Aperture {
    geometry:Rim,
    shell:HashSet<u32>,
    changed_reporters:HashSet<u32>,
    stats:[i32;FIELDS],
}
impl Aperture {
    fn new(ar:&Archive,center:u32,r:usize,inside:&[u32])->Self {
        let geometry=Rim::measure_geometry(ar,center,r);
        let shell:HashSet<u32>=geometry.region.iter().copied().filter(|p|!inside.contains(p)).collect();
        let mut stats=[0;FIELDS];
        stats[0]=i32::from(geometry.complete);
        stats[1]=geometry.edges.len() as i32;
        stats[2]=geometry.edges.iter().filter(|(a,s,_,_)|ar.receipt(*a,*s)!=255 && ar.rank(*a,*s)>0 && ar.rank(*a,*s)<255).count() as i32;
        stats[10]=stats[0];
        stats[11]=shell.len() as i32;
        for &a in &shell {for s in 0..3 {
            let b=ar.peer(a,s);
            if b==MISSING {stats[10]=0;continue;}
            let back=ar.reverse(a,b);
            if ar.flags(a)&(1<<s)!=0 && ar.flags(b)&(1<<back)!=0 &&
               (ar.rank(a,s)==0 || ar.rank(a,s)==255 || ar.receipt(a,s)==255 || ar.receipt(b,back)==255) {stats[10]=0;}
            if ar.receipt(a,s)!=255 && ar.rank(a,s)>0 && ar.rank(a,s)<255 {stats[12]+=1;}
        }}
        Self{geometry,shell,changed_reporters:HashSet::new(),stats}
    }
    fn appointment(&mut self,e:&Change) {
        let a=self.geometry.region.contains(&e.a);
        let b=self.geometry.region.contains(&e.b);
        if a!=b {
            self.stats[3]+=1;
            if e.baseline_strict!=e.control_strict {self.stats[4]+=1;}
            else if !e.baseline_strict&&!e.control_strict {self.stats[5]+=1;}
        }
        for p in [e.a,e.b] {if self.shell.contains(&p){self.changed_reporters.insert(p);self.stats[13]+=1;}}
    }
    fn cut(&mut self,after:&HashMap<u32,i32>,previous:Option<[u32;2]>) {
        let present=self.geometry.region.iter().filter_map(|p|after.get(p)).sum::<i32>();
        if present!=0 {self.stats[9]+=1;}
        if after.is_empty(){return;}
        let mut ends=[0;2];for (&p,&q) in after{ends[usize::from(q<0)]=p;}
        if let Some(old)=previous {for i in 0..2 {
            if old[i]==ends[i]{continue;}
            let from=self.geometry.region.contains(&old[i]);
            let to=self.geometry.region.contains(&ends[i]);
            self.stats[if from!=to{7}else if from{6}else{8}]+=1;
        }}
    }
    fn finish(&mut self,homes:&HashMap<u32,i32>) {
        self.stats[14]=self.changed_reporters.len() as i32;
        self.stats[15]=self.geometry.region.iter().filter(|p|homes.contains_key(p)).count() as i32;
        self.stats[16]=self.shell.iter().filter(|p|homes.contains_key(p)).count() as i32;
        self.stats[17]=self.geometry.region.iter().filter_map(|p|homes.get(p)).sum::<i32>();
        assert!(self.stats[16]<=self.stats[14]);
        if self.stats[3]==0 {assert_eq!(self.stats[17],0);}
        if self.stats[4]==0 {assert_eq!(self.stats[9],0);}
    }
}

fn run(ar:&Archive,source:u32,slot:usize)->Vec<i32> {
    let mut changes=vec![];
    let summary=Trial::default().run_with(ar,source,slot,|e|changes.push(e));
    let mut cells=vec![source];let mut scopes=vec![];
    for radius in 1..=3 {
        let scope=Aperture::new(ar,source,radius,&cells);
        cells=scope.geometry.region.clone();scopes.push(scope);
    }
    let mut homes=HashMap::new();let mut previous=None;
    for group in changes.chunk_by(|a,b|a.rank==b.rank) {
        let changed=group.iter().any(|e|e.baseline_strict!=e.control_strict);
        for e in group {
            for scope in &mut scopes {scope.appointment(e);}
            for (i,p) in [e.a,e.b].into_iter().enumerate() {
                let delta=i32::from(e.control_out[i])-i32::from(e.baseline_out[i]);
                if delta==0{homes.remove(&p);}else{homes.insert(p,delta);}
            }
        }
        if changed {
            for scope in &mut scopes{scope.cut(&homes,previous);}
            if homes.is_empty(){previous=None;}else{
                let mut ends=[0;2];for(&p,&q) in &homes{ends[usize::from(q<0)]=p;}previous=Some(ends);
            }
        }
    }
    let mut result=vec![summary[9],summary[10],summary[2]-summary[1],summary[8]];
    for scope in &mut scopes{scope.finish(&homes);result.extend(scope.stats);}
    result
}
fn main(){
    let args:Vec<String>=env::args().collect();
    assert_eq!(args.len(),4,"Use native chart, preparations and result path");
    let ar=Archive(fs::read(&args[1]).unwrap());assert_eq!(ar.0.len()%STRIDE,0);
    let seeds=fs::read(&args[2]).unwrap();assert_eq!(seeds.len()%8,0);
    let mut out=BufWriter::new(File::create(&args[3]).unwrap());
    for seed in seeds.chunks_exact(8){
        let a=u32::from_le_bytes(seed[0..4].try_into().unwrap());let s=u32::from_le_bytes(seed[4..8].try_into().unwrap());
        for n in run(&ar,a,s as usize){out.write_all(&n.to_le_bytes()).unwrap();}
    }
    out.flush().unwrap();
}
