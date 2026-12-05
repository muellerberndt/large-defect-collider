//! New finite two-station preparation and ideal pointer, on the selected native seam.
//! The occupied central mode controls a fresh one-bit memory. The pointer's idle
//! and click effects on the path register are I−|C><C| and |C><C|. An optional
//! Hadamard recombination precedes this coupling on separately prepared copies.

/// The path density has trace one; (z, x) are its two real Bloch components.
/// H exchanges these components, so the central click probability is (1+s)/2.
pub fn probability_halves(preparation: i32, reader: i32, open: i32) -> Option<u32> {
    let (z, x) = match preparation {
        0 => (1, 0),  // central station
        1 => (-1, 0), // peer station
        2 => (0, 1),  // coherent equal paths, phase zero
        3 => (0, -1), // coherent equal paths, phase pi
        4 => (0, 0),  // equal incoherent mixture
        _ => return None,
    };
    let response = match reader {
        0 => z,
        1 => x,
        _ => return None,
    };
    match open {
        0 => Some(0),
        1 => Some((1 + response) as u32),
        _ => None,
    }
}

/// One pseudorandom instrument outcome on a fresh copy. This hashes the
/// recorded seed/trial pair, leaving measurement order and UI playback irrelevant.
pub fn acquire(prep: i32, reader: i32, open: i32, seed: u32, trial: u32) -> Option<u32> {
    let half_units = probability_halves(prep, reader, open)?;
    let mut x = ((u64::from(seed) << 32) | u64::from(trial)).wrapping_add(0x9e3779b97f4a7c15);
    x = (x ^ (x >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94d049bb133111eb);
    let bit = ((x ^ (x >> 31)) >> 63) as u32;
    Some(u32::from(bit < half_units))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A reading with click probability one half draws afresh on every trial and for every seed. The counts
    /// of seed 19 are pinned, so a change of the draw shows.
    #[test]
    fn an_even_reading_draws_from_seed_and_trial() {
        let clicks = |seed: u32| -> Vec<u32> { (0..4096).map(|trial| acquire(2, 0, 1, seed, trial).unwrap()).collect() };
        let first = clicks(19);
        let total: u32 = first.iter().sum();
        assert!((1900..2200).contains(&total), "{total} clicks in 4096 trials");
        assert_eq!(first[..16], [0, 0, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1]);
        assert_eq!(total, 1977);
        assert_ne!(first, clicks(20));
        // Two settings with one click probability return the same record under one seed.
        assert_eq!(first, (0..4096).map(|trial| acquire(4, 1, 1, 19, trial).unwrap()).collect::<Vec<_>>());
        assert_eq!(acquire(5, 0, 1, 19, 0), None);
        assert_eq!(acquire(0, 2, 1, 19, 0), None);
        assert_eq!(acquire(0, 0, 2, 19, 0), None);
    }

    #[test]
    fn local_click_and_recombination_have_different_information() {
        for (prep, direct, recombined) in [(0, 2, 1), (1, 0, 1), (2, 1, 2), (3, 1, 0), (4, 1, 1)] {
            assert_eq!(probability_halves(prep, 0, 1), Some(direct));
            assert_eq!(probability_halves(prep, 1, 1), Some(recombined));
            for trial in 0..64 {
                assert_eq!(acquire(prep, 0, 0, 19, trial), Some(0));
                if recombined != 1 {
                    assert_eq!(acquire(prep, 1, 1, 19, trial), Some(recombined / 2));
                }
            }
        }
    }
}
