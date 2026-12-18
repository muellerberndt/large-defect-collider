// Unit corner directions of the round chart at Level 0: geometry.chart(faces).xyz
// from round_screen/geometry.py, exported by tools/arc-fixtures.py tables.
// They come from a Cholesky factor, a linear solve and row norms (LAPACK and BLAS),
// so the kernel loads them instead of recomputing them. They orient the drawing
// only; no reading of the law depends on them. Little-endian float64, corners x 3.
export const LEVEL = 0;
export const CORNERS = 12;
export const XYZ_SHA256 = "b669d03d6f8f6355f6cc0283d2591b477275be3659278b5ddb2c341f1ba43c53";
export const XYZ = "AAAAAAAA8D8AAAAAAAAAAAAAAAAAAAAA2e2/xSWf3D/a7b/FJZ/sP15adQQjz5K82e2/xSWf3L/a7b/FJZ/sv15adQQjz5I8AAAAAAAA8L8AAAAAAAAAAAAAAAAAAAAA2u2/xSWf3L8VCSAdbbDRv+UDRguIOOs/2u2/xSWf3D8VCSAdbbDRP+UDRguIOOs/2u2/xSWf3L8VCSAdbbDRv+UDRguIOOu/2u2/xSWf3D8VCSAdbbDRP+UDRguIOOu/2e2/xSWf3L93+29xySfnPw1ToQ3K0uC/2e2/xSWf3L93+29xySfnPw1ToQ3K0uA/2e2/xSWf3D93+29xySfnvw1ToQ3K0uC/2e2/xSWf3D93+29xySfnvw1ToQ3K0uA/";
