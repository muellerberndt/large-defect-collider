//! Ideal binary pointers for the controlled spherical-aperture experiment.
//! A threshold on a reproducible 53-bit draw supplies one occupied/empty read.
//! Seeds, stream identifiers and exposure ordinals are journaled independently.

fn draw(seed: u32, stream: u32, ordinal: u32) -> u64 {
    let key = (u64::from(seed) << 32) | (u64::from(stream) << 16) | u64::from(ordinal);
    let mut x = key.wrapping_add(0x9e3779b97f4a7c15);
    x = (x ^ (x >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
    x = (x ^ (x >> 27)).wrapping_mul(0x94d049bb133111eb);
    (x ^ (x >> 31)) >> 11
}

fn threshold(probability: f64) -> Option<u64> {
    if !(0.0..=1.0).contains(&probability) {
        return None;
    }
    Some((probability * (1u64 << 53) as f64).round() as u64)
}

#[no_mangle]
pub extern "C" fn volume_pointer_bit(seed: u32, stream: u32, ordinal: u32, probability: f64) -> i32 {
    if stream > 65535 || ordinal > 65535 {
        return -1;
    }
    threshold(probability).map_or(-1, |stop| i32::from(draw(seed, stream, ordinal) < stop))
}

#[no_mangle]
pub extern "C" fn volume_pointer_count(seed: u32, stream: u32, shots: u32, probability: f64) -> i32 {
    if stream > 65535 || shots == 0 || shots > 65536 {
        return -1;
    }
    let Some(stop) = threshold(probability) else { return -1; };
    (0..shots).filter(|&ordinal| draw(seed, stream, ordinal) < stop).count() as i32
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn count_equals_the_observers_individual_bits() {
        for probability in [0.0, 0.03125, 0.5, 0.8, 1.0] {
            let observed: i32 = (0..131).map(|j| volume_pointer_bit(786, 31, j, probability)).sum();
            assert_eq!(observed, volume_pointer_count(786, 31, 131, probability));
        }
        assert_eq!(volume_pointer_count(17, 3, 65536, 1.0), 65536);
        assert_eq!(volume_pointer_count(17, 3, 65536, 0.0), 0);
        assert_eq!(volume_pointer_count(17, 3, 65537, 0.3), -1);
        assert_eq!(volume_pointer_count(17, 3, 4, f64::NAN), -1);
    }
}
