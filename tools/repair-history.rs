// Sparse, individual withheld-write comparisons on an authenticated native primary schedule.
// The Python release reader owns the packed input dictionary and independent full replay.
#[allow(dead_code)]
#[path = "../src/engine.rs"]
mod engine;

use std::cmp::Reverse;
use std::collections::{BinaryHeap, HashMap, HashSet};
use std::env;
use std::fs::{self, File};
use std::io::{BufWriter, Write};

pub(crate) const STRIDE: usize = 20;
pub(crate) const MISSING: u32 = u32::MAX;
const SUMMARY: usize = 12;

pub(crate) struct Archive(pub(crate) Vec<u8>);

impl Archive {
    fn data(&self, station: u32) -> &[u8] {
        let start = station as usize * STRIDE;
        &self.0[start..start + STRIDE]
    }
    pub(crate) fn peer(&self, station: u32, slot: usize) -> u32 {
        let r = self.data(station);
        u32::from_le_bytes(r[slot*4..slot*4+4].try_into().unwrap())
    }
    pub(crate) fn reverse(&self, a: u32, b: u32) -> usize {
        (0..3).find(|&s| self.peer(b,s)==a).expect("A declared native gateway lost its reciprocal side")
    }
    pub(crate) fn rank(&self, station: u32, slot: usize) -> u8 { self.data(station)[12+slot] }
    pub(crate) fn receipt(&self, station: u32, slot: usize) -> u8 { self.data(station)[15+slot] }
    pub(crate) fn flags(&self, station: u32) -> u8 { self.data(station)[18] }
    fn settled(&self, station: u32) -> u8 { self.data(station)[19]>>2 }
}

#[derive(Default)]
pub(crate) struct Trial {
    changed: HashMap<u32,u8>,
    pending: BinaryHeap<Reverse<(u8,u32,usize)>>,
    scheduled: HashSet<(u32,u32)>,
    counts: [i32; SUMMARY],
    trace: bool,
    matching_changes: Vec<(u32,u32,u8)>,
    watched_contact: Option<(u32,u32)>,
    contact_reading: Option<[i32;3]>,
}

#[allow(dead_code)] // Read by the enclosing-current instrument compiled against this producer.
pub(crate) struct Change {
    pub(crate) rank:u8,
    pub(crate) a:u32,
    pub(crate) b:u32,
    pub(crate) baseline_in:[u8;2],
    pub(crate) control_in:[u8;2],
    pub(crate) baseline_out:[u8;2],
    pub(crate) control_out:[u8;2],
    pub(crate) baseline_strict:bool,
    pub(crate) control_strict:bool,
}

impl Trial {
    fn schedule(&mut self, ar: &Archive, owner: u32, after: u8) {
        self.counts[10] |= i32::from(ar.flags(owner) & 64 == 0); // known halo participant
        for slot in 0..3 {
            let rank=ar.rank(owner,slot);
            let peer=ar.peer(owner,slot);
            if peer == MISSING {
                // A singly reported enrolled exterior slot cannot certify a future response.
                if ar.flags(owner) & (1<<slot) != 0 && (rank==255 || rank==0 || rank>after) {
                    self.counts[9]=1;
                }
                continue;
            }
            if (rank==255 || ar.receipt(owner,slot)==255) && ar.flags(owner)&(1<<slot)!=0 {
                let back=ar.reverse(owner,peer);
                if ar.flags(peer)&(1<<back)!=0 {self.counts[9]=1;}
            }
            if rank<=after || rank==255 || ar.receipt(owner,slot)==255 {continue;}
            let pair=(owner.min(peer),owner.max(peer));
            if self.scheduled.insert(pair) {
                let base_slot=if pair.0==owner {slot} else {ar.reverse(owner,peer)};
                self.pending.push(Reverse((rank,pair.0,base_slot)));
            }
        }
    }

    fn update(&mut self, ar: &Archive, owner: u32, control: u8, baseline: u8, rank:u8) {
        if control==baseline {
            self.changed.remove(&owner);
        } else if self.changed.insert(owner,control).is_none() {
            self.schedule(ar,owner,rank);
        }
    }

