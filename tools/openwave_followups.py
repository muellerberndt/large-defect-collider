"""Export the candidate's verified observer cuts to the public Collider."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parents[1]
REVISION = "aea7d139b4c99f37c99ae5ce315e8b297fc80f19"
REPLAY_REVISIONS = {
    "particle_identification/photon/static_response/six_ranges/echo_calibration/replay.json": "f26d64e3079b0355729303a4ccc8305f017ff3ac",
    "spectrometer/symmetry/late/direct/replay.json": "9ac435b296ac03314c3063351990ca7bba77bac9",
    "particle_identification/energy/rest_pair/optical_x/neutral_catch/replay.json": "ca5ace46e80960f84ed6e29e119b7c9111d75fc6",
    "particle_identification/energy/recoil/shared_motion_reading/replay.json": "3dba4f1aeed60a48caaa628788a0f623ab6ac7de",
    "particle_identification/photon/static_response/six_ranges/work_ruler/replay.json": "3dba4f1aeed60a48caaa628788a0f623ab6ac7de",
    "particle_identification/photon/static_response/six_ranges/replay.json": "cd6157c404e228759b284097cf749f0b6d0c3edb",
    "openwave/spin_order/charge_turns/ordered_guides/replay.json": "dfb339add9d4f2841608867bad8291d7154671c4",
    "particle_identification/photon/static_response/mass_support/charged_probe/packet/portable_reading/probe/replay.json": "f1bd5a3280fa6c25212ff11e2e5213f1bb9c1654",
    "particle_identification/photon/static_response/mass_support/charged_probe/packet/portable_reading/bank_test/replay.json": "f1bd5a3280fa6c25212ff11e2e5213f1bb9c1654",
    "outer_binding/local_work/remote_counts/replay.json": "0e1a6d154d8027a7ae41c3a695b49b8acd5d5547",
    "particle_identification/photon/static_response/mass_support/charged_probe/packet/portable_reading/replay.json": "061a8487a7e39643f42b1ad05fce420c8e7107d6",
    "openwave/charge/determinant_sweep/screen_survey/pair_counter/replay.json": "9d2b17962c84958eec9953543cff7c3ece10abc1",
    "openwave/charge/determinant_sweep/screen_survey/determinant/which_path/replay.json": "9d2b17962c84958eec9953543cff7c3ece10abc1",
    "openwave/charge/returned_commands/interference/two_copies/replay.json": "9d2b17962c84958eec9953543cff7c3ece10abc1",
    "outer_binding/local_work/replay.json": "3e80782e28893eea21f562646a1c073dbf38f897",
    "openwave/charge/determinant_sweep/screen_survey/determinant/replay.json": "7f91ca85b15b935e5260edf012d6e204bdcfc13e",
    "openwave/charge/determinant_sweep/screen_survey/double_pass/replay.json": "fdd05330b15e1a9acc72e4c3ac6a5c96acc23853",
    "openwave/charge/determinant_sweep/screen_survey/reporter/replay.json": "fdd05330b15e1a9acc72e4c3ac6a5c96acc23853",
    "openwave/charge/determinant_sweep/screen_survey/replay.json": "9814edc0e63a53a91dc786bd0490f9d49a21866a",
    "openwave/charge/determinant_sweep/screen_survey/return_meter/replay.json": "9814edc0e63a53a91dc786bd0490f9d49a21866a",
    "energy_closure/source_ratio/replay.json": "45f081773995596ab9f1f90b0da4a5b6b37752eb",
    "openwave/charge/returned_commands/interference/replay.json": "45f081773995596ab9f1f90b0da4a5b6b37752eb",
    "openwave/charge/determinant_sweep/adjoint/replay.json": "2cc7d477aa4f4c2b5c35cb81dd5000ed5b680dc0",
    "outer_binding/guide_modes/timed/replay.json": "18519f7dfde1f76f043129546ccf3b15f7915775",
    "outer_binding/guide_modes/replay.json": "97735f3eb8803c7faada446abb183d1a1856d0c5",
    "openwave/charge/returned_commands/replay.json": "97735f3eb8803c7faada446abb183d1a1856d0c5",
    "openwave/pair_release/transient_work/replay.json": "ca4e6619e8185e2e41b9672092ea45fc405ffe43",
    "particle_identification/photon/static_response/mass_support/one_grant/second_release/replay.json": "ca4e6619e8185e2e41b9672092ea45fc405ffe43",
    "particle_identification/photon/static_response/mass_support/one_grant/three_clocks/return_query/replay.json": "c7cda29184f511a60a95e448629d89563d1549dd",
    "openwave/charge/single_parent_preparation/replay.json": "c7cda29184f511a60a95e448629d89563d1549dd",
    "openwave/pair_release/replay.json": "aa4450987a3049d51d810e7dcc83589b6eb40d8f",
    "particle_identification/photon/static_response/mass_support/one_grant/three_clocks/replay.json": "3a6d1395b8be88296b86d9fb72f598a4e3c1089f",
    "particle_identification/photon/static_response/mass_support/one_grant/reflection/replay.json": "3a6d1395b8be88296b86d9fb72f598a4e3c1089f",
    "particle_identification/pair_capture_work/central_source/recurring/separation_work/replay.json": "f8f97d0fdce0f9d633f4cfa05a21a4b58ed52533",
    "energy_closure/work_spectrum/separation/replay.json": "f8f97d0fdce0f9d633f4cfa05a21a4b58ed52533",
    "particle_identification/photon/static_response/return_spectrum/independent_clock/spatial_work/replay.json": "f8f97d0fdce0f9d633f4cfa05a21a4b58ed52533",
    "particle_identification/pair_capture_work/central_source/recurring/work_balance/replay.json": "3b13c5698f7bc2e4d6cef91027bc360e8f8913b9",
    "openwave/charge/three_arm/relative_setting/replay.json": "ce8c3927bc2f71b97d1da6c74e2243d768280e03",
    "outer_binding/source_rank/one_turn/replay.json": "ce8c3927bc2f71b97d1da6c74e2243d768280e03",
    "particle_identification/pair_capture_work/central_source/recurring/replay.json": "ce8c3927bc2f71b97d1da6c74e2243d768280e03",
    "particle_identification/photon/recurrence/mutual_dates/replay.json": "ce8c3927bc2f71b97d1da6c74e2243d768280e03",
    "openwave/charge/three_arm/replay.json": "de657a3013682762f8d9a86a97119612f9aa3a2d",
    "outer_binding/source_rank/replay.json": "de657a3013682762f8d9a86a97119612f9aa3a2d",
    "energy_closure/work_spectrum/replay.json": "a6aa92eb1ed626eebdd4a5722cb64a5d25f4b06f",
    "openwave/charge/reversed_work/source_donors/replay.json": "a6aa92eb1ed626eebdd4a5722cb64a5d25f4b06f",
    "energy_closure/free_modes/phase_drift/replay.json": "de657a3013682762f8d9a86a97119612f9aa3a2d",
    "particle_identification/families/face_returns/bounded_charge/unforced/returns/boundary_drive/reciprocal_work/half_unit/boundary_survey/replay.json": "73f3c89087187682f9f7f91aec27e6d238fc9191",
    "particle_identification/families/face_returns/bounded_charge/unforced/returns/boundary_drive/reciprocal_work/half_unit/replay.json": "8116512f79452893c44b9a614940418397a3794b",
    "particle_identification/propagation/ordinary_front/single_issue/unprepared/concurrent_clock/spatial_response/replay.json": "cae4b6574899d29bab6983da67b12e47ed5113ce",
    "particle_identification/pair_capture_work/central_source/replay.json": "cae4b6574899d29bab6983da67b12e47ed5113ce",
    "energy_closure/free_modes/replay.json": "1ecc52321e048981f2b3988268278f3ecc2f3d5c",
    "particle_identification/photon/static_response/target_work/paired_releases/repeated_source/single_shot/restored_work/replay.json": "1bdd97decb222ba24d547422d64e9afbff38c5d9",
    "particle_identification/photon/static_response/target_work/paired_releases/repeated_source/calibration/replay.json": "e34952126ad8b0364e8f8dd3e9508ff13ad2757c",
    "particle_identification/photon/static_response/target_work/paired_releases/two_branches/heralded_work/replay.json": "936147d24d8a1eefc4842901e52430a727ca7315",
    "particle_identification/families/face_returns/bounded_charge/unforced/returns/boundary_drive/reciprocal_work/replay.json": "936147d24d8a1eefc4842901e52430a727ca7315",
    "particle_identification/photon/static_response/target_work/paired_releases/repeated_source/replay.json": "4980b7ee0bd6632ac1263928537bcac622f30345",
    "particle_identification/photon/polarization/herald/replay.json": "4980b7ee0bd6632ac1263928537bcac622f30345",
    "openwave/chamber/line_weights/pulsed/spatial_tag/replay.json": "d9c117eb0b09b8c28f39b95230a58b1cc46d7e0e",
    "particle_identification/propagation/ordinary_front/single_issue/absorbers/recombine/circulation/natural/return_clock/replay.json": "9c0436706e74cf2c78f4826e9df662cc68a0c6b6",
    "particle_identification/photon/recurrence/third_report/replay.json": "9c0436706e74cf2c78f4826e9df662cc68a0c6b6",
    "openwave/chamber/line_weights/pulsed/replay.json": "9c0436706e74cf2c78f4826e9df662cc68a0c6b6",
    "particle_identification/photon/static_response/target_work/paired_releases/replay.json": "adb0666a1d16239e8add9d74f2c197dd5d86162f",
    "particle_identification/pair_capture_work/replay.json": "adb0666a1d16239e8add9d74f2c197dd5d86162f",
    "particle_identification/families/face_returns/bounded_charge/outlet_fraction/two_meters/replay.json": "adb0666a1d16239e8add9d74f2c197dd5d86162f",
    "openwave/chamber/line_weights/replay.json": "f11e5b592ca81e6c185ad659f6f28dadbd0ed373",
    "particle_identification/joint/pair_line/return_scan/speed/radar/replay.json": "f11e5b592ca81e6c185ad659f6f28dadbd0ed373",
    "particle_identification/propagation/ordinary_front/single_issue/absorbers/recombine/circulation/reciprocal_work/replay.json": "f11e5b592ca81e6c185ad659f6f28dadbd0ed373",
    "paired_fronts/single_interval/replay.json": "d55f1199dc9144bafe3cbffa4a4d0cda4f107f2b",
    "particle_identification/joint/pair_line/return_scan/speed/replay.json": "d55f1199dc9144bafe3cbffa4a4d0cda4f107f2b",
    "particle_identification/propagation/ordinary_front/single_issue/absorbers/common_receiver/signed_face/replay.json": "5f86a8c9a812e29acc59882e68b5a58d8a75f42c",
    "paired_fronts/joint_preparation/replay.json": "5f86a8c9a812e29acc59882e68b5a58d8a75f42c",
    "particle_identification/propagation/ordinary_front/single_issue/absorbers/common_receiver/replay.json": "743ea4faf6dc3a31e9654cda51b26001e4f76c35",
    "particle_identification/photon/charged_target/converted_pair/rest_probe/phase_survey/replay.json": "cadbef13de2e962c4cd907c0cc942233c21f7363",
    "particle_identification/joint/pair_line/return_scan/guide_replay.json": "cadbef13de2e962c4cd907c0cc942233c21f7363",
    "openwave/spin_order/charge_turns/two_apertures/orbit/enclosed/replay.json": "cadbef13de2e962c4cd907c0cc942233c21f7363",
    "openwave/charge/reversed_work/replay.json": "cadbef13de2e962c4cd907c0cc942233c21f7363",
    "particle_identification/photon/charged_target/converted_pair/rest_probe/clock_replay.json": "f936b551c00c03fa24b7c0fae8acd6ad00ef33fc",
    "particle_identification/photon/charged_target/converted_pair/rest_probe/replay.json": "267ac2592143ca10d58ec362a51d450a0387ee22",
    "particle_identification/energy/rest_pair/resolution/replay.json": "267ac2592143ca10d58ec362a51d450a0387ee22",
    "particle_identification/energy/rest_pair/replay.json": "25c8b0a12284eb97d1947ad05de978d528d68d22",
    "openwave/charge/coverage/central/optical_product/catch/residue/remote_replay.json": "7379f2c35eb1403469e14a4ece42df0cd49fc837",
    "openwave/charge/coverage/central/optical_product/catch/residue/replay.json": "d6771ed62047bc171768f95b31a03780dd84c01a",
    "openwave/charge/coverage/central/optical_product/catch/replay.json": "8e6cc0c210e49e6d2b96a770b39c61d803b9e6ec",
    "openwave/charge/coverage/central/optical_product/payout_replay.json": "0aea8b358b541747b94a454bac96b4821158e2b4",
    "openwave/charge/coverage/central/optical_product/replay.json": "046e46a288034022365aacd2a86fdc77576e2a41",
    "openwave/charge/coverage/signed_exits/replay.json": "cc02f2110bde02b0b30de155c590f1c288886a97",
    "particle_identification/photon/static_response/target_work/replay.json": "c950a028c540f39541c65200afb317f7feed08ae",
    "particle_identification/joint/exit_charge/return_clock/two_products/triangle/guide_response/replay.json": "1125753076014567db46844605a7507ec404fa04",
    "particle_identification/joint/exit_charge/return_clock/replay/replay.json": "b106bfe35acba5de3959c0139e917508ce95af0f",
    "openwave/charge/coverage/exchanged_sources/replay.json": "e777138b13bce4397f17996f24df44a9c1232f79",
    "openwave/annihilation/radiation_work/late_report/source_work/clock_bridge/peer_period/replay.json": "d1ae70a6db0d8ce12f4adf927a19935984de6c0b",
    "openwave/spin_order/charge_turns/replay.json": "11f11a1d7f86559d0234fb359fd3df44cfe8d304",
    "openwave/annihilation/radiation_work/late_report/source_work/clock_bridge/replay.json": "be46f9d73b0217f6983c2c922dbd7efe888e1369",
    "openwave/annihilation/radiation_work/late_report/replay.json": "ff348c8445c5a24564d27eb12d8dafe237bdfd1b",
    "openwave/annihilation/radiation_work/assignments/replay.json": "ff348c8445c5a24564d27eb12d8dafe237bdfd1b",
    "openwave/annihilation/radiation_work/replay.json": "ff348c8445c5a24564d27eb12d8dafe237bdfd1b",
    "openwave/meson_comparison/replay.json": "79a9f359447b3d3a04cbdc1cf48e9f3876878c81",
    "openwave/charge_profile/terminal_work/replay.json": "79a9f359447b3d3a04cbdc1cf48e9f3876878c81",
    "openwave/annihilation/threshold/replay.json": "e6b0cb0e273a2268b0cd3c759b2865a0dd8149ff",
    "openwave/mario_wave/replay.json": "1549b215c4dd89552856cfcc567a830ba3862ee8",
    "openwave/annihilation/quiet/replay.json": "1549b215c4dd89552856cfcc567a830ba3862ee8",
    "openwave/baryon_binding/flavour_probe/replay.json": "0781bc35a7efa832e47cb5e0731d50a378571c17",
    "openwave/baryon_binding/singlet/successive_axes/replay.json": "0781bc35a7efa832e47cb5e0731d50a378571c17",
    "openwave/baryon_binding/singlet/phase_probe/replay.json": "0781bc35a7efa832e47cb5e0731d50a378571c17",
    "openwave/baryon_binding/constituents/replay.json": "1db8963ac65112953a87f28ac3c21e19e652b206",
    "openwave/baryon_binding/singlet/replay.json": "0781bc35a7efa832e47cb5e0731d50a378571c17",
    "openwave/baryon_binding/release/replay.json": "93940077a3cd688c51ced40b3833df5f9b87ff2e",
    "openwave/confinement/junction/replay.json": "d349cde84680830d71cbdae95a666bdabce7c7dd",
    "openwave/confinement/native/replay.json": "d349cde84680830d71cbdae95a666bdabce7c7dd",
    "openwave/charge_profile/scattering/counterprobe/replay.json": "460fd7ada8a4f5feabea2a5bee7a7c4c5e907403",
    "openwave/charge_profile/shared_reference/replay.json": "460fd7ada8a4f5feabea2a5bee7a7c4c5e907403",
    "openwave/charge/coverage/replay.json": "4aa07bb47611a3fd8b8a993d81e8ba170684424a",
    "openwave/charge_profile/scattering/replay.json": "b1934c8a7f1701809fd40105b35be8bb0e55e7c7",
    "openwave/beta_parity/replay.json": "f0638cb5f80d6bffed662e1e77acd1e20593215b",
    "openwave/neutral_ejecta/native/replay.json": "e545b554715270ef86368e64d6ed0216aaf25055",
    "openwave/charge_profile/nested/replay.json": "0b3c92e117081a132379f787395f2509ff5db431",
    "openwave/charge_profile/sign/replay.json": "c2a3dafe302a91a6066d223f8196a57bd7f80bf5",
    "moving_response/replay.json": "b9ccaaa457950d3b3706ae619f44976c3d912c5a",
    "radial_origin/replay.json": "05d92ee8b5259689ad70437f2c4ead8c5f8fe49b",
    "collective_current/flight_clocks/replay.json": "f71865347201898e2a06ba42fa9b289c4c092056",
    "three_source/replay.json": "46a1eb704d6dd70dda7b78207a0e25ace712217f",
    "local_service/screening/neutral_field/spatial_response/replay.json": "99ba0df35ec1aa29723d17e94e07cb7f2dc40876",
    "outlet_bounds/replay.json": "5f49bb4e3e17e1ec4c17dc02f21335f53f7c1392",
    "path_witness/replay.json": "7727d0f3edcc82e95428e54ca3fba162eed265e1",
    "energy_closure/replay.json": "f3b145372ffa4be439a4a7f308045df24c3c320b",
    "collective_current/signed_source/replay.json": "4ad3c140c8878ea65edfda35ffec2274f83f0eac",
    "particle_identification/joint/rest_transfer/probe/replay.json": "195a21e5350ce1e979be1e63699c9bbdb6cac512",
    "local_service/screening/neutral_field/probe/fixed_sites/replay.json": "8a665239dabf2d4f2b4f043ddef90569ad8c236f",
}
REPOSITORY = "https://github.com/FloatingPragma/observer-patch-holography"
REPLAY_DOCUMENTS = {
    "replay.json": "README.md",
    "turn-replay.json": "TURN.md",
    "payout_replay.json": "PAYOUT.md",
    "remote_replay.json": "REMOTE.md",
    "clock_replay.json": "CLOCK.md",
    "guide_replay.json": "GUIDE.md",
}
# Preserve the published evidence links when a later experiment extends a deck.
ROWS_SINCE_FRAME = {
    "openwave/charge/coverage/replay.json": {"OW-12": 17},
    "particle_identification/joint/exit_charge/return_clock/replay/replay.json": {"OW-03": 8},
}
ORIGINAL_FRAMES = {
    "particle_identification/families/face_returns/bounded_charge/unforced/returns/boundary_drive/reciprocal_work/half_unit/replay.json": (
        (3, "3f8e81e15d25a1e9b75000f9d7e2ee535d69be3f",
         "c3c288e3423ba6f16033df9a678d695b7f3ab2783c8c3283600115054d6aaa2c"),
    ),
    "openwave/charge/coverage/central/optical_product/catch/replay.json": (
        (5, "729a491f0dbf85ab6dbd28e9b0be0cb7b2112694",
         "67184c51fed3efda59c3cc6cbdc74cd4a4fc8dd1b17d16d2d459017e38bcec3c"),
    ),
    "openwave/charge/coverage/replay.json": (
        (7, "1549b215c4dd89552856cfcc567a830ba3862ee8",
         "24b9cb0105cd80331284c5bd4553a5e942458bc7e4c0fa8a44b02c225970c28e"),
        (8, "75b8240bf0e2902e36360e3b469658007a027395",
         "2bbf8d8e0e6e4f1819da67e4a1cd49797d2fa29bda5533561e71279aa6f13b9f"),
        (10, "e777138b13bce4397f17996f24df44a9c1232f79",
         "69d98e4c22803425abd20a1401fff38bc50dcbed6577fa833737884e771dabf7"),
        (13, "1f20b6e07df770dc0683d1eebdff5b35e6b00fd0",
         "bf03ad8bdc573f94ec4e8a90f3b7cec856e07af5b316395249508737589a73aa"),
        (15, "dded16a70f9026d74e5093f8a15d49d18d9bd1a2",
         "4949af6e46fc36727074f8b1cb72b17febeb45cd8a74f71445f5cdf85d719e68"),
        (16, "1125753076014567db46844605a7507ec404fa04",
         "25285556b1610d5712013b48152c6b0db8f25edf1b6bf0b77481fc3c9ca89575"),
        (17, "53915c95d52557c0a95bce71791ed5c805fb44d0",
         "45ff83a2b36987d19b7f2b2862d8663e836b8100432e0b6515cfa3baeedffeeb"),
        (19, "37342132372aee1294430dc8ff4b96d4de985599",
         "b9ad2a8e7e44a08d27163dae5a5b66d77f9097e492a371b77dbd1df18003124a"),
    ),
    "particle_identification/joint/exit_charge/return_clock/two_products/triangle/guide_response/replay.json": (
        (2, "d410fa55b3a7b2fc498dbcc0b472d8862faa19c7",
         "a33eb61c10e8a83afaf632322991e09503ad61ae35bcab20dfe1d824c28bbca2"),
        (3, "75b8240bf0e2902e36360e3b469658007a027395",
         "3045e3d0ec7753c1a4abe57201d3654c738bdfb4770cd95de03ccad937490d35"),
        (4, "e777138b13bce4397f17996f24df44a9c1232f79",
         "79cc063924373a6bb5522575d711c30dc0e8a6670caf1973e50320dd851817f2"),
        (5, "1f20b6e07df770dc0683d1eebdff5b35e6b00fd0",
         "009029bfff983bf7eddd3b1920fe52589bdd9918979eb0f81e75e012b47dabfd"),
        (6, "dded16a70f9026d74e5093f8a15d49d18d9bd1a2",
         "612aefb693e9fcea6eddf68b0124dd2f337ac994116fb91245f25f78813a1627"),
    ),
    "particle_identification/joint/exit_charge/return_clock/replay/replay.json": (
        (4, "fcc5848b1b9742bf47607fa6b9963e99d14c3db2",
         "f221e6e360ac16efda1d2311a947332df7d8cf3892b24e19d18863fff0a376dd"),
        (5, "4007c946883def013d8eed0316a690f68826223f",
         "e53c2c49b7a73875605794a60d868876498fc9ef244ca8ab3705bf2d0bb1bc59"),
        (6, "d410fa55b3a7b2fc498dbcc0b472d8862faa19c7",
         "7dd317977ec7f9cc0c1970e121e444a921ff2291a1354ed3823763436d786aeb"),
        (7, "11f11a1d7f86559d0234fb359fd3df44cfe8d304",
         "f217ef517ffcf7478e16ffe1e41195f709762a95ea10bde0b6c7ae34c0e27336"),
        (8, "a577ba1ae4f406c92d81408f73e3739319e3b0b0",
         "c466c4f1f24563d30c4c5853f5eefbf25b9a6f02f6c7e8caddaff7a570e0eba0"),
    ),
    "particle_identification/photon/static_response/target_work/replay.json": (
        (3, "d410fa55b3a7b2fc498dbcc0b472d8862faa19c7",
         "c346fff69b545050d5f836279f4b9be34c8a550215c00011944457e98c6f1589"),
        (5, "11f11a1d7f86559d0234fb359fd3df44cfe8d304",
         "3fb8fb20a8ded8d3bccaff1ca40f88b257e016ee42187e6e1553433abf9fae5c"),
        (7, "a577ba1ae4f406c92d81408f73e3739319e3b0b0",
         "a335f329a9b54961b156e7e124a911e227575cfd9a6525066ef6be93ac376dba"),
    ),
    "openwave/spin_order/charge_turns/replay.json": (
        (3, "d1ae70a6db0d8ce12f4adf927a19935984de6c0b",
         "d430010a29a20f23a83f9232f9c24d5f7b7276240a58ddf1dc9b82383ab0c7c8"),
        (4, "d410fa55b3a7b2fc498dbcc0b472d8862faa19c7",
         "e0a1bd22f570f867f0aed21686a20270128043d2a0de6a9c35b2709e8d8d4d2c"),
    ),
    "openwave/charge/coverage/exchanged_sources/replay.json": (
        (4, "d1ae70a6db0d8ce12f4adf927a19935984de6c0b",
         "332b5a3a38e11948d3616c7602a8cb30b6a41f7dba784eefbc3da0476d3cf0d4"),
        (6, "1298b8acefb0b96a9d92394c12b1a422a124b433",
         "5ddc8edb4f60802afcbeb22e70e8355e18a99d6fec0893aecd089bea869d3758"),
        (7, "a577ba1ae4f406c92d81408f73e3739319e3b0b0",
         "bc9c9c34636e66308c3afb67c545e81d2e724e30dbf95fd5fc3b5865d9c4cfa5"),
        (8, "75b8240bf0e2902e36360e3b469658007a027395",
         "a2ca727bbb086027ba3356d67a7b5ea73865289971b5cc38be4f37f437fa72f9"),
    ),
    "openwave/annihilation/radiation_work/replay.json": (
        (3, "79a9f359447b3d3a04cbdc1cf48e9f3876878c81",
         "648babd3db04269b95c9a067003167ff7acc6e1b042472698949e47cdacceaf9"),
    ),
}
REPLAYS = {
    "radial_origin/replay.json": "2764d7914b1e408245dc55eedd1e434d4321acb01c8bbe09facda9e48a11ec0a",
    "outlet_bounds/replay.json": "6e520d9f5163209d5154db27188fea9541be96a9854d15adca86e81d333a1b8d",
    "moving_response/replay.json": "dbbd1ec092d0f3dab22387717ec3807d37830fe174d771275a2d38e443b6421f",
    "matter_clock/replay.json": "494bc335c13ef6d8cb56c8ffb222f4a8e4615526a9f9d41b2470eb4a26656c0e",
    "outer_binding/replay.json": "27d1648146a2cc870eba0b4d743fcd6434d7601454ddbad893b9e7fbfd4e47d1",
    "path_witness/replay.json": "16fe427f6b74bf3cd4ed6534ce29809e810cfb7a77a3a97553fd4b3a9d16ac98",
    "matter_clock/turn-replay.json": "b27d138905c03019e05632a1562024ac40a3649170e208c417e6fe5a8d5d3b59",
    "carried_reference/replay.json": "17a877059d57d76155b39e066ec308d0c4db1391b65fddc3a51308963989a64c",
    "flight_detection/replay.json": "44140dcc952367fa2074ff386fbd9642e2b7d3e83da5e14f74474ffb6b496fe8",
    "exchanged_pair/replay.json": "5819cd176ff18b914a02d898a088caa7d7affbe5afe3bc238cdc8950a7ba0607",
    "flight_geometry/replay.json": "7e7083e5fa8791261ae00ca806ff000db7fc0072a6efbb7f95af43c197aa9664",
    "field_capacity/replay.json": "34a37ec279075450af0c71376d8cb062eab36a30be77d355c0648dd0dc5526ea",
    "flight_kinematics/replay.json": "67f773dca0786a80f0663a4f98b2ca27a6b44275adf503df80dd8bf4db95d2b0",
    "flight_effects/replay.json": "01eb93b80fb5ae1f62dc73a3a1499c10b6ffe78f20613c8c69c885a7e4efe923",
    "three_source/replay.json": "21c212bd0c731f4f251525c363a325e82803b9f70f7a57768df150334ff941a3",
    "local_service/screening/neutral_field/spatial_response/replay.json": "fa9cde71aacf1ca95f403fe05614be71f8c6f58e192590c1d702b092b3e164b3",
    "four_body_field/replay.json": "35be613f852ea7b99b6c496a1f4d4e70939d8a619a89024e0e9cd04868424286",
    "unmarked_observer/replay.json": "adc1af9702557f64680bde9c7730bbcc20646579b7d85b6eef8ff1adc1db354d",
    "sequential_response/replay.json": "0698ac986c2ffa16be5b539d33cba486978b8b84b764b11b882292fe19f85a99",
    "energy_closure/replay.json": "425d8ee06a9e154c9dd743804210a27dacc628448b0c3d947210e25335c33857",
    "third_direction/replay.json": "e8f22b00fa78bcab319a9471b5b1f1da31188d30da61e9d414928c5db7f025bc",
    "collective_current/replay.json": "6ed58e90eb6a30ea0680d1b051fc433466db34da207fe20157b3973e24395265",
    "collective_current/signed_source/replay.json": "2707f8fa068f6687f7f9a9570c271194ed1d618b8d7432a6fb27f202dabe032b",
    "collective_current/equal_budget/replay.json": "feca4726388930cc4defb71be12e76536b0a0e865e9b70770c2b4612d9c9a740",
    "collective_current/flight_clocks/replay.json": "97ec9fac64bd84842bfc46f16d8d1f3a36a30c06fa3142dd9b015fe7fec51056",
    "particle_identification/joint/rest_transfer/probe/replay.json": "e417c863b8e195962100a83685a29d1011d05733e320792b4b6674b36f5a4c45",
    "local_service/screening/neutral_field/probe/fixed_sites/replay.json": "a43f9183c127568b684165e4bfd685e32fc7268760c127a1a5ed0e05511a1f12",
    "openwave/charge_profile/nested/replay.json": "d5a59c24d161b02e0535feef4a220751ce57ca07733cc1cfba0f999232b9786e",
    "openwave/charge_profile/sign/replay.json": "78f86e00b727575d1ec9102ad3dc7f7cbe94a2a96781eb1174b93252cfef94cc",
    "openwave/neutral_ejecta/native/replay.json": "14321f59c123c35b760e0f3802bf16fb46b5bab0f4deb2b560aeb3ab53757963",
    "openwave/beta_parity/replay.json": "8feb11947a7051ac2d1a18f9c406a494c04cddbb20e8296ae9cc7b43a236f021",
    "openwave/charge_profile/scattering/replay.json": "1a37c797c5a5ee5b1ee9fdaf1bb959dcb8476b3cdf7024d0b19df1605beb2d2e",
    "openwave/charge/coverage/replay.json": "2022bade3a6fcab4710c2332e09f08428ebb47149b2e295a7f0164dfc0328e3e",
    "openwave/charge_profile/shared_reference/replay.json": "ecdad592a6cc7e9b5488a2312291d8599f9b304bf0da27ae3e4836759258505d",
    "openwave/charge_profile/scattering/counterprobe/replay.json": "adeb647820b46916e08f0ce3c5100ffd9bf4f8ee232578b32b0bcc206c3b1473",
    "openwave/confinement/native/replay.json": "e0aab5c4e49d3e4daa8e59ee26830531f1f7e744855053a3c8b09edf1799d26b",
    "openwave/confinement/junction/replay.json": "191ddf4c6f13de1ff08d95ab2172d84f964f32915d18fe1110df7fd4a6edf31a",
    "openwave/baryon_binding/release/replay.json": "e96efa8d967793ee34ce59c8f0a7329991433180c6b17c395af00bad9ff37c5c",
    "openwave/baryon_binding/singlet/replay.json": "67bf7d66babe2fe95d77a7bf0b56b18158a536d2ad746b61b7b51ba890a52289",
    "openwave/baryon_binding/constituents/replay.json": "9300b2651ec8b785c1fea856a143044c15d1540a23d1dc7b3307efe54a62674d",
    "openwave/baryon_binding/singlet/phase_probe/replay.json": "6eb93d55104c0f30683dff38d56fa5bea65cfc2fd2fadb23a655af71dabbae07",
    "openwave/baryon_binding/singlet/successive_axes/replay.json": "4fa9f8cddab41c3be4b15900888dd7db554243b5553ea7f51343033ffbdeabf3",
    "openwave/baryon_binding/flavour_probe/replay.json": "1b78804546e7fbb5c10848912c9a5817b06191b20456a873dfb4570507e17e48",
    "openwave/annihilation/quiet/replay.json": "8b981c741f25d0c43ecc1e4a1d4c8cef9d75c6ff59b0981071b14c3072c06f72",
    "openwave/mario_wave/replay.json": "2e05e50c0e2417dc43b1a2860a1c1b8fea660a83558f9adb6534a13b438400e7",
    "openwave/annihilation/threshold/replay.json": "a3dc8a8b33f6ff3a8658f0f3074f71aabd1ecf3b66f4cbee82c279e35e3b6e87",
    "openwave/charge_profile/terminal_work/replay.json": "e588d4125298ea2defb90200ab05cbd24244ed5a2f85cc34e55f357cc15eda91",
    "openwave/meson_comparison/replay.json": "33b3144046a8aeca62e9289eeb6d60b294a0fda332768a3e9edb120ef18e4e91",
    "openwave/annihilation/radiation_work/replay.json": "a4e049cc01c043400f70a9d95820fdb21bfd13e88109acc36ad273f0d445336d",
    "openwave/annihilation/radiation_work/assignments/replay.json": "9653609b5b4cbcb609a8a1cc607d30318e0d42856c8f9d4f7bc98a6ebd62e195",
    "openwave/annihilation/radiation_work/late_report/replay.json": "b2fefb4d5d0ae279be08dd4ce1550d7d3baf72eb51bc5d0be5c9a2797b4d155a",
    "openwave/annihilation/radiation_work/late_report/source_work/clock_bridge/replay.json": "b79dddfa40363235c0a64bec3abd7667824f58be3c60565e018f2036a6e71670",
    "openwave/spin_order/charge_turns/replay.json": "a54ae1047739fecefce2d941dc09117f387fc3c0f858204abf615c5f5b5ebd94",
    "openwave/annihilation/radiation_work/late_report/source_work/clock_bridge/peer_period/replay.json": "f73959ae7c411dac75027bb33d3efb087d95a4b73d3080ccb8b9b86b81aec5be",
    "openwave/charge/coverage/exchanged_sources/replay.json": "b8e9dd530cbf66d539e6f2d0eff9a2908f2c7b573c40624192ecbcdbe391ff8d",
    "particle_identification/joint/exit_charge/return_clock/replay/replay.json": "203c66b11d4651b70d27b852b8824a73f3fecff5c7d1442b4e49fdbb1a66e108",
    "particle_identification/joint/exit_charge/return_clock/two_products/triangle/guide_response/replay.json": "08e7a9e0954f66bf6972989e470d8a423f431616278d4bb4562d744613313613",
    "particle_identification/photon/static_response/target_work/replay.json": "12ac4b9147db130f9b00ffcccf91a9a8dd27c579e45bfeb22b10c91cca3a0cf7",
    "openwave/charge/coverage/signed_exits/replay.json": "986e37acb6abcd029908e8e00ff03cb775f517e1c28ac780b3f83d5648df28f3",
    "openwave/charge/coverage/central/optical_product/replay.json": "bb4e6e062928a01524a39d40d6fb8c1cc8d17c3676182f29d45da9e457ec583f",
    "openwave/charge/coverage/central/optical_product/payout_replay.json": "db32047f665f35443ef3b856086463f3e210bcf53772b7ce02ff904de42a9b8f",
    "openwave/charge/coverage/central/optical_product/catch/replay.json": "27d142e4110dc37c33187b9c2d1423a1b80d25c4c8a24b16b7ccd7325786dc21",
    "openwave/charge/coverage/central/optical_product/catch/residue/replay.json": "5dcf7e611cc734d97e09345dac271d148d4881a661dbf6f31c70e3673484831e",
    "openwave/charge/coverage/central/optical_product/catch/residue/remote_replay.json": "9b61cb37e2760d500150f1fe400763a4198ac73a3c71260eb0732f9a29c3644d",
    "particle_identification/energy/rest_pair/replay.json": "d4e92119519d8ebfa507092812606e6f3714bc39374c6c650856b5186905b71d",
    "particle_identification/energy/rest_pair/resolution/replay.json": "c366d9ca3f7b129ad9ea0efd691057d8cc64d33abf640819d31ca8cd88266bc7",
    "particle_identification/photon/charged_target/converted_pair/rest_probe/replay.json": "a4d25d286179ff6a3568cc4f9cf499f42527d66b45f02ca5408577d92650b7e7",
    "particle_identification/photon/charged_target/converted_pair/rest_probe/clock_replay.json": "d745ffac72a107b53d998af9c8c9011802daea95f4c9fb4d6fe25fd722090cd8",
    "openwave/charge/reversed_work/replay.json": "8ef06f7f967c66ad842fd440fe6bdfa11d7b2a474f54780a4eaa66db0f4512cd",
    "openwave/spin_order/charge_turns/two_apertures/orbit/enclosed/replay.json": "a04705f00c5f55ae4b379b56934d4f1d0d0562bc4d515728e580b52b72dbb913",
    "particle_identification/joint/pair_line/return_scan/guide_replay.json": "5b9d3067ce62606c17fbf99a2d268ab9000d567aa8a59151aca0932b11ae9a47",
    "particle_identification/photon/charged_target/converted_pair/rest_probe/phase_survey/replay.json": "898b1556d531e68911a4c73ff951ab1b5c80fcbe035b676223e725b1238e3829",
    "particle_identification/propagation/ordinary_front/single_issue/absorbers/common_receiver/replay.json": "273e618255351e97bc91ea4726e0b49a5ed28ee45e2aaab26538e1b346300d28",
    "paired_fronts/joint_preparation/replay.json": "06ec718911c5a190a387f43ce4902580a424e512bb34ba73f27a314d32fdd5cd",
    "particle_identification/propagation/ordinary_front/single_issue/absorbers/common_receiver/signed_face/replay.json": "9ea04c68aa07cd9d1a72a31c8015ea2df13192d27859d6989f7b7694084ca308",
    "particle_identification/joint/pair_line/return_scan/speed/replay.json": "c420ab1bd28bf622e505f130fafaf1c8cacbae7af4ae94dbf6021d232d81e4e8",
    "paired_fronts/single_interval/replay.json": "81d7c1b2936619701dda050c89fb17b31c63082401b5ed98fcc4438ff7cc43b8",
    "particle_identification/propagation/ordinary_front/single_issue/absorbers/recombine/circulation/reciprocal_work/replay.json": "2f406c7c947e3ee77fb84832aba303730735a9584cb821014491497b3997d072",
    "particle_identification/joint/pair_line/return_scan/speed/radar/replay.json": "32e9fa7c8b47b7a49494c0c91ea03ea48b21b202a5b99764b76b143d4f883fe0",
    "openwave/chamber/line_weights/replay.json": "c82976eef09dd4182472cb5c9aa0a09d0338169e159eeffc6e2cf2289ec0a420",
    "particle_identification/families/face_returns/bounded_charge/outlet_fraction/two_meters/replay.json": "fe656730738ebbc2e546e0858d66c40abd1c183386154a5904d18f678c05c460",
    "particle_identification/pair_capture_work/replay.json": "4867875031019502e45305f7dda73c6514bcf53fba5d8e884c6b08d592d43135",
    "particle_identification/photon/static_response/target_work/paired_releases/replay.json": "d43a214eb05b05ce169aa7e65048a345001268414c01667c02252d8d29f042f4",
    "openwave/chamber/line_weights/pulsed/replay.json": "2901c9f5d565185c8e49938be256b03bcd88d10d846cdd37e036f07fe407654e",
    "particle_identification/photon/recurrence/third_report/replay.json": "2103407d48adb0c8124d286dc195e0569342a89ca2aefe106d480b4a7fc92493",
    "particle_identification/propagation/ordinary_front/single_issue/absorbers/recombine/circulation/natural/return_clock/replay.json": "66c29348a549769f16d00fc8ce4fec6c788d9bc73a45daef20dd5104c8d2824f",
    "openwave/chamber/line_weights/pulsed/spatial_tag/replay.json": "04d25ca8c5c14a976d7e87bcf1ab93f0609f15d1dec4de32c3c9dd405cd26c2c",
    "particle_identification/photon/polarization/herald/replay.json": "a5206e24db035cae69759e5fbc191ff31bcd09057b152d47231531f4194a6231",
    "particle_identification/photon/static_response/target_work/paired_releases/repeated_source/replay.json": "eaefe84a13dc40a19990b6f51c19b07c84d64128f727792c76efe01713e57d09",
    "particle_identification/families/face_returns/bounded_charge/unforced/returns/boundary_drive/reciprocal_work/replay.json": "b0c03102af9f0e80821d5d04d9f67a727955bc8ee777422adad18d96991f7d15",
    "particle_identification/photon/static_response/target_work/paired_releases/two_branches/heralded_work/replay.json": "6a4e8027e8f44f2c01e965a499244d4808d134a6d4eff4f10fa3557ac2dbce3c",
    "particle_identification/photon/static_response/target_work/paired_releases/repeated_source/calibration/replay.json": "62025d66acf2e7d1db84f77686801a5d9abcb98b8daccc20203d9c0f335b1294",
    "particle_identification/photon/static_response/target_work/paired_releases/repeated_source/single_shot/restored_work/replay.json": "790308ca8c08d70f26762460f02062f89162866ab07127f19bba927b6c956611",
    "energy_closure/free_modes/replay.json": "47f0c0fb0ee07a7a7e80d69e4897f591f7a44dcd13be68c4ce61064901c50482",
    "particle_identification/pair_capture_work/central_source/replay.json": "222d289cee131418037419360079525e40424cc5fd4b380efe96c7650734d187",
    "particle_identification/propagation/ordinary_front/single_issue/unprepared/concurrent_clock/spatial_response/replay.json": "61b2b788b8ce6f1e00bb1c60d5145cc309278a9426a62c0241cef50f6e31b30c",
    "particle_identification/families/face_returns/bounded_charge/unforced/returns/boundary_drive/reciprocal_work/half_unit/replay.json": "fc9f63ed9ef8e0f6dbf2b56e7f41b1399b66a2831a514834906abdf50e6621ef",
    "particle_identification/families/face_returns/bounded_charge/unforced/returns/boundary_drive/reciprocal_work/half_unit/boundary_survey/replay.json": "f443e3728e30908f7e8f464a7c5278de95f6b4b797665b574aa59b674af6310c",
    "energy_closure/free_modes/phase_drift/replay.json": "8b3b474cad6252e5fe26693d04353cc14bfe01555ec6088b3bb20b1576e29753",
    "openwave/charge/reversed_work/source_donors/replay.json": "8b87da9873d9dee2324d16295fef70b081da3431996d3a4a5c2fe5f1b297cfbc",
    "energy_closure/work_spectrum/replay.json": "cd901b5e5b75c07a6da6ec459878f09fba3c8a1b80baecc0574d62a1a5d83da1",
    "outer_binding/source_rank/replay.json": "f1ee5f50452eb0ce0de42d09d870f68ad33bbb95cb324ca51e4e56602f69d975",
    "openwave/charge/three_arm/replay.json": "65d16300b84fe139388ac84fcc99d9b656ac72887e967365cf36b4856b08fbca",
    "particle_identification/photon/recurrence/mutual_dates/replay.json": "a1310a9b82abe7bb735589ed065156a1cddb76c87b560d72a9660ea276356f0a",
    "particle_identification/pair_capture_work/central_source/recurring/replay.json": "4252d22aedc3f95ca79dc9a01e55212945fed74de547c0f87b478c3bd3bce2d1",
    "outer_binding/source_rank/one_turn/replay.json": "9fe447fda6dfa9f42f8bc7b0fd54b45596ec2509ef78b29c6f44df2c859f2c7b",
    "openwave/charge/three_arm/relative_setting/replay.json": "4bb9652caaf0602aae15f236a6ce0729566cc3d14e739ef3a7f3ca55e71080ca",
    "particle_identification/pair_capture_work/central_source/recurring/work_balance/replay.json": "26d03e469fa50c53702a1de246c2c002f1635c165f57d2afe0476d3bf027fdac",
    "particle_identification/photon/static_response/return_spectrum/independent_clock/spatial_work/replay.json": "2fe330dd5eb2fef9a7231f651c5ea9f0a91d6ca0d3388c627780dd8f1d6d7771",
    "energy_closure/work_spectrum/separation/replay.json": "0c47068e3d05a8eefcc2bdf00e9077b06da49e521271ed320878763dcd4bad05",
    "particle_identification/pair_capture_work/central_source/recurring/separation_work/replay.json": "65a252226f2a23c37918b76895cea5dbbddec9be83b3d3ce03c73a78acc649c2",
    "particle_identification/photon/static_response/mass_support/one_grant/reflection/replay.json": "3411cf7e6d4b66697fe4779ba8fc5dbefcd039fac722c22ba3dcf39a820e649b",
    "particle_identification/photon/static_response/mass_support/one_grant/three_clocks/replay.json": "036c068d5a962b5c5ad4fc8691ff16cbd42bf133212daf5bd450f140cca7a147",
    "openwave/pair_release/replay.json": "2af140a9014490d8ed762e15f6e4877060f3edc3b069ec33bcc26db78d92db2d",
    "openwave/charge/single_parent_preparation/replay.json": "4fd7531a8694a6e4f1886446775f70bac63382be84a8c8ebb5edef837c7b0de6",
    "particle_identification/photon/static_response/mass_support/one_grant/three_clocks/return_query/replay.json": "7be082269da43adae866b243eec6f46dc8c86ce99ea587a56a4ea5ba56d82387",
    "particle_identification/photon/static_response/mass_support/one_grant/second_release/replay.json": "db55777a16b0d85fbc4e2b653753d33bfdabd99ba0222f498d62cd295974eb30",
    "openwave/pair_release/transient_work/replay.json": "ed0be2e0c01dc2482c2a0d6fcb7d7cb9a5f353f468b03678d76b79362d6a18fa",
    "openwave/charge/returned_commands/replay.json": "db3f2cb17b151d1a0eee67d7e398206a7f4643616a6f1ed752455f62c5529710",
    "outer_binding/guide_modes/replay.json": "de6f5d42b35c68114ef2a662fa25e705d21b1d986f33850ef6c44693171560ab",
    "outer_binding/guide_modes/timed/replay.json": "e1c1bb8146c967a5a9b6e597cd8a4879eca3df0912a6fb97e8e63be975d3590a",
    "openwave/charge/determinant_sweep/adjoint/replay.json": "f22ec5727d46986e9c3b812ca7088f2ee6d3e2f80df92f5569389f82337191f2",
    "openwave/charge/returned_commands/interference/replay.json": "21c813a7d8e2fbe593ccea6973e24998eec8aba66f83a27dc57fe442eb0ecda3",
    "energy_closure/source_ratio/replay.json": "4b7e1ff3283bee19c54a6070e2d7461583f52936142287b6313874995e1f73b7",
    "openwave/charge/determinant_sweep/screen_survey/return_meter/replay.json": "dc14ef27865e7538b6fba3f3e1f30300eede466505150f2a99ace28d3ef3e874",
    "openwave/charge/determinant_sweep/screen_survey/replay.json": "b9f0b8ad29095e6fd5ec36b17676fb56e221f9093009fb585c41266f83bdbc5e",
    "openwave/charge/determinant_sweep/screen_survey/reporter/replay.json": "038977f33e418fa3b7c97632b37be1a5ed0c6f6c9148b7ec248dbc56f0a413be",
    "openwave/charge/determinant_sweep/screen_survey/double_pass/replay.json": "9194242930f37e3fd756de8048c034e539186525629d6e97af15d593563815d8",
    "openwave/charge/determinant_sweep/screen_survey/determinant/replay.json": "4f317112adca9f5c1928836129b1cb17193e72c139a5fd53786b9d75478ad90f",
    "outer_binding/local_work/replay.json": "dbb692f799382fac4a2f655ee2a1f2a6e4d76f6be4c76fffc2ec637a00c64d9c",
    "openwave/charge/returned_commands/interference/two_copies/replay.json": "669e289437cd019d1e152aa9b0472926dfc173c02e616dfbadd6db86cc4f98bc",
    "openwave/charge/determinant_sweep/screen_survey/determinant/which_path/replay.json": "01b45d7b925fbecd853f847432b07fefb446629a10d0ea4fcccd76b0f7e72d3f",
    "openwave/charge/determinant_sweep/screen_survey/pair_counter/replay.json": "724aa0732327b99a06bf20f3666550435c0f39e41f0d91057e3229db727ccbe7",
    "particle_identification/photon/static_response/mass_support/charged_probe/packet/portable_reading/replay.json": "ecfb298d273751065e8c48b8c48900d4526537aa09cab67ea6adce579801c1af",
    "outer_binding/local_work/remote_counts/replay.json": "0cdf152c3db4adb63912a2e1962364432b5a9748cb825b5b016b2ba269313a72",
    "particle_identification/photon/static_response/mass_support/charged_probe/packet/portable_reading/bank_test/replay.json": "a2cfee6c4859846501d4bb4ea10b92076f990ca4ae7b7197d8ec9c7c9e978734",
    "particle_identification/photon/static_response/mass_support/charged_probe/packet/portable_reading/probe/replay.json": "1240f4f85f5396a0f278c55b0321281daefd0f2bbd5bb02525b3aeb7576fa52a",
    "openwave/spin_order/charge_turns/ordered_guides/replay.json": "c937a0912723eae4dd66ea506a04e65b34dc9f13d420d10fdd6c877cae7dc14a",
    "particle_identification/photon/static_response/six_ranges/replay.json": "ee9e4fc6d395357118a9e0f37a7a1fa2e4b888f8fe2256eb32d462ce925790f9",
    "particle_identification/photon/static_response/six_ranges/work_ruler/replay.json": "7d988abad277c38275a0dc6d50d8713d96178bc90e223ee0b0c0fbdc7225347e",
    "particle_identification/energy/recoil/shared_motion_reading/replay.json": "bab236ca16d2719bae992b825a12c7b572ba3d848cabac09e84a7bf24b3fcb4d",
    "particle_identification/energy/rest_pair/optical_x/neutral_catch/replay.json": "a0949d5be74c153dfb6fbeebd5c42308ee00fc1ec400a39f8c89d8b31a42e531",
    "particle_identification/photon/static_response/six_ranges/echo_calibration/replay.json": "e6583e628d95c4379561b544367f2716d71429f2bdef69e31c060196870325a6",
    "spectrometer/symmetry/late/direct/replay.json": "4641f7a0a4f2cc21a60b01fdcd7b53d2c08ce1c379287ee1a457cb5691f5df8e",
}


def export(candidate):
    result = []
    for filename, fingerprint in REPLAYS.items():
        relative = Path(filename)
        if relative.parts[0] != "openwave":
            relative = Path("experiments") / relative
        path = candidate / relative
        data = path.read_bytes()
        revision = REPLAY_REVISIONS.get(filename, REVISION)
        if sha256(data).hexdigest() != fingerprint:
            raise ValueError(f"{path} differs from the evidence in {revision}")
        record = json.loads(data)
        document = REPLAY_DOCUMENTS[path.name]
        source_path = relative.with_name(document).as_posix()
        record["source"] = f"{REPOSITORY}/blob/{revision}/model/candidate_laws/level_indexed_repair/{source_path}"
        start = 0
        for count, previous, digest in ORIGINAL_FRAMES.get(filename, ()):
            original = json.loads(data)
            original["frames"] = original["frames"][:count]
            additions = ROWS_SINCE_FRAME.get(filename, {})
            original["rows"] = [row for row in original["rows"] if additions.get(row, 1) <= count]
            # Early releases used both escaped and literal Unicode in their JSON.
            encodings = (json.dumps(original, ensure_ascii=escaped, indent=2) + "\n" for escaped in (False, True))
            if not any(sha256(text.encode()).hexdigest() == digest for text in encodings):
                raise ValueError(f"Original replay differs from the evidence in {previous}")
            for frame in record["frames"][start:count]:
                frame["source"] = f"{REPOSITORY}/blob/{previous}/model/candidate_laws/level_indexed_repair/{source_path}"
            start = count
        for frame in record["frames"]:
            if "evidence" in frame and "://" not in frame["evidence"]:
                page = Path(frame["evidence"])
                target = (path.parent / page).resolve()
                root = candidate.resolve()
                within_evidence = any(target.is_relative_to(root / folder)
                                      for folder in ("experiments", "openwave"))
                if page.is_absolute() or not within_evidence or not target.is_file():
                    raise ValueError(f"Invalid frame evidence in {path}: {page}")
                frame["source"] = urljoin(frame.get("source", record["source"]), page.as_posix())
        result.append(record)
    return json.dumps(result, ensure_ascii=False, indent=2) + "\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", type=Path)
    parser.add_argument("--output", type=Path, default=ROOT / "docs/player/data/openwave-followups.json")
    parser.add_argument("--check", action="store_true", help="Compare the stored replay to the pinned evidence")
    args = parser.parse_args()
    content = export(args.candidate)
    if args.check:
        if content != args.output.read_text():
            parser.exit(1, "Collider replay differs from the pinned observer cuts.\n")
    else:
        args.output.parent.mkdir(exist_ok=True, parents=True)
        args.output.write_text(content)
    print(f"{len(REPLAYS)} follow-up replays match their pinned observer cuts.")
