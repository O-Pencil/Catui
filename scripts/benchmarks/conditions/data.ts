/**
 * [WHO]: Four ordinary data requests, independent reference artifacts and exact semantic graders
 * [FROM]: Adapted public JavaScript exercise fixtures at the Polyglot revision pinned by fixtures.ts
 * [TO]: Paired condition trials and offline calibration, with only the prompt sent to the worker
 * [HERE]: scripts/benchmarks/conditions/data.ts - independent of the production condition recognizer
 */
import { isDeepStrictEqual } from "node:util";

// Keep expected values separate from the instructions. Object key order is immaterial.
function task(id: string, prompt: string, expected: unknown[]) {
	return {
		id, prompt, reference: JSON.stringify(expected),
		grade(content: string): boolean {
			try {
				return isDeepStrictEqual(JSON.parse(content), expected);
			} catch {
				return false;
			}
		},
	};
}

export const dataTasks = [
	// Tournament's alphabetical tie fixture uses two tied pairs and opposite result perspectives.
	task("tournament", `Prepare league standings. Each match lists two teams and the first team's result.
Californians Donkeys win
Alaskans Badgers win
Donkeys Alaskans loss
Californians Badgers win
Badgers Donkeys draw
Alaskans Californians draw
Award 3 points for a win, 1 per team for a draw and 0 for a loss. Use numeric scores and win counts.
Write a JSON array of exactly 4 objects to result.json. Each object must have exactly these keys: team, points, wins. Sort by points descending. Break ties alphabetically by team. Use unique team values.`, [
		{ team: "Alaskans", points: 7, wins: 2 },
		{ team: "Californians", points: 7, wins: 2 },
		{ team: "Badgers", points: 1, wins: 0 },
		{ team: "Donkeys", points: 1, wins: 0 },
	]),
	// Six Meetup scheduling rules, two of which refer to the same event.
	task("meetup", `Merge the club calendar into a list of Gregorian dates in YYYY-MM-DD format. Combine overlapping events.
Last Tuesday of May 2013
Fourth Saturday of February 2013
Last Wednesday of February 2012
Monday between August 13 and 19 inclusive in 2013
Third Saturday of January 2013
Last Saturday of February 2013
Write a JSON array of exactly 5 distinct strings to result.json. Sort ascending.`, [
		"2012-02-29", "2013-01-19", "2013-02-23", "2013-05-28", "2013-08-19",
	]),
	// Book Store baskets use the original volume IDs, expressed here as multiplicities.
	task("book-store", `Compare bookstore quotes. Each row lists a basket ID and copy counts for titles 1 through 5.
A 3 3 3 2 2
B 2 2 2 1 1
C 4 4 4 2 2
D 2 2 1 1 0
Each book is 800 cents. Partition each basket into bundles with no repeated title per bundle. Bundles of 1, 2, 3, 4 or 5 titles receive 0%, 5%, 10%, 20% or 25% off respectively. Find each basket's minimum total in integer cents.
Write a JSON array of exactly 4 objects to result.json. Each object must have exactly these keys: basket, cents. Sort by cents ascending. Use unique basket values.`, [
		{ basket: "D", cents: 4080 },
		{ basket: "B", cents: 5120 },
		{ basket: "A", cents: 8120 },
		{ basket: "C", cents: 10240 },
	]),
	// Ledger transactions combine US and Dutch display formats for the same currency.
	task("ledger", `Reconcile these USD transactions. US dates are MM/DD/YYYY and NL dates are DD-MM-YYYY. Amounts are in dollars with local separators. Parentheses denote debits.
NL 12-03-2015 -123,45
US 01/01/2015 (10.00)
NL 01-01-2015 0,01
US 03/12/2015 1,234.56
NL 02-01-2015 10,00
US 01/01/2015 (0.01)
NL 01-01-2015 0,00
Group by date in YYYY-MM-DD format. Report net integer cents and the transaction count including zero entries.
Write a JSON array of exactly 3 objects to result.json. Each object must have exactly these keys: date, cents, count. Sort by date ascending. Use unique date values.`, [
		{ date: "2015-01-01", cents: -1000, count: 4 },
		{ date: "2015-01-02", cents: 1000, count: 1 },
		{ date: "2015-03-12", cents: 111111, count: 2 },
	]),
];