    fn event(&mut self, ar: &Archive, a:u32, slot:usize, withhold:bool) -> Option<Change> {
        let b=ar.peer(a,slot);
        assert_ne!(b,MISSING);
        let back=ar.reverse(a,b);
        let rank=ar.rank(a,slot);
        let w=ar.receipt(a,slot);
        let r=ar.receipt(b,back);
        assert_eq!(rank,ar.rank(b,back));
        let (x,y)=(w&3,(w>>2)&3);
        assert_eq!(r,(w&0xf0)|(x<<2)|y);
        let (base_kind,left,right)=engine::native_service(x as i32,y as i32,1).unwrap();
        assert_eq!(base_kind-1,(w>>4) as i32);
        let cx=self.changed.get(&a).copied().unwrap_or(x);
        let cy=self.changed.get(&b).copied().unwrap_or(y);
        if !withhold && x==cx && y==cy {return None;}
        let (kind,after_left,after_right) = if withhold {assert_eq!(base_kind,2); (0,cx as i32,cy as i32)}
            else {engine::native_service(cx as i32,cy as i32,1).unwrap()};
        self.counts[0]+=1; // distinct changed appointment readouts
        self.counts[1]+=i32::from(base_kind==2 && kind!=2); // suppressed strict, including forced seed
        self.counts[2]+=i32::from(base_kind!=2 && kind==2);
        self.counts[3]=self.counts[3].max(rank as i32);
        if (base_kind==2)!=(kind==2) {self.matching_changes.push((a,b,if kind==2 {2} else {1}));}
        if let Some((u,v))=self.watched_contact {
            if (u,v)==(a,b) {self.contact_reading=Some([kind,cx as i32,cy as i32]);}
            if (u,v)==(b,a) {self.contact_reading=Some([kind,cy as i32,cx as i32]);}
        }
        if self.trace {println!("E {rank} {a} {slot} {b} {back} {w} {r} {cx} {cy} {kind} {after_left} {after_right}");}
        self.update(ar,a,after_left as u8,left as u8,rank);
        self.update(ar,b,after_right as u8,right as u8,rank);
        Some(Change{rank,a,b,baseline_in:[x,y],control_in:[cx,cy],baseline_out:[left as u8,right as u8],
                    control_out:[after_left as u8,after_right as u8],baseline_strict:base_kind==2,control_strict:kind==2})
    }

    fn finish(&mut self, ar:&Archive, seeds:&[(u32,usize)]) {
        self.counts[4]=self.changed.len() as i32;
        let mut examined=HashSet::new();
        for (&owner,&new) in &self.changed {
            let old=ar.settled(owner);
            assert_ne!(old,new);
            self.counts[5]+=i32::from(new==0)-i32::from(old==0);
            self.counts[6]+=i32::from(new==1)-i32::from(old==1);
            self.counts[7]+=i32::from(new==2)-i32::from(old==2);
            if self.trace {println!("F {owner} {old} {new}");}
            for s in 0..3 {
                if ar.flags(owner)&(1<<s)==0 {continue}
                let peer=ar.peer(owner,s);
                if peer==MISSING {self.counts[9]=1;continue;}
                let back=ar.reverse(owner,peer);
                if ar.flags(peer)&(1<<back)==0 {continue;}
                if !examined.insert((owner.min(peer),owner.max(peer))) {continue;}
                let p=ar.settled(peer);
                let q=self.changed.get(&peer).copied().unwrap_or(p);
                // W_control − W_baseline = H_baseline(final) − H_control(final).
                self.counts[8]+=i32::from(old.abs_diff(p)==2)-i32::from(new.abs_diff(q)==2);
            }
        }
        self.counts[11]=self.scheduled.len() as i32;
        if self.counts[9]==0 {
            assert_eq!(self.counts[5]+self.counts[6]+self.counts[7],0);
            assert_eq!(self.counts[6]+2*self.counts[7],0);
            assert_eq!(self.counts[2]-self.counts[1],-self.counts[7]);
            // Each arm's strict writes form a matching on the fixed primary schedule.
            // Check the entire alternating symmetric difference against the final home readings.
            let mut sides:HashMap<u32,u8>=HashMap::new();
            let mut adjacent:HashMap<u32,Vec<u32>>=HashMap::new();
            for &(a,b,arm) in &self.matching_changes {
                for (p,q) in [(a,b),(b,a)] {
                    let flags=sides.entry(p).or_default();
                    assert_eq!(*flags&arm,0,"A site had two strict writes in one arm");
                    *flags|=arm;
                    adjacent.entry(p).or_default().push(q);
                }
            }
            let ends:HashSet<u32>=sides.iter().filter_map(|(&k,&v)|(v!=3).then_some(k)).collect();
            assert!(ends.len()==self.changed.len() && ends.iter().all(|k|self.changed.contains_key(k)),
                    "Changed settled seal does not coincide with the matching endpoint");
            let mut visited=HashSet::new();
            let mut walk:Vec<u32>=seeds.iter().map(|p|p.0).collect();
            while let Some(p)=walk.pop() {
                if visited.insert(p) {walk.extend(adjacent.get(&p).into_iter().flatten());}
            }
            assert_eq!(visited.len(),sides.len(),"An altered pairing has no initiating withheld write");
        }
    }

