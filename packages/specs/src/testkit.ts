/**
 * The assertions come from the testing package, which is what a game's tests use too, so the
 * specs exercise the same helpers they ship. Only the suite shape is the harness's own.
 */
export {
	eventually,
	expectArrayEqual,
	expectDefined,
	expectEqual,
	expectFalse,
	expectNoThrow,
	expectRejects,
	expectResolves,
	expectThrows,
	expectTrue,
	fail,
} from "@flamework-experimental/testing";

export type TestCase = [name: string, run: () => void];

export interface TestSuite {
	name: string;
	cases: TestCase[];
}

export function suite(name: string, cases: TestCase[]): TestSuite {
	return { name, cases };
}

/**
 * Writes over the stack slots a finished call may have left its values in, so that a collection run
 * right after sees none of them. Luau's collector marks a running function's whole register window,
 * the registers it has not written yet included, so an object a returned callee left in a slot of
 * that window (one a case made "in a function of its own" so that nothing would hold it) stays
 * reachable until something writes over the slot, and whether anything does depends on how the
 * compiler numbered the registers. Called first thing by a collecting helper, its 64 locals fill the
 * slots above the helper's own. They come from `seed`, a parameter, so that the Luau compiler cannot
 * fold any of them into a constant and leave its slot unwritten; the sum keeps every one in use.
 */
export function overwriteStaleRegisters(seed: number) {
	// prettier-ignore
	const a0 = seed, a1 = seed, a2 = seed, a3 = seed, a4 = seed, a5 = seed, a6 = seed, a7 = seed,
		a8 = seed, a9 = seed, a10 = seed, a11 = seed, a12 = seed, a13 = seed, a14 = seed, a15 = seed,
		a16 = seed, a17 = seed, a18 = seed, a19 = seed, a20 = seed, a21 = seed, a22 = seed, a23 = seed,
		a24 = seed, a25 = seed, a26 = seed, a27 = seed, a28 = seed, a29 = seed, a30 = seed, a31 = seed,
		a32 = seed, a33 = seed, a34 = seed, a35 = seed, a36 = seed, a37 = seed, a38 = seed, a39 = seed,
		a40 = seed, a41 = seed, a42 = seed, a43 = seed, a44 = seed, a45 = seed, a46 = seed, a47 = seed,
		a48 = seed, a49 = seed, a50 = seed, a51 = seed, a52 = seed, a53 = seed, a54 = seed, a55 = seed,
		a56 = seed, a57 = seed, a58 = seed, a59 = seed, a60 = seed, a61 = seed, a62 = seed, a63 = seed;
	// prettier-ignore
	return a0 + a1 + a2 + a3 + a4 + a5 + a6 + a7 +
		a8 + a9 + a10 + a11 + a12 + a13 + a14 + a15 +
		a16 + a17 + a18 + a19 + a20 + a21 + a22 + a23 +
		a24 + a25 + a26 + a27 + a28 + a29 + a30 + a31 +
		a32 + a33 + a34 + a35 + a36 + a37 + a38 + a39 +
		a40 + a41 + a42 + a43 + a44 + a45 + a46 + a47 +
		a48 + a49 + a50 + a51 + a52 + a53 + a54 + a55 +
		a56 + a57 + a58 + a59 + a60 + a61 + a62 + a63;
}
