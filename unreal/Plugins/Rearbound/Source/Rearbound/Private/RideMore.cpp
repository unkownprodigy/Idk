// The crew's brain, the missions, the sky, sparks and smoke, and the replay: see RideMore.h.
#include "RideMore.h"
#include <cstdio>

namespace rb {
namespace {
const Vec AxisX{ 1, 0, 0 }, AxisY{ 0, 1, 0 };
double soft(double a, double b, double v) { const double t = clampd((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
std::string dollars(double n) { std::string s = std::to_string(static_cast<long long>(n)); for (int i = static_cast<int>(s.size()) - 3; i > 0; i -= 3) s.insert(static_cast<std::size_t>(i), ","); return "$" + s; }
std::string one(double v) { char t[32]; std::snprintf(t, sizeof t, "%.1f", v); return t; }
std::string whole(double v) { return std::to_string(static_cast<long long>(std::floor(v))); }
}

// ---------------------------------------------------------------- someone else at the bars
const std::vector<Look>& people() {
	static const std::vector<Look> all{ { "Ace", 0xb3121f, 0xc22430, 0, 0, { 0, 5, 0, 1, 0, 2, 0, 0, 0, 2, 1 } }, { "Jay", 0xf0b41e, 0xd9a521, 0xffb020, 0, { 7, 0, 3, 0, 2, 1, 0, 0, 3, 1, 0 } }, { "Nova", 0x18a89a, 0x1a9c90, 0x19ffd8, 1, { 4, 4, 8, 0, 3, 4, 0, 0, 0, 4, 0 } }, { "Rico", 0x2a62a8, 0x2c5fa8, 0x19d8ff, 1, { 5, 3, 0, 1, 0, 0, 0, 0, 1, 0, 1 } }, { "Roxy", 0xe8408f, 0xe0448c, 0xff1a9c, 1, { 7, 7, 6, 0, 2, 4, 0, 0, 4, 0, 1 } }, { "Kane", 0x17181b, 0x4a2a7a, 0x8c1aff, 0, { 3, 1, 0, 2, 1, 3, 4, 1, 0, 1, 1 } } };
	return all;
}
namespace { constexpr double Lines[5] = { 0, 14, 26, -14, -26 }, Spots[3][2] = { { 17, -7 }, { 27, 7 }, { 39, -12 } }; }
double Brain::pick(const RideGame& g, const Him& him, double to, const std::vector<Other>& others) const { // the clear line nearest to where he wants to be
	const double ahead = gap(him.d, g.d); double found = line, least = 1e18;
	for (const double l : Lines) {
		double cost = std::abs(l - to) + (l == line ? -2.5 : 0) + (l < -20 ? 9 : 0);
		if (!alone && std::abs(l - him.x) < 5.5 && std::abs(ahead) < 45) cost += 60;
		for (const Other& o : others) if (std::abs(o.x - l) < 4 && std::abs(gap(g.d, o.d)) < 24 && std::abs(gap(g.d, o.d)) > 0.01) cost += 40;
		if (race > 0 || (!alone && ahead > 40)) for (const Ramp& r : ramps()) { const double u = gap(g.d, r.d); if (r.x == l && u > 0 && u < 260) { cost += 30; break; } }
		if (cost < least) { least = cost; found = l; }
	}
	return found;
}
bool Brain::open(const RideGame& g, double to, const std::vector<Car>& cars) const {
	const double t = 0.6 + std::abs(to - g.x) / 11, a = std::min(to, g.x) - 1, b = std::max(to, g.x) + 1;
	for (const Car& c : cars) {
		const KindInfo& k = kindInfo(c.kind); if (!c.on || c.x + k.wide < a || c.x - k.wide > b) continue;
		const double now = gap(g.d, c.d), then = now + (c.dir * c.v - g.ride.S.speed) * t, space = k.len + 9; if (std::min(now, then) < space && std::max(now, then) > -space) return false;
	}
	return true;
}
Controls Brain::think(double dt, RideGame& g, const Him& him, const std::vector<Car>& cars, const std::vector<Other>& others) {
	RideState& s = g.ride.S; Controls c; time += dt; const double deg = 360 / Tau, ahead = alone ? 0 : gap(him.d, g.d); double want;
	if (race > 0) { late = 0; want = top * race * (1 - clampd(ahead / 1100, -0.1, 0.16)); }
	else if (alone) { late = 0; want = 54 + 14 * std::sin(time * 0.21); }
	else {
		const double spot = Spots[id % 3][0] + 13 * std::sin(time * 0.23 + id * 2.1) + 5 * std::sin(time * 0.61 + id); late = clampd((-10 - ahead) / 25, 0, 1);
		want = std::max(0.0, him.speed + clampd((spot - ahead) * 0.6, -45, 40)); if (him.speed < 4) want = clampd((spot - ahead) * 0.5, 0, 14);
	}
	const Ramp* ramp = nullptr; for (const Ramp& r : ramps()) { const double a = gap(g.d, r.d); if (a > -r.kind.whole * 3 && a < 40 + s.speed * 2.2 && std::abs(line - r.x) < 5) { ramp = &r; break; } }
	if ((Think -= dt) < 0 && s.air <= 0 && (!ramp || gap(g.d, ramp->d) > s.speed * 1.4 + 20)) {
		Think = 0.35; const double to = pick(g, him, alone ? 14 + 13 * std::sin(time * 0.13) : (race > 0 ? g.x : him.x + Spots[id % 3][1]) + 5 * std::sin(time * 0.17 + id * 1.7), others);
		if (to != line && open(g, to, cars)) line = to;
	}
	// To his line with a bit of a weave on it, clear of whoever he rides with, and round any car in the way.
	double to = line + (ramp ? 0 : 1.3 * std::sin(time * 0.9 + id * 2) * clampd(s.speed / 40, 0, 1));
	if (!alone && std::abs(ahead) < 13) { const double off = g.x - him.x; if (std::abs(off) < 4.6) to = him.x + (off != 0 ? sgn(off) : id % 2 ? 1 : -1) * 5.4; }
	if (s.air <= 0 && late <= 0.6) for (const Car& o : cars) {
		if (!o.on) continue;
		const KindInfo& k = kindInfo(o.kind); const double u = gap(g.d, o.d), shut = s.speed - o.dir * o.v, need = k.wide + 2.3, off = g.x - o.x;
		if (u < -k.len - 5 || u > k.len + 9 + std::max(0.0, shut) * 1.5 || (std::abs(to - o.x) > need && std::abs(off) > need)) continue;
		to = o.x + (std::abs(off) > 0.3 ? sgn(off) : line < o.x ? -1 : 1) * (need + 0.4); if (u > 0 && std::abs(off) < k.wide + 0.9) want = std::min(want, std::max(0.0, o.dir * o.v) + std::max(0.0, u - k.len - 4) * 0.6);
	}
	to = clampd(to, 2.2 - Edge, Edge - 2.2); g.pilot = true; g.pull = clampd((to - g.x) / Units * 1.5, -4.2, 4.2);
	// Brings the front up and holds it with the gas and the back brake.
	const double slow = want - s.speed; Plan.left -= dt;
	if (Plan.left <= 0) { Plan.up = !Plan.up && (alone || him.speed > 16) && race <= 0; Plan.left = Plan.up ? dice.between(6, 16) : dice.between(1.2, 5) * (him.up ? 0.5 : 1) * (1 - 0.45 * keen); Plan.tries = 0; }
	if (him.up && race <= 0 && !Plan.up && Plan.left > 2.2 && s.speed > 16) Plan.left = dice.between(0.2, 1.6);
	const double far = ramp ? gap(g.d, ramp->d) : 999; const bool before = ramp && far > -ramp->kind.whole * 3 && far < 30 + s.speed * 1.1; const double rel = (s.rel + s.pitchVel * 0.3) * deg;
	if (s.air > 0) { if (!Plan.flown) { Plan.flown = true; Plan.flip = s.left > 1.7 && dice.roll() < 0.4; } if (Plan.flip && (std::abs(s.flip) > 4.4 || s.left < 0.75)) Plan.flip = 0; c.weight = Plan.flip; }
	else {
		Plan.flown = false;
		if (Plan.up && !before && s.speed > 9) {
			const double off = rel - (s.balance * deg - 3 + clampd(-slow * 0.35, -9, 5)); c.throttle = off < -1 ? 1 : off < 2 ? 0.55 : 0; c.brake = off > 6 ? 0.8 : 0; c.weight = off < -10 ? 1 : off > 4 ? -1 : 0;
			if (s.rel < 0.25 && (Plan.tries += dt) > 3.5) { Plan.up = false; Plan.left = dice.between(3, 6); }
		} else { c.throttle = slow > 0 ? clampd(slow * 0.25, 0.15, 1) : 0; c.brake = slow < -9 ? clampd(-slow * 0.03, 0.2, 0.8) : 0; c.weight = s.rel > 0.08 ? -1 : c.throttle > 0.8 && !before ? -0.35 : 0; if (s.rel > 0.2) c.throttle = std::min(c.throttle, 0.2); }
		if (!g.crashed) s.speed = std::max(0.0, s.speed + clampd(slow, race <= 0 && ahead > 80 ? -30 : -9, 9 + 21 * late) * dt * (s.speed > 4 || slow > 0 ? 0.55 + late * 0.9 : 2.0)); // helped along a little, so that nobody is left behind
	}
	const bool steady = s.air <= 0 && s.rel > rad(12) && s.rel > s.balance * 0.7;
	if (Plan.trick < 0 && steady && (Plan.wait -= dt) < 0 && Plan.left > 2.5) { Plan.trick = static_cast<int>(dice.roll() * 7.999); Plan.hold = std::min(Plan.left - 1, dice.between(2.5, 6)); Plan.held = 0; }
	if (Plan.trick >= 0) { if (!steady || (Plan.held += dt) > Plan.hold) { Plan.trick = -1; Plan.wait = dice.between(1.5, 5); } else c.trick[Plan.trick] = true; }
	return c;
}
Mate::Mate(int id, const Look& l) : game([&l] { Settings s; s.bike = l.bike; s.motor = 3; s.traffic = false; s.calm = true; return s; }()), look(l) { brain.id = id; brain.dice.seed = 1234.0 + id * 777; }
void Mate::join(const Him& him, bool near) { // rides up from out of sight, or waits beside him when he is only setting off
	double at = wrapD(him.d + (near ? Spots[brain.id % 3][0] * 0.8 + 4 : -190 * brain.dice.between(0.55, 0.75))); brain.line = brain.pick(game, him, him.x + Spots[brain.id % 3][1], {}); Spot o;
	for (int i = 0; i < 8; i++) { ground(at, brain.line, o); if (o.h <= 0) break; at = wrapD(at - 25); }
	game.again(at, brain.line, near ? him.speed : him.speed + 22); brain.fresh(); on = true; fell = false; was = at;
}
void Mate::tick(double dt, const Him& him, const std::vector<Car>& cars, const std::vector<Other>& others) {
	if (!on) { if ((lost += dt) > 0.5) { lost = 0; join(him, false); } return; }
	const bool crashed = game.crashed; const Controls c = crashed ? Controls{} : brain.think(dt, game, him, cars, others); game.nitro = brain.race <= 0 && gap(him.d, game.d) < -45 ? 1 : 0; game.tick(dt, c);
	if (crashed && !game.crashed) { if (brain.race > 0 || !brain.alone) { if (brain.race > 0) { game.again(was, 26, 14); brain.line = 26; } else join(him, false); } }
	game.events.clear(); if (!game.crashed) { gone += gap(was, game.d); was = game.d; }
	const double ahead = gap(him.d, game.d); if (brain.race <= 0 && (ahead > 330 || ahead < -264)) join(him, false);
	if (game.crashed || brain.late > 0.6 || (game.ride.S.height - game.ride.Up) * Units > 5) return;
	for (const Car& o : cars) { // into a car: he stops dead and goes down, as anyone would
		const KindInfo& k = kindInfo(o.kind); if (!o.on || std::abs(gap(game.d + 2.2, o.d)) > k.len + 2 || std::abs(game.x - o.x) > k.wide + 0.5) continue;
		game.ride.S.crashed = "Hit a car"; break;
	}
}

// ---------------------------------------------------------------- missions
const char* chapterName(int c) { static const char* const all[] = { "Side jobs", "New in town", "Air time", "Night shift", "Rearbound" }; return all[c]; }
const std::vector<Job>& jobs() {
	const auto lights = [](int count, double by) { std::vector<Gate> g; const double xs[] = { 7, 21, 7, 14, 21, 7, 21, 14 }; for (int i = 0; i < count; i++) g.push_back({ by * (i + 1), xs[i % 8] }); return g; };
	static const std::vector<Job> all{
		{ "s1", "First impression", 1, 1, "wheelie", 5, 1, {}, "Hold a wheelie for 5 seconds", 45, 200, 0, {}, "", 0, 0, false, false, "", { { "Ace", "So you are the new one. Everybody says they can ride." }, { "Ace", "Get the front wheel up and keep it there for five seconds. Then we talk." } }, { "Ace", "Okay. You can balance. Meet the crew." } },
		{ "s2", "Show some knees", 1, 1, "each", 2, 1, { "Knee knocker", "One leg" }, "Knee knocker and One leg on one wheel", 50, 250, 0, {}, "", 0, 0, false, false, "", { { "Jay", "A straight wheelie is nice. Style is better." }, { "Jay", "Knock your knees, then ride on one leg. Hold J, then K, with the front wheel up." } }, { "Jay", "Ha! The people on the beach loved that." } },
		{ "s3", "Through traffic", 1, 0, "moves", 4, 1, { "Close pass", "Inches away" }, "Pass 4 cars really close", 60, 300, 0, {}, "", 0, 0, false, false, "", { { "Rico", "You ride like the road is empty. It is not." }, { "Rico", "Pass four cars close enough to touch. The closer, the more it pays." } }, { "Rico", "I could not look. Good." } },
		{ "s4", "A package for Nova", 1, 1, "gates", 6, 1, {}, "Ride through every light", 44, 400, 65, lights(6, 440), "", 0, 0, false, false, "Jay", { { "Nova", "I am Nova. I build the bikes you lot keep breaking." }, { "Nova", "I need this part up the coast, quick. Follow the lights. Each one you miss costs you three seconds." } }, { "Nova", "Still warm. Come by whenever you want something faster." } },
		{ "s5", "Off the ground", 2, 1, "air", 1.6, 2, {}, "Two jumps of 1.6 seconds", 45, 450, 0, {}, "", 0, 0, false, false, "", { { "Jay", "See the ramps? That is where I learned to fly." }, { "Jay", "Line up with one and give it full gas. Two big jumps." } }, { "Jay", "You came down on your wheels. That is more than I did." } },
		{ "s6", "Upside down", 2, 1, "flips", 1, 1, {}, "Land a flip off a ramp", 50, 550, 0, {}, "", 0, 0, false, false, "", { { "Jay", "Now the big one." }, { "Jay", "Lean back as you leave the ramp, and let go to land it. Commit. Halfway is the only way it hurts." } }, { "Jay", "Did you see that? Somebody tell me they filmed it!" } },
		{ "s7", "Shakedown", 2, 0, "air", 0.8, 4, {}, "Four jumps without falling apart", 70, 650, 100, {}, "", 0, 0, false, false, "", { { "Nova", "New suspension. I have to know if it holds." }, { "Nova", "Take it off every ramp you can find, as fast as you dare." } }, { "Nova", "Not one bolt loose. I am good. You are not bad either." } },
		{ "s8", "Rico's bet", 2, 0, "race", 1, 1, {}, "Beat Rico to the finish", 0, 800, 0, { { 2300, 0 } }, "Rico", 0.86, 0, false, false, "Rico", { { "Rico", "Fast is easy to say. Down to the big tunnel bend, you and me." }, { "Rico", "If I win, you wash my bike for a month." } }, { "Rico", "Fine. I will wash yours." } },
		{ "s9", "Blue lights", 3, 2, "escape", 1, 1, {}, "Lose the police", 45, 900, 0, {}, "", 0, 0, true, false, "", { { "Kane", "Cute little crew. This road is ours after dark." }, { "Kane", "I called some friends for you. The ones with the blue lights." }, { "Ace", "That is Kane. Go, go, go! Get far ahead of them." } }, { "Ace", "You lost them? Kane is not going to like that." } },
		{ "s10", "The long run", 3, 2, "gates", 9, 1, {}, "Every light on the road, before the time runs out", 58, 1000, 78, lights(9, 420), "", 0, 0, false, false, "", { { "Kane", "Lucky. Let us see if you know the road." }, { "Kane", "My crew does this run in seventy-eight seconds." } }, { "Nova", "I had a watch on you. Kane has never been that quick." } },
		{ "s11", "Storm rider", 3, 4, "wheelie", 12, 1, {}, "Hold a wheelie for 12 seconds in the storm", 50, 1100, 0, {}, "", 0, 0, false, false, "", { { "Rico", "Nobody rides in this." }, { "Ace", "Exactly. So nobody will forget it. Twelve seconds, on wet road." } }, { "Rico", "Lightning behind you and everything. Unreal." } },
		{ "s12", "Roxy's rules", 3, 2, "duel", 1, 1, {}, "More time on one wheel than Roxy", 0, 1300, 50, {}, "Roxy", 0, 0, false, false, "Ace", { { "Roxy", "I am Roxy. Kane rides fast. I ride up." }, { "Roxy", "Fifty seconds. Whoever has the front wheel off the ground longest." } }, { "Roxy", "Huh. Maybe I picked the wrong crew." } },
		{ "s13", "Make some noise", 4, 1, "mult", 10, 1, {}, "Build a combo up to x10", 60, 1500, 0, {}, "", 0, 0, false, false, "Roxy", { { "Ace", "Kane wants a last ride. Everybody will be watching." }, { "Ace", "You need to be loud. Mix tricks, swerves and close passes until the combo hits ten." } }, { "Ace", "They heard that at the pier." } },
		{ "s14", "The Rearbound", 4, 0, "clean", 2, 1, {}, "Land two flips on the back wheel", 100, 1800, 0, {}, "", 0, 0, false, false, "Nova", { { "Roxy", "Kane has one trick nobody else does. A flip that lands on one wheel." }, { "Nova", "Keep leaning back a little as you come down. Do it twice so I know it was not luck." } }, { "Nova", "They should name the game after that." } },
		{ "s15", "Kane's road", 4, 3, "race", 1, 1, {}, "Beat Kane to the finish", 0, 2200, 0, { { 3300, 0 } }, "Kane", 0.93, 0, false, false, "", { { "Kane", "No friends, no lights. Just the road." }, { "Kane", "First to the finish keeps it." } }, { "Kane", "Best of two." } },
		{ "s16", "One wheel left", 4, 0, "duel", 1, 1, {}, "More time on one wheel than Kane", 0, 5000, 75, {}, "Kane", 0, 1, false, false, "Kane", { { "Kane", "Sunset. The whole beach is out there." }, { "Ace", "You came here not knowing a soul. Look behind you." }, { "Kane", "Seventy-five seconds. Longest on one wheel takes the road." } }, { "Kane", "It is your road. Need one more in that crew?" } },
		{ "j1", "Ten seconds", 0, 1, "wheelie", 10, 1, {}, "Hold a wheelie for 10 seconds", 30, 200 },
		{ "j2", "Knock knock", 0, 0, "moves", 5, 1, { "Knee knocker" }, "5 knee knockers", 45, 250 },
		{ "j3", "Needle", 0, 1, "moves", 10, 1, { "Close pass", "Inches away" }, "10 close passes", 75, 400 },
		{ "j4", "Slalom", 0, 0, "moves", 8, 1, { "Swerve" }, "8 swerves on one wheel", 40, 350 },
		{ "j5", "Look, no hands", 0, 1, "each", 3, 1, { "No hands", "Lay back", "Hand drag" }, "No hands, Lay back and Hand drag", 60, 500 },
		{ "j6", "Night courier", 0, 2, "gates", 8, 1, {}, "Eight drops down the coast", 50, 600, 70, lights(8, 420) },
		{ "j7", "Flip school", 0, 1, "flips", 3, 1, {}, "Land 3 flips", 90, 700 },
		{ "j8", "Hang time", 0, 0, "air", 2.6, 1, {}, "One jump of 2.6 seconds", 45, 600 },
		{ "j9", "All the way round", 0, 3, "gates", 16, 1, {}, "A whole lap in the wet, through every light", 105, 1200, 135, lights(16, 480) },
		{ "j10", "Getaway", 0, 0, "escape", 1, 1, {}, "Lose the police without crashing", 40, 800, 0, {}, "", 0, 0, true, true },
		{ "j11", "Ace's race", 0, 2, "race", 1, 1, {}, "Beat Ace to the finish", 0, 900, 0, { { 2900, 0 } }, "Ace", 0.9 },
		{ "j12", "Half a minute", 0, 4, "wheelie", 30, 1, {}, "30 seconds on one wheel, in the storm", 75, 1500 },
		{ "j13", "Quarter mile", 0, 1, "far", 400, 1, {}, "A quarter mile on the back wheel", 45, 700 },
		{ "j14", "Payday", 0, 0, "paid", 1500, 1, {}, "One combo worth $1,500", 90, 1500 },
		{ "j15", "Storm run", 0, 4, "gates", 12, 1, {}, "Twelve lights through the storm", 80, 1000, 105, lights(12, 440) },
		{ "j16", "Roxy's race", 0, 1, "race", 1, 1, {}, "Beat Roxy to the finish", 0, 1000, 0, { { 3000, 0 } }, "Roxy", 0.88 },
		{ "j17", "Rico's minute", 0, 0, "duel", 1, 1, {}, "More time on one wheel than Rico", 0, 1100, 60, {}, "Rico", 0, 0.45 },
		{ "j18", "Night flight", 0, 2, "air", 2, 3, {}, "Three jumps of 2 seconds", 90, 900 },
		{ "j19", "Show off", 0, 0, "each", 4, 1, { "Knee knocker", "One leg", "Seat stand", "High chair" }, "Knee knocker, One leg, Seat stand and High chair", 80, 900 },
		{ "j20", "Rush hour", 0, 3, "moves", 20, 1, { "Close pass", "Inches away" }, "20 close passes in the wet", 120, 1200 },
		{ "j21", "Clean getaway", 0, 4, "escape", 1, 1, {}, "Lose the police in the storm without crashing", 50, 1400, 0, {}, "", 0, 0, true, true },
		{ "j22", "Three clean ones", 0, 0, "clean", 3, 1, {}, "Land three flips on the back wheel", 150, 2500 },
	};
	return all;
}
int jobAt(const std::string& id) { for (std::size_t i = 0; i < jobs().size(); i++) if (id == jobs()[i].id) return static_cast<int>(i); return -1; }
std::string third(const Job& j) { const std::string k = j.kind; return k == "race" ? "Win by a clear gap" : k == "duel" ? "Win by 8 seconds" : "Under " + whole(j.par) + " seconds"; }
Run::Run(const Job& j) : job(&j) { need = is("gates") ? static_cast<double>(j.gates.size()) : is("race") || is("duel") || is("escape") ? 1 : is("air") ? j.times : j.need; wait = *j.rival || j.time > 0 ? 3 : 0; }
void Run::finish(bool won, std::string reason) { if (state != On) return; state = won ? Won : Lost; why = std::move(reason); }
void Run::reach(double v) { n = std::max(n, v); if (n >= need) finish(true); }
void Run::tell(const char* what_, const std::string& name, double a, bool b) {
	if (state != On) return;
	const std::string what = what_; const bool mine_ = std::find(job->names.begin(), job->names.end(), name) != job->names.end();
	if (what == "crash") { crashes++; if (job->whole) finish(false, "You crashed"); }
	else if (what == "move") { if (is("moves") && mine_) reach(n + 1); else if (is("each") && mine_) { if (std::find(names.begin(), names.end(), name) == names.end()) names.push_back(name); reach(static_cast<double>(names.size())); } }
	else if (what == "flips") { if (is("flips") || (is("clean") && b)) reach(n + a); }
	else if (what == "air") { if (is("air") && a >= job->need) reach(n + 1); }
	else if (what == "paid") { if (is("paid")) reach(a); }
	else if (what == "police" && is("escape")) { if (name == "busted") finish(false, "Busted"); else reach(1); }
}
void Run::step(double dt, const Now& now) {
	if (state != On) return;
	if (wait > 0) { wait -= dt; return; }
	time += dt;
	if (is("wheelie")) reach(now.wheel); else if (is("paid")) reach(now.cash); else if (is("mult")) reach(now.mult); else if (is("far")) reach(now.run);
	else if (is("gates")) { if (gate < static_cast<int>(job->gates.size()) && now.gone >= job->gates[static_cast<std::size_t>(gate)].ahead) { if (std::abs(now.x - job->gates[static_cast<std::size_t>(gate)].x) > 6) { missed++; time += 3; } gate++; passed = true; } reach(gate); }
	else if (is("race")) { gapped = now.gone - now.rivalGone; const double end = job->gates.back().ahead; if (now.gone >= end) { gate = 1; finish(gapped >= 0 || !now.rival, "You came second"); } else if (now.rival && now.rivalGone >= end) finish(false, std::string(job->rival) + " got there first"); }
	if (is("duel")) { if (now.up) mine += dt; if (now.rivalUp) theirs += dt; if (left() <= 0) finish(mine > theirs, std::string(job->rival) + " stayed up longer"); } else if (job->time > 0 && left() <= 0) finish(false, "Out of time");
}
std::array<bool, 3> Run::stars() const { if (state != Won) return { false, false, false }; const bool well = is("race") ? gapped >= 60 : is("duel") ? mine - theirs >= 8 : time <= job->par; return { true, crashes == 0, well }; }
std::string Run::line() const {
	if (wait > 0) return "Starts in " + whole(std::ceil(wait));
	const std::string of = " / " + whole(need);
	if (is("wheelie")) return "Wheelie " + one(n) + of + "s";
	if (is("gates")) return "Lights " + whole(n) + of;
	if (is("race")) return gapped >= 0 ? "1st" : "2nd";
	if (is("duel")) return "You " + one(mine) + "   " + job->rival + " " + one(theirs);
	if (is("escape")) return "Lose the police";
	if (is("air")) return "Jumps " + whole(n) + of;
	if (is("flips") || is("clean")) return "Flips " + whole(n) + of;
	if (is("mult")) return "Combo x" + whole(n) + " / x" + whole(need);
	if (is("paid")) return "Combo " + dollars(n) + " / " + dollars(need);
	if (is("far")) return whole(n) + of + " m";
	if (is("each")) { std::string t; for (const std::string& k : job->names) if (std::find(names.begin(), names.end(), k) == names.end()) t += (t.empty() ? "" : " + ") + k; return t; }
	return job->names[0] + " " + whole(n) + of;
}
std::array<Task, 3> today(int day) { // the same three as the web game has that day
	static const struct { const char* kind; const char* text; double sizes[3]; bool adds; } pool[] = { { "paid", "Bank $# from combos", { 600, 1000, 1500 }, true }, { "flips", "Land # flips", { 3, 5, 8 }, true }, { "near", "Pass # cars close", { 12, 20, 30 }, true }, { "up", "Ride # seconds on one wheel", { 60, 100, 150 }, true }, { "tricks", "Do # tricks", { 10, 15, 25 }, true },
		{ "long", "Hold one wheelie for # seconds", { 12, 20, 30 }, false }, { "miles", "Ride # miles", { 2, 3, 4 }, true }, { "swerves", "Swerve # times on one wheel", { 10, 15, 25 }, true }, { "spins", "Land # 360s", { 2, 3, 5 }, true }, { "top", "Build a combo to x#", { 8, 11, 15 }, false }, { "jobs", "Finish # missions", { 1, 2, 3 }, true } };
	long long seed = static_cast<long long>(day) * 48271 % 2147483647; if (!seed) seed = 1; std::vector<int> left{ 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 }; std::array<Task, 3> out;
	for (int hard = 0; hard < 3; hard++) {
		seed = seed * 16807 % 2147483647; const auto at = static_cast<std::size_t>(seed % static_cast<long long>(left.size())); const auto& p = pool[left[at]]; left.erase(left.begin() + static_cast<long>(at));
		std::string text = p.text, n = dollars(p.sizes[hard]).substr(1); text.replace(text.find('#'), 1, n); if (n == "1" && text.back() == 's') text.pop_back();
		out[static_cast<std::size_t>(hard)] = { p.kind, text, p.sizes[hard], p.adds, hard == 0 ? 200.0 : hard == 1 ? 350.0 : 600.0 };
	}
	return out;
}

// ---------------------------------------------------------------- the garage
const std::vector<Item>& paints() { static const std::vector<Item> all{ { "white", "White", 0, 0xeceae6, 0 }, { "grey", "Grey", 0, 0x59615f, 0 }, { "red", "Red", 800, 0xc81f27, 0 }, { "volt", "Volt", 2500, 0xc3ea2c, 0 }, { "sky", "Sky", 2500, 0x3f9fe0, 0 }, { "black", "Black", 600, 0x1a1b1d, 0 }, { "orange", "Orange", 1200, 0xf0641e, 0 }, { "purple", "Purple", 1800, 0x6a33c4, 0 }, { "chrome", "Chrome", 9000, 0xdfe3e8, 0 }, { "gold", "Gold", 16000, 0xd9a62e, 0 } }; return all; }
const std::vector<Item>& glows() { static const std::vector<Item> all{ { "none", "None", 0, 0, 0 }, { "ice", "Ice", 900, 0x19d8ff, 0 }, { "lime", "Lime", 900, 0x4cff1a, 0 }, { "flame", "Flame", 1400, 0xff4a10, 0 }, { "violet", "Violet", 1400, 0x8c1aff, 0 }, { "pink", "Pink", 1400, 0xff1a9c, 0 }, { "white", "White", 3000, 0xffffff, 0 } }; return all; }
const std::vector<Item>& smokes() { static const std::vector<Item> all{ { "plain", "Plain", 0, 0xb8b4ae, 0 }, { "blue", "Blue", 1000, 0x3a78ff, 0 }, { "red", "Red", 1000, 0xff3a30, 0 }, { "green", "Green", 1500, 0x3ae060, 0 }, { "purple", "Purple", 1500, 0xa04cff, 0 }, { "gold", "Gold", 4000, 0xffc030, 0 } }; return all; }
const std::vector<Item>& clothes() { static const std::vector<Item> all{ { "own", "Street", 0, 0, 0 }, { "Jay", "Jay's", 0, 0xd9a521, 0 }, { "Rico", "Rico's", 0, 0x2c5fa8, 0 }, { "Ace", "Ace's", 0, 0xc22430, 0 }, { "Roxy", "Roxy's", 0, 0xe0448c, 0 }, { "Nova", "Nova's", 0, 0x1a9c90, 0 }, { "Kane", "Kane's", 0, 0x4a2a7a, 0 }, { "cream", "Cream", 700, 0xe6dcc4, 0 }, { "forest", "Forest", 700, 0x2f5a34, 0 }, { "fire", "Fire", 2200, 0xe8501a, 0 }, { "ice", "Ice", 2200, 0xa8d8f0, 0 } }; return all; }
const std::vector<Item>& fun() { static const std::vector<Item> all{ { "heads", "Big heads", 0, 0, 5 }, { "moon", "Moon gravity", 0, 0, 12 }, { "turbo", "Turbo", 0, 0, 24 } }; return all; }
namespace { std::vector<Item> shades(const char* own, unsigned first, double cost, std::vector<Item> more) { for (Item& i : more) if (i.cost < 0) i.cost = cost; more.insert(more.begin(), Item{ "own", own, 0, first, 0 }); return more; } }
const std::vector<Item>& skins() { static const auto all = shades("His own", 0, 0, { { "", "Ebony", 0, 0x3f2417, 0 }, { "", "Espresso", 0, 0x55301f, 0 }, { "", "Cocoa", 0, 0x7d482b, 0 }, { "", "Bronze", 0, 0xa8683f, 0 }, { "", "Honey", 0, 0xc1855a, 0 }, { "", "Tan", 0, 0xd39c74, 0 }, { "", "Peach", 0, 0xdfac8b, 0 }, { "", "Fair", 0, 0xecc2a5, 0 } }); return all; }
const std::vector<Item>& hairs() { static const std::vector<Item> all{ { "", "Twists", 0, 0, 0 }, { "bald", "Bald", 0, 0, 0 }, { "buzz", "Buzz cut", 0, 0, 0 }, { "flat", "Flat top", 0, 0, 0 }, { "afro", "Afro", 0, 0, 0 }, { "rows", "Braids", 0, 0, 0 }, { "locs", "Locs", 0, 0, 0 }, { "mohawk", "Mohawk", 0, 0, 0 }, { "bun", "Top bun", 0, 0, 0 }, { "pony", "Ponytail", 0, 0, 0 }, { "long", "Long", 0, 0, 0 } }; return all; }
const std::vector<Item>& locks() { static const auto all = shades("Black", 0, 200, { { "", "Brown", 0, 0x4a2814, 0 }, { "", "Auburn", 0, 0x7a2f14, 0 }, { "", "Blond", 0, 0xc89a55, 0 }, { "", "Silver", 0, 0xb9bcc2, 0 }, { "", "Red", -1, 0xd01a1e, 0 }, { "", "Pink", -1, 0xff2a8a, 0 }, { "", "Blue", -1, 0x1f6bff, 0 }, { "", "Purple", -1, 0x7a2be0, 0 }, { "", "Volt", -1, 0xb9e02a, 0 } }); return all; }
const std::vector<Item>& beards() { static const std::vector<Item> all{ { "", "None", 0, 0, 0 }, { "goatee", "Goatee", 0, 0, 0 }, { "full", "Full beard", 0, 0, 0 } }; return all; }
const std::vector<Item>& faces() { static const std::vector<Item> all{ { "", "None", 0, 0, 0 }, { "shades", "Shades", 250, 0, 0 }, { "round", "Round", 400, 0, 0 }, { "wrap", "Speed", 700, 0, 0 }, { "bandana", "Bandana", 300, 0, 0 } }; return all; }
const std::vector<Item>& builds() { static const std::vector<Item> all{ { "", "Regular", 0, 0, 0 }, { "slim", "Slim", 0, 0, 0 }, { "strong", "Strong", 0, 0, 0 }, { "big", "Big", 0, 0, 0 }, { "petite", "Petite", 0, 0, 0 } }; return all; }
const std::vector<Item>& heads() { static const std::vector<Item> all{ { "", "Hair", 0, 0, 0 }, { "beanie", "Beanie", 250, 0, 0 }, { "cap", "Cap", 300, 0, 0 }, { "mask", "Ski mask", 500, 0, 0 }, { "helmet", "Helmet", 1200, 0, 0 }, { "cross", "Motocross", 2500, 0, 0 } }; return all; }
const std::vector<Item>& shells() { static const auto all = shades("White", 0xe9e7e2, 300, { { "", "Black", -1, 0x17181b, 0 }, { "", "Grey", -1, 0x6b6f75, 0 }, { "", "Red", -1, 0xc01a20, 0 }, { "", "Blue", -1, 0x1c56c4, 0 }, { "", "Orange", -1, 0xee6a1a, 0 }, { "", "Volt", 600, 0xc3ea2c, 0 }, { "", "Purple", 600, 0x6a33c4, 0 }, { "", "Pink", 600, 0xe8408f, 0 }, { "", "Gold", 3000, 0xc9962a, 0 } }); return all; }
const std::vector<Item>& legs() { static const auto all = shades("Black", 0, 300, { { "", "Denim", -1, 0x33507f, 0 }, { "", "Grey", -1, 0x8a8d92, 0 }, { "", "Sand", -1, 0xa88f66, 0 }, { "", "White", 500, 0xd6d5d0, 0 } }); return all; }
const std::vector<Item>& shoes() { static const auto all = shades("White", 0, 400, { { "", "Black", -1, 0x141517, 0 }, { "", "Red", -1, 0xc0161e, 0 }, { "", "Blue", -1, 0x1f5fd0, 0 }, { "", "Volt", 700, 0xc3ea2c, 0 } }); return all; }
const std::vector<Item>& gloves() { static const auto all = shades("None", 0, 200, { { "", "Black", -1, 0x141517, 0 }, { "", "White", -1, 0xdcdbd7, 0 }, { "", "Red", -1, 0xb3161c, 0 }, { "", "Volt", 400, 0xb9e02a, 0 } }); return all; }
// skin, hair, its colour, beard, face, build, head, shell, legs, shoes, gloves
const std::vector<Who>& whos() {
	static const std::vector<Who> all{ { "Zay", 0, "", 0, {} }, { "Lena", 0, "", 7, { 6, 9, 1, 0, 0, 4, 0, 0, 1, 0, 0 } }, { "Dre", 0, "", 0, { 2, 3, 0, 1, 0, 2, 0, 0, 2, 0, 0 } }, { "Sky", 0, "", 0, { 8, 10, 3, 0, 0, 1, 0, 0, 0, 0, 0 } }, { "Marco", 600, "", 8, { 5, 2, 0, 2, 1, 3, 0, 0, 3, 0, 0 } }, { "Yuki", 1500, "", 10, { 8, 8, 4, 0, 4, 4, 0, 3, 0, 0, 2 } }, { "Kofi", 1200, "", 9, { 1, 6, 0, 0, 3, 1, 0, 0, 0, 1, 0 } },
		{ "Ace", 0, "Ace", 3, { 0, 5, 0, 1, 0, 2, 0, 0, 0, 2, 1 } }, { "Jay", 0, "Jay", 1, { 7, 0, 3, 0, 2, 1, 0, 0, 3, 1, 0 } }, { "Nova", 0, "Nova", 5, { 4, 4, 8, 0, 3, 4, 0, 0, 0, 4, 0 } }, { "Rico", 0, "Rico", 2, { 5, 3, 0, 1, 0, 0, 0, 0, 1, 0, 1 } }, { "Roxy", 0, "Roxy", 4, { 7, 7, 6, 0, 2, 4, 0, 0, 4, 0, 1 } }, { "Kane", 0, "Kane", 6, { 3, 1, 0, 2, 1, 3, 0, 0, 0, 1, 1 } } };
	return all;
}
double thick(int build, int bone) {
	static const double all[5][4] = { { 1, 1, 1, 1 }, { 0.89, 0.86, 0.88, 0.97 }, { 1.08, 1.2, 1.08, 1 }, { 1.23, 1.18, 1.2, 1.03 }, { 0.84, 0.78, 0.9, 0.95 } }; // body, arms, legs, head
	const int part = bone == Torso ? 0 : bone == Head ? 3 : bone == UpperArmR || bone == ForeArmR || bone == UpperArmL || bone == ForeArmL ? 1 : bone == ThighR || bone == ShinR || bone == ThighL || bone == ShinL ? 2 : -1;
	return part < 0 ? 1 : all[static_cast<std::size_t>(clampd(build, 0, 4))][part];
}
const char* rankName(int level) { static const char* const all[] = { "New in town", "Curb hopper", "Front wheel up", "Street regular", "Lane splitter", "Night rider", "Balance point", "Block famous", "Twelve o'clock", "City legend", "Rearbound" }; return all[static_cast<std::size_t>(clampd(level / 3, 0, 10))]; }
double rankAt(int level) { return 400.0 * level + 150.0 * level * level; }

// ---------------------------------------------------------------- fingers on a screen
void Touch::lay(double wide, bool riding) {
	Riding = riding; std::vector<Pad> was = std::move(pads); pads.clear(); const double r = wide - 0.17;
	if (riding) {
		pads = { { "GAS", r, 0.78, 0.13 }, { "BRAKE", r - 0.27, 0.86, 0.085 }, { "NITRO", r + 0.05, 0.53, 0.07 }, { "SLOW", r - 0.12, 0.56, 0.06 }, { "MENU", wide - 0.08, 0.08, 0.045 }, { "VIEW", wide - 0.2, 0.08, 0.045 }, { "REPLAY", wide - 0.32, 0.08, 0.045 }, { "MORE", r - 0.5, 0.92, 0.05 } };
		static const char* const Names[8] = { "KNEE", "1 LEG", "HANDS", "DRAG", "STAND", "HIGH", "SIDE", "BACK" };
		for (int i = 0; i < 4; i++) pads.push_back({ Names[i + (More ? 4 : 0)], r - 0.3 - (i % 2) * 0.17, 0.64 - (i / 2) * 0.17, 0.068 });
	} else pads = { { "BACK", wide - 0.12, 0.1, 0.06 } };
	if (const double small = std::min(1.0, wide / 1.15); small < 1) for (std::size_t i = 0; i < pads.size(); i++) { Pad& p = pads[i]; const bool top = !riding || (i > 3 && i < 7); p.x = wide - (wide - p.x) * small; p.y = top ? p.y * small + 0.04 : 1 - (1 - p.y) * small; p.r *= small; } // a phone held upright
	for (std::size_t i = 0; i < pads.size() && was.size() == pads.size(); i++) pads[i].down = was[i].down;
}
void Touch::tick(const std::vector<Finger>& now, double wide, bool riding, Controls& c, Keys& k) {
	tapped = false; if (!now.empty()) on = true;
	if (!on) { Riding = riding; return; }
	if (riding != Riding) { Held.clear(); Stick = -1; stick = false; for (const Finger& f : now) Held[f.id] = -2; } // what was down on the page before does not count on this one
	lay(wide, riding); std::map<int, int> held; bool steered = false; for (Pad& p : pads) p.down = false; const auto is = [](const Pad& p, const char* n) { return std::string(p.name) == n; };
	for (const Finger& f : now) {
		const auto old = Held.find(f.id); const bool fresh = old == Held.end(); int at = fresh ? -1 : old->second;
		if (at != -2 && !(f.id == Stick && !fresh)) { double best = 1.25; at = -1; for (std::size_t i = 0; i < pads.size(); i++) { const double far = std::hypot(f.x - pads[i].x, f.y - pads[i].y) / pads[i].r; if (far < best) { best = far; at = static_cast<int>(i); } } } // a thumb may slide from one button to the next
		if (fresh && at < 0) { if (riding && f.x < wide * 0.45 && Stick < 0) { Stick = f.id; sx = f.x; sy = f.y; } tapped = true; tx = f.x; ty = f.y; }
		if (f.id == Stick) { steered = true; const double dx = (f.x - sx) / 0.13, dy = (f.y - sy) / 0.13, l = std::max(1.0, std::hypot(dx, dy)); kx = dx / l; ky = dy / l; if (l > 1.5) { sx += dx * 0.13 * (1 - 1.5 / l); sy += dy * 0.13 * (1 - 1.5 / l); } }
		if (at >= 0) {
			Pad& p = pads[static_cast<std::size_t>(at)]; p.down = true; const bool hit = fresh || old->second != at;
			if (!riding) k.back |= hit; else if (at >= 8) c.trick[at - 8 + (More ? 4 : 0)] = true; else if (is(p, "GAS")) c.throttle = 1; else if (is(p, "BRAKE")) c.brake = 1; else if (is(p, "NITRO")) { k.nitro = true; c.throttle = 1; } else if (is(p, "SLOW")) k.slow = true;
			else if (hit && is(p, "MENU")) k.menu = true; else if (hit && is(p, "REPLAY")) k.replay = true; else if (hit && is(p, "VIEW")) k.view = true; else if (hit && is(p, "MORE")) { More = !More; }
		}
		held[f.id] = at;
	}
	Held = std::move(held); stick = steered; if (!steered) { Stick = -1; kx = ky = 0; }
	const auto soft = [](double v) { const double a = std::abs(v); return a < 0.12 ? 0 : sgn(v) * (a - 0.12) / 0.88; }; if (riding && stick) { c.steer = clampd(c.steer + soft(kx), -1, 1); c.weight = clampd(c.weight + soft(ky), -1, 1); } // pulled back, the front comes up
}
double motorCost(int m) { static const double all[4] = { 0, 0, 6000, 20000 }; return all[m]; }

// ---------------------------------------------------------------- the sky
const char* const SkyName[5] = { "Sunset", "Day", "Night", "After rain", "Storm" };
void Sky::choose(int p, bool now) {
	static const double set[5][3] = { { 17.4, 0, 0 }, { 12.5, 0, 0 }, { 22.5, 0.15, 0 }, { 16.9, 1, 0 }, { 17.1, 1, 1 } };
	preset = p; Goal = set[p][0]; GoalWet = set[p][1]; GoalRain = set[p][2]; storm = p == 4; Going = !now; if (now) { hour = Goal; wet = GoalWet; rain = GoalRain; }
}
void Sky::tick(double dt, Dice& dice, std::vector<Event>& events) {
	if (Going) { double to = Goal - hour; if (to < -12) to += 24; if (to > 12) to -= 24; const double step = std::min(std::abs(to), dt * 2.2); hour += sgn(to) * step; if (step >= std::abs(to) - 1e-9) Going = false; }
	else if (moves) hour += dt * 24 / 960; // a day in sixteen minutes
	hour = std::fmod(hour + 24, 24); rain += clampd(GoalRain - rain, -dt * 0.25, dt * 0.25); wet += clampd(GoalWet - wet, -dt * 0.06, dt * 0.15);
	flash *= std::exp(-9 * dt);
	if (storm && rain > 0.8) { if ((Next -= dt) < 0) { Next = dice.between(5, 14); flash = 1; Thunder = dice.between(0.6, 2.6); } } if (Thunder > 0 && (Thunder -= dt) <= 0) events.push_back({ Happened::Thunder, {}, dice.between(0.5, 1) });
	const double up = 52 * std::sin((hour - 6) / 12 * Tau / 2); const bool day = up > -4; const double over = soft(-3, 14, up), moon = soft(-4, -14, up);
	high = day ? std::max(up, 0.6) : clampd(-up * 0.6 + 4, 6, 40); bearing = day ? clampd(17 + (17.4 - hour) * 8, -60, 80) : 0; // one lamp for the sun and the moon; it is out while they change places
	const double cloud = 1 - 0.55 * rain; sun = (day ? 0.4 * soft(-4, 0, up) + 9.6 * soft(-1, 16, up) : 0.35 * moon) * cloud; warm = day ? Vec{ 1, mix(0.5, 0.97, soft(0, 26, up)), mix(0.22, 0.92, soft(0, 30, up)) } : Vec{ 0.72, 0.82, 1 };
	dark = clampd(1 - over * 0.72 - soft(12, 30, up) * 0.4 + rain * 0.35, 0, 1); fog = 0.004 + 0.009 * (1 - soft(8, 40, up)) + 0.016 * rain + 0.006 * wet; bias = mix(-0.9, 0.3, soft(-12, 6, up)) - 0.3 * rain;
}

// ---------------------------------------------------------------- sparks, smoke, dust, spray, rain and tyre marks
Dust::Dust() { for (int k = 0; k < GrainKinds; k++) grains[k].resize(static_cast<std::size_t>(Most[k])); marks.resize(Marks); dice.seed = 99; }
void Dust::add(const Grain& g) { grains[g.kind][static_cast<std::size_t>(Next[g.kind])] = g; Next[g.kind] = (Next[g.kind] + 1) % Most[g.kind]; }
void Dust::puff(const Vec& at, const Vec& v, double size, double life, float r, float g, float b, float a) { Grain p; p.kind = Puff; p.at = at; p.v = v; p.size = size; p.life = life; p.grow = size * 2.4; p.drag = 2.2; p.fall = -1.2; p.r = r; p.g = g; p.b = b; p.a = a; add(p); }
void Dust::burst(const Vec& at, int count, float r, float g, float b, double speed) { for (int i = 0; i < count; i++) { Grain p; p.at = at; p.v = Vec{ dice.between(-1, 1), dice.between(-0.2, 1.2), dice.between(-1, 1) }.unit() * (speed * dice.between(0.4, 1)); p.life = dice.between(0.25, 0.7); p.size = 0.05; p.drag = 1.5; p.fall = 22; p.r = r; p.g = g; p.b = b; add(p); } }
void Dust::crash(const Vec& at, const Vec& v) { burst(at, 70, 9, 4.2f, 1.1f, 30); for (int i = 0; i < 16; i++) puff(at + Vec{ dice.between(-2, 2), dice.between(0, 1), dice.between(-2, 2) }, v * 0.25 + Vec{ dice.between(-5, 5), dice.between(1, 5), dice.between(-5, 5) }, dice.between(0.7, 1.5), dice.between(0.7, 1.6), 0.42f, 0.38f, 0.33f, 0.4f); }
void Dust::tick(double dt) {
	for (auto& all : grains) for (Grain& g : all) {
		if (g.life <= 0) continue;
		if ((g.age += dt) > g.life) { g.life = 0; continue; }
		g.v = g.v * std::exp(-g.drag * dt); g.v.y -= g.fall * dt; g.at += g.v * dt; g.size += g.grow * dt; if (g.kind == Streak && g.at.y < 0.05) { g.at.y = 0.05; g.v.y = std::abs(g.v.y) * 0.4; g.v = g.v * 0.7; }
	}
}
void Dust::ride(const RideGame& g, double dt, double wet, unsigned smoke, bool him) {
	const RideState& s = g.ride.S; const double yaw = placeAt(g.d).yaw - g.heading; const Vec go{ -std::sin(yaw), 0, -std::cos(yaw) }, v = go * s.speed, foot = g.rearAt.at + Vec{ 0, 0.12 - g.ride.P.wheelRadius * Units, 0 }; const double fewer = him ? 1 : 0.4;
	const auto many = [&](int i, double rate) { Owed[i] += rate * dt * fewer; int n = 0; while (Owed[i] >= 1) { Owed[i] -= 1; n++; } return std::min(n, 12); };
	const auto wild = [this](double k) { return Vec{ dice.between(-k, k), dice.between(-k, k), dice.between(-k, k) }; };
	const auto spark = [&](const Vec& at, const Vec& speed) { Grain p; p.at = at; p.v = speed; p.life = dice.between(0.15, 0.55); p.size = 0.045; p.drag = 1; p.fall = 26; p.r = 10; p.g = static_cast<float>(dice.between(3, 6)); p.b = 1.1f; add(p); };
	if (g.crashed) { if (g.bikeAt.at.y < 1.6) for (int n = many(0, 30); n--;) spark(g.bikeAt.point({ dice.between(-1, 1), 0, -2 }), wild(12) + Vec{ 0, 9, 0 }); return; }
	if (s.scraping && s.speed > 3 && g.fender > 0) { const Vec at = g.fenderAt.point({ 0, 0, 1.15 }); for (int n = many(0, 90 + s.speed * 2.2); n--;) spark({ at.x, 0.1, at.z }, v * dice.between(0.3, 0.85) + wild(5) + Vec{ 0, dice.between(1, 7), 0 }); }
	if (g.input.palm > 0) { const Vec at = g.riderAt.point(g.rider.bone[g.rider.bone[HandR].at.y < g.rider.bone[HandL].at.y ? HandR : HandL].at); for (int n = many(1, 26); n--;) puff({ at.x, 0.15, at.z }, v * 0.35 + wild(1.5), 0.18, 0.5, 0.5f, 0.48f, 0.45f, 0.22f); }
	const double slide = s.air > 0 || s.speed < 4 ? 0 : std::max(s.slide, clampd(s.slip - 0.25, 0, 1)) * (1 - wet * 0.8); const float r = static_cast<float>((smoke >> 16 & 255) / 255.0), gg = static_cast<float>((smoke >> 8 & 255) / 255.0), b = static_cast<float>((smoke & 255) / 255.0);
	if (slide > 0.12) { for (int n = many(2, 46 * slide); n--;) puff(foot + wild(0.2), v * 0.3 + wild(2) + Vec{ 0, 2, 0 }, 0.5, dice.between(0.7, 1.6), r, gg, b, 0.36f); }
	if (s.air <= 0 && std::abs(g.x) > 27.6 && s.speed > 12) for (int n = many(3, s.speed * 0.45); n--;) puff(foot, v * 0.35 + wild(2.5) + Vec{ 0, 2.5, 0 }, 0.4, dice.between(0.5, 1.1), 0.42f, 0.34f, 0.25f, 0.3f);
	if (wet > 0.3 && s.air <= 0 && s.speed > 14) for (int n = many(4, wet * s.speed * 0.9); n--;) puff(foot, v * 0.45 + wild(3) + Vec{ 0, 6, 0 }, 0.22, dice.between(0.25, 0.6), 0.7f, 0.75f, 0.8f, 0.26f);
	if (g.boosting()) for (int n = many(5, 170); n--;) { Grain p; p.at = g.bikeAt.point({ 0, 0.5, 0.9 }) + wild(0.12); p.v = v + go * -26.0 + wild(2.5); p.life = dice.between(0.08, 0.2); p.size = 0.11; p.r = 1.2f; p.g = 3.4f; p.b = 11; add(p); }
	if (him) { const bool on = s.air <= 0 && (slide > 0.3 || (g.input.brake > 0.7 && s.skid > 0.2 && s.speed > 8)); if (on && (foot - LastMark).length() > 0.55) { marks[static_cast<std::size_t>(laid++ % Marks)] = { { foot.x, 0.03 + s.height * 0, foot.z }, yaw, 0.34, clampd(slide + 0.3, 0.3, 0.8) }; LastMark = foot; } }
}
Grain Dust::drop(int i, const Vec& eye, double clock, double rain) { // each falls again and again through a box that goes with the camera
	Grain g; const double k = i * 0.61803398875, a = std::fmod(k, 1.0), b = std::fmod(k * 7.31 + 0.17, 1.0), c = std::fmod(k * 3.77 + 0.41, 1.0), wide = 44, tall = 26; const auto wrap = [](double v, double box) { return v - box * std::floor(v / box); };
	const Vec fall{ 5, -62, 3 }; g.at = { eye.x - wide / 2 + wrap(a * wide + fall.x * clock - eye.x + wide / 2, wide), eye.y - tall / 2 + wrap(b * tall + fall.y * clock - eye.y + tall / 2, tall), eye.z - wide / 2 + wrap(c * wide + fall.z * clock - eye.z + wide / 2, wide) };
	g.v = fall; g.life = i < Drops * rain ? 1 : 0; g.size = 0.022; g.r = 0.5f; g.g = 0.56f; g.b = 0.62f; g.a = 0.4f; return g;
}

// ---------------------------------------------------------------- the replay
namespace {
Quat turned(const Quat& a, const Quat& b, double k) { const double s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1; return Quat{ mix(a.x, b.x * s, k), mix(a.y, b.y * s, k), mix(a.z, b.z * s, k), mix(a.w, b.w * s, k) }.unit(); }
Vec moved(const Vec& a, const Vec& b, double k) { return a + (b - a) * k; }
Frame shifted(const Frame& a, const Frame& b, double k) { return (a.at - b.at).length() > 30 ? b : Frame{ moved(a.at, b.at, k), turned(a.turn, b.turn, k) }; }
Figure posed(const Figure& a, const Figure& b, double k) { Figure f = b; if (!a.on || !b.on) return f; for (int i = 0; i < 5; i++) f.part[i] = shifted(a.part[i], b.part[i], k); f.riderAt = shifted(a.riderAt, b.riderAt, k); for (int i = 0; i < Bones; i++) f.pose.bone[i] = shifted(a.pose.bone[i], b.pose.bone[i], k); return f; }
}
Scene between(const Scene& a, const Scene& b, double k) {
	Scene s = b; s.him = posed(a.him, b.him, k); for (int i = 0; i < MostMates; i++) s.mate[i] = posed(a.mate[i], b.mate[i], k);
	for (std::size_t i = 0; i < s.car.size(); i++) if (a.car[i].on && b.car[i].on) { s.car[i].at = shifted(a.car[i].at, b.car[i].at, k); s.car[i].tail = shifted(a.car[i].tail, b.car[i].tail, k); }
	return s;
}
void Tape::record(double dt, const Scene& s) { for (Owed += dt; Owed >= 1 / Rate; Owed -= 1 / Rate) { if (Owed < 2 / Rate) shots.push_back(s); if (shots.size() > static_cast<std::size_t>(Rate * Long)) shots.pop_front(); } }
Scene Tape::play(double dt) {
	if (shots.empty()) return {};
	if (!still) at += dt * pace; if (at > length()) { at = 0; Set = -1; }
	at = clampd(at, 0, length());
	const double f = at * Rate; const auto i = std::min(static_cast<std::size_t>(f), shots.size() - 1), j = std::min(i + 1, shots.size() - 1); Scene s = between(shots[i], shots[j], f - static_cast<double>(i));
	if (automatic && !still && (Cut += dt) > 3.4) { Cut = 0; angle = (angle + 1) % Angles; }
	const Vec he = s.him.riderAt.point(s.him.pose.bone[Torso].at), bike = s.him.part[0].at; const auto later = std::min(j + 12, shots.size() - 1); Vec go = shots[later].him.part[0].at - bike; go.y = 0; if (go.length() < 0.5) go = s.him.part[0].turn.turn({ 0, 0, -1 }); go.y = 0; go = go.unit(); const Vec side{ -go.z, 0, go.x };
	if (angle == 1 || angle == 3) { // from the roadside, and moving on when he has gone by
		if (Set != angle || (Post - he).length() > 75) { Set = angle; Post = he + go * 34.0 + side * (angle == 1 ? 7.0 : -8.0); Post.y = angle == 1 ? 1.4 : 7; }
		s.eye = { Post, he, 0, clampd(2 * std::atan(5.5 / std::max(4.0, (he - Post).length())) * 360 / Tau, 14, 62) };
	} else {
		Set = -1; const double t = at * 0.5; const Vec from = angle == 0 ? go * -8.5 + side * 4.5 + Vec{ 0, 1.2, 0 } : angle == 2 ? go * (11 * std::cos(t)) + side * (11 * std::sin(t)) + Vec{ 0, 3.4, 0 } : go * 9.5 + side * -3.2 + Vec{ 0, 0.8, 0 };
		Vec at_ = he + from; at_.y = std::max(1.1, at_.y - (angle == 2 ? 0.0 : 1.6)); s.eye = { at_, he, angle == 0 ? 0.07 : 0, angle == 2 ? 48.0 : 44.0 };
	}
	return s;
}
} // namespace rb
