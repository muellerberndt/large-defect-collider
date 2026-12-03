//! Completed sharp-material operations at the Reciprocal Seam electric pin.
//! One charge unit here is e/3. Amplitudes are signed numerators over two.
pub const PIN: &str = "161baf823dbdb809627b254cf5c2020964460dc2";
pub const CHARGE_THIRDS: [i32; 7] = [0, 1, 1, 1, 0, -3, -3];

#[derive(Clone, Copy, Debug)]
pub enum Operation {
    Repair,
    Exchange,
    Withhold,
}

#[derive(Debug, Eq, PartialEq)]
pub struct Term {
    pub left: usize,
    pub right: usize,
    pub amplitude_halves: i32,
    pub coin: Option<usize>,
    pub collar: Option<i32>,
    pub outward_change: i32,
}

pub fn term_count(operation: Operation, left: usize, right: usize) -> Option<usize> {
    if left >= CHARGE_THIRDS.len() || right >= CHARGE_THIRDS.len() {
        return None;
    }
    let strict = matches!(operation, Operation::Repair) && matches!((left, right), (6, 0) | (0, 6));
    Some(if strict { 4 } else { 1 })
}

pub fn term(operation: Operation, left: usize, right: usize, branch: usize) -> Option<Term> {
    let count = term_count(operation, left, right)?;
    if branch >= count {
        return None;
    }
    let (next_left, next_right, amplitude, coin, collar) = if count == 4 {
        let (a, b, amplitude) = if branch % 2 == 0 {
            (4, 5, 1)
        } else {
            (5, 4, -1)
        };
        (
            a,
            b,
            amplitude,
            Some(branch / 2),
            Some(if left == 6 { 2 } else { -2 }),
        )
    } else if matches!(operation, Operation::Exchange) {
        (right, left, 2, None, None)
    } else {
        (left, right, 2, None, None)
    };
    let outward_change = CHARGE_THIRDS[next_left] - CHARGE_THIRDS[left];
    debug_assert_eq!(
        outward_change,
        CHARGE_THIRDS[right] - CHARGE_THIRDS[next_right]
    );
    Some(Term {
        left: next_left,
        right: next_right,
        amplitude_halves: amplitude,
        coin,
        collar,
        outward_change,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn all_transitions_preserve_joint_charge_and_probability() {
        for op in [Operation::Repair, Operation::Exchange, Operation::Withhold] {
            for a in 0..7 {
                for b in 0..7 {
                    let count = term_count(op, a, b).unwrap();
                    let mut weight = 0;
                    for n in 0..count {
                        let t = term(op, a, b, n).unwrap();
                        weight += t.amplitude_halves.pow(2);
                        assert_eq!(t.outward_change, CHARGE_THIRDS[t.left] - CHARGE_THIRDS[a]);
                        assert_eq!(-t.outward_change, CHARGE_THIRDS[t.right] - CHARGE_THIRDS[b]);
                        if matches!(op, Operation::Exchange) {
                            let back = term(op, t.left, t.right, 0).unwrap();
                            assert_eq!(back.outward_change, -t.outward_change);
                        }
                    }
                    assert_eq!(weight, 4);
                    assert_eq!(term(op, a, b, count), None);
                }
            }
        }
        assert!(term_count(Operation::Repair, 7, 0).is_none());
    }
    #[test]
    fn strict_read_preserves_weak_sign_and_collar_coin() {
        let terms: Vec<_> = (0..4)
            .map(|i| term(Operation::Repair, 6, 0, i).unwrap())
            .collect();
        assert_eq!(
            terms
                .iter()
                .map(|t| (t.coin, t.collar, t.amplitude_halves, t.outward_change))
                .collect::<Vec<_>>(),
            vec![
                (Some(0), Some(2), 1, 3),
                (Some(0), Some(2), -1, 0),
                (Some(1), Some(2), 1, 3),
                (Some(1), Some(2), -1, 0)
            ]
        );
    }
}