    pub(crate) fn run_with(mut self, ar:&Archive,a:u32,slot:usize, mut observe:impl FnMut(Change))->[i32; SUMMARY] {
        observe(self.event(ar,a,slot,true).expect("Suppressed initiating repair"));
        while let Some(Reverse((_,owner,s)))=self.pending.pop() {
            if let Some(e)=self.event(ar,owner,s,false){observe(e);}
        }
        self.finish(ar,&[(a,slot)]);
        self.counts
    }
    fn run(self,ar:&Archive,a:u32,slot:usize)->[i32; SUMMARY] {self.run_with(ar,a,slot,|_|{} )}

    fn booked(mut self, ar:&Archive, seeds:&[(u32,usize)], contact:(u32,u32))->Vec<i32> {
        let (u,v)=contact;
        let watched_slot=ar.reverse(v,u);
        assert_eq!(ar.receipt(u,watched_slot),5,"Baseline encounter does not compare two singles quietly");
        self.watched_contact=Some(contact);
        let mut held=HashSet::new();
        for &(a,slot) in seeds {
            let b=ar.peer(a,slot);
            let pair=(a.min(b),a.max(b));
            assert!(held.insert(pair) && self.scheduled.insert(pair));
            let canonical=if pair.0==a {slot} else {ar.reverse(a,b)};
            self.pending.push(Reverse((ar.rank(a,slot),pair.0,canonical)));
        }
        while let Some(Reverse((_,owner,slot)))=self.pending.pop() {
            let peer=ar.peer(owner,slot);
            self.event(ar,owner,slot,held.contains(&(owner.min(peer),owner.max(peer))));
        }
        self.finish(ar,seeds);
        let mut result=self.counts.to_vec();
        result.extend(self.contact_reading.unwrap_or([1,1,1]));
        result
    }
}

fn main() {
    let args:Vec<String>=env::args().collect();
    assert!(args.len()>=4 && args.len()<=7, "Expected station file, preparations, result file, optional --pairs and trace selector");
    let ar=Archive(fs::read(&args[1]).expect("missing packed archive"));
    assert_eq!(ar.0.len()%STRIDE,0);
    let seeds=fs::read(&args[2]).expect("missing seed list");
    let mut output=BufWriter::new(File::create(&args[3]).expect("cannot create experiment output"));
    if args.get(4).is_some_and(|s|s=="--pairs") {
        assert_eq!(seeds.len()%24,0);
        let pick=args.get(5).map(|s|s.parse::<usize>().expect("invalid encounter index"));
        let arm=args.get(6).map(|s|s.parse::<usize>().expect("invalid comparator arm"));
        for (i,row) in seeds.chunks_exact(24).enumerate() {
            if pick.is_some_and(|p|i!=p) {continue;}
            let values:Vec<u32>=row.chunks_exact(4).map(|v|u32::from_le_bytes(v.try_into().unwrap())).collect();
            let bookings=[(values[0],values[1] as usize),(values[2],values[3] as usize)];
            for (j,appointments) in [&bookings[0..1],&bookings[1..2],&bookings[..]].iter().enumerate() {
                if arm.is_some_and(|k|j!=k) {continue;}
                let result=Trial{trace:pick.is_some(),..Default::default()}.booked(&ar,appointments,(values[4],values[5]));
                for value in result {output.write_all(&value.to_le_bytes()).unwrap();}
            }
        }
        output.flush().unwrap();
        return;
    }
    assert_eq!(seeds.len()%8,0);
    let pick=args.get(4).map(|s|s.parse::<usize>().expect("invalid trace index"));
    for (i,seed) in seeds.chunks_exact(8).enumerate() {
        if pick.is_some_and(|p|i!=p) {continue;}
        let station=u32::from_le_bytes(seed[0..4].try_into().unwrap());
        let slot=u32::from_le_bytes(seed[4..8].try_into().unwrap()) as usize;
        let result=Trial{trace:pick.is_some(),..Default::default()}.run(&ar,station,slot);
        for value in result {output.write_all(&value.to_le_bytes()).unwrap();}
    }
    output.flush().unwrap();
}
