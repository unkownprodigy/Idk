// Plays everything round the ride by script: the crew, every mission, the police, the menus, the shop, the sky, sparks and the replay. See run.sh.
#include "RideMore.h"
#include <cstdio>
using namespace rb;
static int bad = 0; static void must(bool ok, const std::string& what) { if (!ok && bad++ < 25) printf("WRONG: %s\n", what.c_str()); }
static bool sound(const Vec& v) { return std::isfinite(v.x) && std::isfinite(v.y) && std::isfinite(v.z); }
static void whole(const Scene& s, const char* when) {
	const auto one = [&](const Figure& f) { if (!f.on) return; for (const Frame& p : f.part) must(sound(p.at) && std::abs(p.turn.x * p.turn.x + p.turn.y * p.turn.y + p.turn.z * p.turn.z + p.turn.w * p.turn.w - 1) < 1e-3, std::string("a bike, ") + when); for (const Frame& b : f.pose.bone) must(sound(b.at) && b.at.length() < 14, std::string("a rider, ") + when + " " + std::to_string(b.at.length()) + " " + f.look.name + " " + std::to_string(f.riderAt.at.y)); };
	one(s.him); for (const Figure& m : s.mate) one(m); must(sound(s.eye.at) && sound(s.eye.to) && s.eye.at.y > 0.2 && s.eye.fov > 8 && s.eye.fov < 125 && (s.eye.to - s.eye.at).length() > 0.5, std::string("the camera, ") + when + " " + std::to_string(s.eye.at.y) + " " + std::to_string(s.eye.fov) + " " + std::to_string((s.eye.to - s.eye.at).length()));
}
static World fresh() { return World({}, 20261226); }
struct Bot { // rides a job as a person would, more or less
	Brain brain; std::string kind; double t = 0;
	Controls go(double dt, World& w) {
		t += dt; brain.alone = true; brain.top = w.game.motor().top; Controls c = brain.think(dt, w.game, {}, w.game.cars, {}); const RideState& s = w.game.ride.S; const double pull = w.game.pull; c.steer = clampd(pull * 0.35, -1, 1);
		const Run* r = w.run.get(); if (!r) return c;
		double x = w.game.x < 0 ? 7 : w.game.x > 24 ? 21 : 14; bool flat = false;
		if (const Gate* g = w.nextGate()) { x = kind == "race" ? 14 : g->x; flat = true; } if (kind == "escape") flat = true;
		if (kind == "air" || kind == "flips" || kind == "clean") { flat = true; double close = 1e9; for (const Ramp& ra : ramps()) { const double a = gap(w.game.d, ra.d); if (a > 0 && a < close && (kind == "air" || ra.kind.flat <= 0)) { close = a; x = ra.x; } } }
		if (kind == "moves" || kind == "each") { static const std::map<std::string, int> Which{ { "Knee knocker", 0 }, { "One leg", 1 }, { "No hands", 2 }, { "Hand drag", 3 }, { "Seat stand", 4 }, { "High chair", 5 }, { "Lay back", 7 } }; for (bool& b : c.trick) b = false; const std::string now = kind == "each" ? r->line() : r->job->names.empty() ? "" : r->job->names[0]; for (const auto& [n, i] : Which) if (now.find(n) != std::string::npos && std::fmod(t, 2.6) < 1.9) c.trick[i] = true; }
		if (flat) { c = {}; for (const Car& o : w.game.cars) { const double a = gap(w.game.d, o.d); if (o.on && a > 0 && a < 20 + (s.speed - o.dir * o.v) * 1.1 && std::abs(o.x - w.game.x) < 5) x = o.x > 13 ? x < o.x ? o.x - 7 : o.x + 6.5 : o.x + 7; } c.throttle = 1; c.weight = s.air > 0 ? 0 : -0.6; c.steer = clampd((x - w.game.x) * 0.16 - w.game.heading * 3, -1, 1);
			if (s.air > 0 && kind != "air") { c.weight = std::abs(s.flip) < 5.1 && s.left > 0.45 ? 1 : 0; } }
		return c;
	}
};
int main() {
	{ // the same three things to do as the web game has
		const auto a = today(20261226), b = today(20270101), c = today(20270214); must(a[0].kind == "swerves" && a[1].text == "Pass 20 cars close" && a[2].text == "Do 25 tricks", "today 1"); must(b[0].text == "Hold one wheelie for 12 seconds" && b[2].text == "Bank $1,500 from combos", "today 2"); must(c[0].text == "Land 2 360s" && c[1].cash == 350 && c[2].text == "Finish 3 missions", "today 3");
	}
	{ // riding with the crew, five minutes
		World w = fresh(); double up = 0, near = 0, n = 0, coin = 0; int falls = 0; Bot bot; bot.brain.id = 5; std::map<std::string, int> seen; w.go("main"); must(w.at == World::At::Title && w.rows.size() > 6, "the title"); w.ride(); must(w.at == World::At::Riding, "off he goes");
		for (int i = 0; i < 60 * 300; i++) {
			Keys k; k.nitro = i / 600 % 3 == 1; k.slow = i / 600 % 7 == 5; if (i % 7200 == 7199) k.sky = true; const double was = w.flow; w.tick(1.0 / 60, bot.go(1.0 / 60, w), k); must(w.flow >= 0 && w.flow <= 1 && std::abs(w.flow - was) < 0.5, "the bar"); if (i % 5 == 0) whole(w.scene, "riding");
			for (const auto& m : w.mates) if (m->on) { n++; near += std::abs(gap(w.game.d, m->game.d)) < 90; up += m->lifted(); must(std::abs(m->game.x) <= Edge + 0.01, "a friend off the road"); if (m->game.crashed && !m->fell) falls++; m->fell = m->game.crashed; }
			for (const Event& e : w.events) { if (e.what == Happened::Coin) coin++; seen[std::to_string(static_cast<int>(e.what))]++; } w.events.clear();
		}
		printf("Crew: on one wheel %.0f%% of the time, close by %.0f%%, %d falls among three in five minutes. %g coins, $%.0f, best %.1fs, %d bits of tape\n", up / n * 100, near / n * 100, falls, coin, w.game.cash, w.game.best, static_cast<int>(w.tape.shots.size()));
		must(up / n > 0.25, "the crew hardly wheelies"); must(near / n > 0.6, "the crew gets lost"); must(falls < 25, "the crew keeps falling"); must(coin > 20, "coins"); must(w.kept["cash"] > 0, "money kept");
		Keys k; k.replay = true; w.tick(1.0 / 60, {}, k); must(w.at == World::At::Replay, "replay"); for (int i = 0; i < 1200; i++) { Keys q; q.ok = i % 400 == 200; q.up = i % 190 == 100; q.left = i % 300 == 10; w.tick(1.0 / 60, {}, q); whole(w.scene, "replay"); must(w.scene.him.on, "nobody in the replay"); } w.tick(1.0 / 60, {}, k); must(w.at == World::At::Riding, "back from the replay");
		Keys p; p.photo = true; w.tick(1.0 / 60, {}, p); must(w.at == World::At::Photo, "photo"); const Vec there = w.game.bikeAt.at; for (int i = 0; i < 300; i++) { Keys q; q.turn = 1; q.tilt = i < 150 ? 1 : -1; q.zoom = i < 150 ? -1 : 1; w.tick(1.0 / 60, {}, q); whole(w.scene, "photo"); } must((w.game.bikeAt.at - there).length() < 1e-9, "he moved in the photo"); w.tick(1.0 / 60, {}, p); must(w.at == World::At::Riding, "back from the photo");
	}
	int won = 0; std::string lost; // every mission, by the bot
	for (int j = 0; j < static_cast<int>(jobs().size()); j++) {
		bool done = false; std::string why;
		for (int go = 0; go < 3 && !done; go++) {
			World w = fresh(); w.game.set.motor = 3; w.set("motor.0", 3); Bot bot; bot.kind = jobs()[static_cast<std::size_t>(j)].kind; bot.brain.dice.seed = 77 + go * 31 + j; for (int i = 0; i < go * 40; i++) w.tick(1.0 / 60, {}, {}); w.begin(j); must(w.run && w.at == World::At::Riding, "a mission begins"); int i = 0;
			for (; i < 60 * 130 && w.run; i++) { w.tick(1.0 / 60, bot.go(1.0 / 60, w), [&] { Keys k; k.nitro = bot.kind == "race"; return k; }()); if (w.run && w.run->state == Run::On) must(!w.run->line().empty() || std::string(w.run->job->kind) == "each", "what to do"); if (i % 9 == 0) whole(w.scene, "mission"); }
			if (!w.run) { must(w.at == World::At::Menu && w.page == "result" && w.rows.size() > 2 && !w.talk.empty(), "the result page"); done = w.stars() > 0; why = done ? "" : w.talk[0]; if (done) { must(w.game.cash >= jobs()[static_cast<std::size_t>(j)].cash, "paid for it"); w.tick(1.0 / 60, {}, [] { Keys k; k.back = true; return k; }()); } } else why = "still riding";
		}
		won += done; if (!done) lost += std::string(jobs()[static_cast<std::size_t>(j)].id) + " (" + why + ") ";
	}
	printf("Missions the bot can do: %d of %d. Not: %s\n", won, static_cast<int>(jobs().size()), lost.c_str()); must(won >= 20, "missions");
	{ // the run itself
		const auto& all = jobs(); Run r(all[static_cast<std::size_t>(jobAt("s4"))]); Now now; for (int i = 0; i < 200; i++) r.step(0.02, now); must(r.time > 0.9 && r.time < 1.1, "the start waits three seconds"); now.gone = 445; now.x = 7; r.step(0.02, now); must(r.gate == 1 && !r.missed, "a light"); now.gone = 890; now.x = -10; const double t = r.time; r.step(0.02, now); must(r.gate == 2 && r.missed == 1 && r.time > t + 2.9, "a light missed");
		Run e(all[static_cast<std::size_t>(jobAt("s2"))]); e.tell("move", "One leg"); e.tell("move", "One leg"); must(e.state == Run::On && e.line() == "Knee knocker", "the same twice"); e.tell("crash"); e.tell("move", "Knee knocker"); must(e.state == Run::Won && !e.stars()[1] && e.stars()[2], "both, with a crash"); Run g(all[static_cast<std::size_t>(jobAt("j10"))]); g.tell("crash"); must(g.state == Run::Lost, "no crashing");
	}
	for (const char* id : { "s13", "j12", "j13" }) { // what the bot is not good enough for can still be done
		Run r(jobs()[static_cast<std::size_t>(jobAt(id))]); Now now; for (int i = 0; i < 60 * 44 && r.state == Run::On; i++) { now.up = true; now.wheel += 1.0 / 60; now.run += 14.0 / 60; now.mult = std::min(12, 1 + i / 180); r.step(1.0 / 60, now); } must(r.state == Run::Won, std::string("cannot be done: ") + id);
	}
	{ // the police: caught standing still, away at full speed
		World w = fresh(); w.ride(); w.game.cash = 1000; w.game.chaseNow(); bool busted = false; for (int i = 0; i < 60 * 40 && !busted; i++) { Controls c; c.brake = 1; w.tick(1.0 / 60, c, {}); for (const Event& e : w.events) busted |= e.what == Happened::Busted; w.events.clear(); } must(busted && w.game.cash >= 890 && w.game.cash < 960 && !w.game.chased(), "busted");
		int free = 0, spotted = 0; for (int go = 0; go < 6; go++) { World v = fresh(); v.set("motor.0", 3); v.begin(jobAt("s9")); Bot b; b.kind = "escape"; bool out = false; for (int i = 0; i < 60 * 110 && !out && v.run; i++) { Keys k; k.nitro = true; for (int q = 0; q < go && i == 0; q++) v.tick(0.02, {}, {}); v.tick(1.0 / 60, b.go(1.0 / 60, v), k); for (const Event& e : v.events) { out |= e.what == Happened::Escaped || e.what == Happened::Wrecked; spotted += e.what == Happened::Spotted; } v.events.clear(); } free += out; } printf("Got away from the police %d times of 6; %d cars came\n", free, spotted); must(free >= 2, "nobody ever gets away");
	}
	{ // any key at any time, for ten minutes; and the shop never gives credit
		Dice dice; std::map<std::string, int> all; for (int go = 0; go < 6; go++) { World w = fresh(); w.game.cash = go * 9000; std::map<std::string, int> pages; if (go % 2) w.go("garage"); const std::map<std::string, std::string> doors{ { "bikes", "motor" }, { "paint", "glow" }, { "glow", "smoke" }, { "smoke", "clothes" }, { "clothes", "legs" }, { "legs", "shoes" }, { "shoes", "gloves" }, { "gloves", "head" }, { "head", "shell" }, { "shell", "hair" }, { "hair", "locks" }, { "locks", "face" }, { "face", "who" }, { "who", "skin" }, { "skin", "fun" }, { "garage", "rider" }, { "rider", "clothes" }, { "fun", "me" } }; Bot b; for (int i = 0; i < 6000; i++) { Keys k; const int key = static_cast<int>(dice.roll() * 44); k.up = key == 0; k.down = key < 5 && key > 0; k.left = key == 5; k.right = key == 6; k.ok = key > 6 && key < 12; k.back = key == 12; k.menu = key == 13; k.replay = key == 14; k.photo = key == 15; k.sky = key == 16; w.tick(1.0 / 60, w.at == World::At::Riding ? b.go(1.0 / 60, w) : Controls{}, k); w.events.clear(); if (i % 400 == 399 && doors.count(w.page)) w.go(doors.at(w.page)); must(w.game.cash >= 0, "money below nothing"); must(w.row >= 0 && w.row < static_cast<int>(w.rows.size()) && !w.rows[static_cast<std::size_t>(w.row)].head, "the row on page " + w.page); pages[w.page]++; if (i % 7 == 0) whole(w.scene, "any key"); } for (const auto& [name, count] : pages) all[name] += count; if (go == 5) { pages = all; printf("Pages seen: "); for (const auto& [n, c] : pages) printf("%s %d, ", n.c_str(), c); printf("\n"); must(pages.size() >= 11, "pages not reached"); } World again(w.kept, 20261227); must(std::abs(again.game.cash - w.kept["cash"]) < 1e-6 && again.game.set.bike == static_cast<int>(w.get("bike")), "saved and read again"); }
	}
	{ // fingers: the stick, the buttons, sliding between them, and nothing left held down
		for (const double wide : { 0.5, 1.333, 1.78, 2.16 }) { Touch f; Controls c; Keys k; f.tick({}, wide, true, c, k); must(!f.on, "no fingers, no buttons"); f.tick({ { 1, 0.2, 0.7 } }, wide, true, c, k); must(f.on && f.stick && c.steer == 0, "the stick begins where the thumb lands"); c = {}; k = {}; f.tick({ { 1, 0.33, 0.7 }, { 2, f.pads[0].x, f.pads[0].y } }, wide, true, c, k); must(c.steer > 0.9 && c.throttle == 1 && std::abs(c.weight) < 0.1, "steer and gas"); c = {}; f.tick({ { 1, 0.2, 0.83 }, { 2, f.pads[2].x, f.pads[2].y } }, wide, true, c, k); must(c.weight > 0.9 && k.nitro && c.throttle == 1, "lean back, thumb slid to nitro");
			const Pad menu = f.pads[4], more = f.pads[7]; k = {}; f.tick({ { 3, menu.x, menu.y } }, wide, true, c, k); must(k.menu, "menu"); k = {}; f.tick({ { 3, menu.x, menu.y } }, wide, true, c, k); must(!k.menu && !f.stick, "menu only once"); f.tick({ { 3, menu.x, menu.y } }, wide, false, c, k); must(!k.back && !f.tapped, "the same finger does nothing on the next page"); f.tick({}, wide, false, c, k); f.tick({ { 4, 0.4, 0.5 } }, wide, false, c, k); must(f.tapped && f.tx == 0.4, "a tap on a row"); f.tick({}, wide, true, c, k);
			c = {}; f.tick({ { 5, f.pads[9].x, f.pads[9].y } }, wide, true, c, k); must(c.trick[1], "a trick"); f.tick({}, wide, true, c, k); f.tick({ { 5, more.x, more.y } }, wide, true, c, k); f.tick({}, wide, true, c, k); c = {}; f.tick({ { 6, f.pads[9].x, f.pads[9].y } }, wide, true, c, k); must(c.trick[5] && !c.trick[1], "the other four tricks");
			for (std::size_t a = 0; a < f.pads.size(); a++) { const Pad& p = f.pads[a]; must(p.x + p.r <= wide + 0.03 && p.y + p.r <= 1.01 && p.y - p.r >= 0 && p.x > wide * 0.15, std::string("off the screen: ") + p.name); for (std::size_t b = a + 1; b < f.pads.size(); b++) must(std::hypot(p.x - f.pads[b].x, p.y - f.pads[b].y) > (p.r + f.pads[b].r) * 0.98, std::string("on top of each other: ") + p.name + " " + f.pads[b].name); } }
		World w = fresh(); w.press(0); must(w.at == World::At::Riding, "a tap on Ride rides"); w.press(3); must(w.at == World::At::Riding, "no taps on a hidden menu");
	}
	{ // every page by itself, with every row pressed, poor and rich
		for (const char* name : { "rider", "who", "skin", "hair", "locks", "beard", "face", "build", "head", "shell", "legs", "shoes", "gloves", "clothes", "me", "fun", "today", "garage", "settings", "keys", "story", "jobs" }) for (const double cash : { 0.0, 1e6 }) for (int i = 0; i < 24; i++) { World w = fresh(); w.game.cash = cash; w.go(name); must(!w.title.empty() && w.page == name && w.rows.back().text == "Back", std::string("page ") + name); w.press(i); must(w.game.cash >= 0, "credit"); w.tick(0.02, {}, {}); whole(w.scene, name); if (w.page == name && cash > 0 && i > 0 && (std::string(name) == "head" || std::string(name) == "shoes") && i < static_cast<int>(w.rows.size()) - 1) must(w.rows[static_cast<std::size_t>(i)].note == "On" && w.game.cash < cash, "bought and put on"); }
	}
	{ // who he is; levels; close calls
		World w = fresh(); w.game.cash = 700; w.go("who"); w.press(4); must(w.wears() == whos()[4].wear && w.game.cash == 100 && w.rows[4].note == "On", "Marco"); w.press(5); must(w.wears() == whos()[4].wear && w.game.cash == 100, "too dear"); w.press(12); must(w.wears() == whos()[4].wear, "Kane has to be won"); w.tick(0.01, {}, {}); must(w.scene.him.look.wear == whos()[4].wear, "he is seen so"); must(whos().size() == 13 && hairs().size() == 11, "the lists");
		const auto sizes = [](const Wear& a) { return a.skin < 9 && a.hair < 11 && a.locks < 10 && a.beard < 3 && a.face < 5 && a.build < 5 && a.head < 6 && a.shell < 10 && a.legs < 5 && a.shoes < 5 && a.gloves < 5; }; for (const Who& o : whos()) must(sizes(o.wear), o.name); for (const Look& o : people()) must(sizes(o.wear) && !(o.wear == Wear{}), o.name);
		World q = fresh(); q.ride(); must(q.level() == 0, "new in town"); q.game.events.push_back({ Happened::Paid, "", 6000 }); q.tick(1.0 / 60, {}, {}); must(q.level() == 1 && q.get("best.combo") == 6000, "level " + std::to_string(q.level())); q.game.events.push_back({ Happened::Move, "Inches away", 5 }); q.tick(1.0 / 60, {}, {}); must(q.moment > 0, "a close call"); q.tick(1.0 / 60, {}, {}); must(q.game.slow < 0.5, "slows down"); for (int i = 0; i < 60; i++) q.tick(1.0 / 60, {}, {}); must(q.game.slow == 1 && q.moment == 0, "and lets go");
	}
	{ // nitro stops when the bar is empty, until it is let go
		World w = fresh(); w.ride(); w.flow = 0.3; Controls c; c.throttle = 1; Keys k; k.nitro = true; for (int i = 0; i < 60 * 8; i++) w.tick(1.0 / 60, c, k); must(w.game.nitro == 0 && w.flow > 0, "endless nitro"); k.nitro = false; w.tick(1.0 / 60, c, k); w.flow = 1; k.nitro = true; for (int i = 0; i < 30; i++) w.tick(1.0 / 60, c, k); must(w.game.nitro > 0.5 || w.game.crashed, "nitro again");
	}
	{ // a whole day goes by without the light jumping; and storms thunder
		Sky s; Dice dice; std::vector<Event> heard; double sun = 0, dark = 0, last = -1; for (int i = 0; i < 60 * 960; i++) { s.tick(1.0 / 60, dice, heard); if (last >= 0) { must(std::abs(s.sun - sun) < 0.03 && std::abs(s.dark - dark) < 0.01, "the light jumps at " + std::to_string(s.hour)); if (std::abs(s.bearing - last) > 5) must(s.sun < 0.02, "the sun jumps while it is lit, at " + std::to_string(s.hour)); } last = s.bearing; sun = s.sun; dark = s.dark; must(s.dark >= 0 && s.dark <= 1 && s.high > 0 && s.fog > 0, "the sky"); }
		for (int p = 0; p < 5; p++) { s.choose(p, true); s.moves = false; s.tick(0.01, dice, heard); printf("%s: sun %.1f high %.0f dark %.2f fog %.3f; ", SkyName[p], s.sun, s.high, s.dark, s.fog); } printf("\n"); heard.clear(); for (int i = 0; i < 60 * 60; i++) s.tick(1.0 / 60, dice, heard); must(heard.size() > 3, "thunder"); int wet = 0; for (int i = 0; i < Dust::Drops; i++) { const Grain g = Dust::drop(i, { 100, 5, -900 }, 12.3, 1); wet += std::abs(g.at.x - 100) <= 22.01 && std::abs(g.at.z + 900) <= 22.01; } must(wet == Dust::Drops, "rain round the camera");
	}
	printf("%d wrong\n", bad); return bad > 0;
}
