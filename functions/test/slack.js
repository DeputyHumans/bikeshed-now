// SPDX-License-Identifier: Apache-2.0
// How much longer than on a quiet machine a timed test may take here (SPEC §11, §27).

/**
 * A time limit in a test tells work that grows with its input from work that
 * grows with its square, and is several times what the right code takes. CI
 * measures coverage, which counts every turn of a loop and makes one about ten
 * times slower, the right code and the wrong alike, on a machine that is
 * slower too. So a limit there is ten times as long.
 */
const SLACK = /coverage/.test(process.env.BIKESHED_NODE_TEST_FLAGS ?? "") ? 10 : 1;

module.exports = { SLACK };
