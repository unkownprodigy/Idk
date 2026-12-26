// Puts it all together: the ride, the crew, missions, money, menus, replay and photos. See RideMore.h.
#include "RideMore.h"
#include <cstdio>

namespace rb {
namespace {
std::string dollars(double n) { std::string s = std::to_string(static_cast<long long>(n)); for (int i = static_cast<int>(s.size()) - 3; i > 0; i -= 3) s.insert(static_cast<std::size_t>(i), ","); return "$" + s; }
std::string whole(double v) { return std::to_string(static_cast<long long>(v)); }
Figure figure(const RideGame& g, const Look& look) { Figure f; f.on = true; f.fender = g.fender > 0; f.bike = g.set.bike; f.part[0] = g.bikeAt; f.part[1] = g.rearAt; f.part[2] = g.frontAt; f.part[3] = g.barsAt; f.part[4] = g.fenderAt; f.riderAt = g.riderAt; f.pose = g.rider; f.look = look; f.boost = g.boosting(); return f; }
}
World::World(const std::map<std::string, double>& saved, int today_) : kept(saved), day(today_) {
	game.cash = get("cash"); game.best = get("best"); game.view = static_cast<View>(static_cast<int>(clampd(get("view"), 0, Views - 1)));
	sky.choose(static_cast<int>(clampd(get("sky"), 0, 4)), true); sky.moves = get("moves", 1) > 0;
	for (int i = 0; i < 3; i++) mates.push_back(std::make_unique<Mate>(i, people()[static_cast<std::size_t>(i)]));
	Demo.alone = true; Demo.id = 1; lay(); fit(); game.again(700, 14, 40); game.pilot = true; gather(true); draw(); show(0);
}
Him World::him() const { return { game.crashed ? 0 : game.ride.S.speed, game.d, game.x, game.wheelie() && game.ride.S.air <= 0 }; }
int World::stars() const { int n = 0; for (const Job& j : jobs()) n += static_cast<int>(get(std::string("star.") + j.id)); return n; }
bool World::opened(int j) const { const Job& job = jobs()[static_cast<std::size_t>(j)]; return job.chapter == 0 || j == 0 || get(std::string("star.") + jobs()[static_cast<std::size_t>(j - 1)].id) > 0; }
unsigned World::colour(const std::vector<Item>& list, const char* kind) const { const auto i = static_cast<std::size_t>(clampd(get(kind), 0, static_cast<double>(list.size() - 1))); return list[i].colour; }
void World::fit() { // the bike he has chosen, with what the weather and the extras do to it
	Settings s = game.set; s.bike = static_cast<int>(clampd(get("bike"), 0, 2)); s.motor = static_cast<int>(clampd(get("motor." + std::to_string(s.bike), 1), 0, 3)); s.help = get("help", 1) > 0; s.calm = get("calm") > 0; s.traffic = get("traffic", 1) > 0;
	s.tune = {}; const int n = stars(); if (n >= 24 && get("turbo") > 0) { s.tune.power = 1.35; s.tune.top = 1.4; } s.tune.grip = sky.wet > 0.5 ? 0.86 : 1;
	const bool other = s.bike != game.set.bike; game.set = s; game.ride.fit(s.bike, s.tune); game.ride.AirWeight = n >= 12 && get("moon") > 0 ? 0.45 : 1; if (other) game.again(game.d, game.x > 2 ? game.x : 7, 0); dressed = true;
}
void World::gather(bool near) { for (std::size_t i = 0; i < mates.size(); i++) { mates[i]->on = false; if (get("crew", 1) > 0 && !rival) mates[i]->join(him(), near); } }

// ---------------------------------------------------------------- coins
void World::lay() {
	const double xs[] = { 7, 21, 14, -7, 7, 14 }; int k = 0;
	for (double from = 90; from < Total - 60; from += 210, k++) { const double x = xs[k % 6]; bool shut = false; for (const Ramp& r : ramps()) { const double u = gap(r.d, from); if (u > -60 && u < r.kind.whole * 3 + 40 && std::abs(r.x - x) < 7) shut = true; } if (!shut) for (int i = 0; i < 6; i++) coins.push_back({ from + i * 9, x, 2.2 }); }
	for (const Ramp& r : ramps()) if (r.kind.flat <= 0) for (int i = 0; i < 5; i++) { const double u = i / 4.0; coins.push_back({ wrapD(r.d + r.kind.whole * 3 + 12 + i * 15), r.x, r.kind.tall * 3 + 5.5 + 7 * 4 * u * (1 - u) }); } // and in the air behind the ramps
}
void World::pickUp(double dt) {
	const double y = (game.ride.S.height - game.ride.Up) * Units + 3;
	for (Coin& c : coins) {
		if (c.away > 0) { c.away -= dt; continue; }
		if (std::abs(gap(game.d + 2, c.d)) > 3.4 + game.ride.S.speed * dt || std::abs(c.x - game.x) > 2.6 || std::abs(c.y - y) > (game.flying() ? 6 : 3.2)) continue;
		c.away = 45; game.cash += 10; flow = std::min(1.0, flow + 0.02); const Place p = placeAt(c.d); dust.burst({ p.x + c.x * std::cos(p.yaw), c.y, p.z - c.x * std::sin(p.yaw) }, 7, 8, 5, 1, 11); say(Happened::Coin, {}, 10);
	}
}

// ---------------------------------------------------------------- missions and today's three
void World::fill(const char* kind, double amount) {
	if (static_cast<int>(get("day")) != day) { const bool all = get("day.d0") > 0 && get("day.d1") > 0 && get("day.d2") > 0; if (!all) set("row", 0); set("day", day); for (int i = 0; i < 3; i++) { set("day.n" + std::to_string(i), 0); set("day.d" + std::to_string(i), 0); } }
	const auto tasks = today(day);
	for (int i = 0; i < 3; i++) {
		const Task& t = tasks[static_cast<std::size_t>(i)]; const std::string n = "day.n" + std::to_string(i), done = "day.d" + std::to_string(i); if (t.kind != kind || get(done) > 0) continue;
		kept[n] = std::min(t.n, t.adds ? get(n) + amount : std::max(get(n), amount)); if (kept[n] < t.n) continue;
		set(done, 1); game.cash += t.cash; say(Happened::Daily, t.text, t.cash); if (get("day.d0") > 0 && get("day.d1") > 0 && get("day.d2") > 0) set("row", get("row") + 1);
	}
}
void World::begin(int j) {
	const Job& job = jobs()[static_cast<std::size_t>(j)]; run = std::make_unique<Run>(job); at = At::Riding; Under = At::Riding; Over = 0; Gone = Miles = 0; WasUp = false; Turn = 0;
	game.pilot = false; game.callOff(); game.slow = 1; game.nitro = 0; sky.choose(job.hour, true); fit(); game.again(700, 7, 0); From = Was = game.d; game.best = std::max(game.best, get("best")); flow = std::max(flow, 0.4); rival.reset();
	if (*job.rival) for (const Look& l : people()) if (l.name == std::string(job.rival)) {
		rival = std::make_unique<Mate>(0, l); rival->brain.race = job.pace; rival->brain.keen = job.keen; rival->brain.top = game.motor().top * game.set.tune.top; rival->join({ 0, wrapD(game.d + 2), 7, false }, true);
		if (job.pace > 0) { rival->game.again(wrapD(game.d + 1), 14, 0); rival->brain.line = 14; rival->was = rival->game.d; } rival->gone = gap(game.d, rival->game.d);
	}
	gather(true); if (job.cops) game.chaseNow(); events.push_back({ Happened::Star, job.text });
}
void World::drop() { run.reset(); rival.reset(); game.callOff(); sky.choose(static_cast<int>(clampd(get("sky"), 0, 4)), false); fit(); gather(false); }
void World::ride() {
	if (at == At::Title) { game.pilot = false; game.again(700, 7, 0); gather(true); Was = game.d; flow = 0.5; }
	at = At::Riding; Under = At::Riding; page = "main"; game.pilot = false;
}
void World::finish() {
	const bool won = run->state == Run::Won; const int j = static_cast<int>(run->job - jobs().data()); const std::string key = std::string("star.") + run->job->id; const std::array<bool, 3> got = run->stars(); const int n = got[0] + got[1] + got[2]; const bool first = get(key) <= 0;
	How = {}; How.won = won; How.why = run->why; How.stars = got; How.job = j;
	if (won) {
		How.cash = first ? run->job->cash : std::floor(run->job->cash * 0.25); game.cash += How.cash; if (n > get(key)) set(key, n);
		if (first && *run->job->gift) { How.gift = std::string(run->job->gift) + "'s clothes are yours"; for (std::size_t i = 0; i < clothes().size(); i++) if (clothes()[i].key == std::string(run->job->gift)) set("own.clothes." + std::to_string(i), 1); }
		fill("jobs", 1);
	}
	say(won ? Happened::Won : Happened::Lost, won ? "Mission done" : How.why, How.cash); run.reset(); rival.reset(); game.callOff(); game.slow = 1; game.nitro = 0; dirty = true; at = At::Menu; Under = At::Riding; go("result");
}
void World::press(int i) { if ((at != At::Title && at != At::Menu) || i < 0 || i >= static_cast<int>(rows.size()) || rows[static_cast<std::size_t>(i)].head) return; row = i; const Row now = rows[static_cast<std::size_t>(i)]; if (now.can && now.does) now.does(); }
int World::level() const { int n = 0; while (n < 30 && get("points") >= rankAt(n + 1)) n++; return n; }
double World::note(const char* key, double v) { const std::string k = std::string("best.") + key; if (v > get(k)) set(k, v); return get(k); }
Wear World::wears() const { const auto n = [this](const char* k) { return static_cast<int>(std::max(0.0, get(k))); }; return { n("skin"), n("hair"), n("locks"), n("beard"), n("face"), n("build"), n("head"), n("shell"), n("legs"), n("shoes"), n("gloves") }; }
void World::hear(const Event& e) {
	{ // points for everything that takes skill, and a present for every level
		const int was = level(); double p = 0; const auto more = [this](const char* k, double v = 1) { set(std::string("all.") + k, get(std::string("all.") + k) + v); };
		if (e.what == Happened::Paid) { p = e.value * 0.2; note("combo", e.value); } else if (e.what == Happened::Flew) { p = std::abs(e.landed.flips) * 25 + std::abs(e.landed.spins) * 15 + (e.landed.clean ? 15 : 0); note("air", e.landed.air); note("flips", std::abs(e.landed.flips)); if (e.landed.flips) more("flips", std::abs(e.landed.flips)); }
		else if (e.what == Happened::Escaped) { p = 60; more("escapes"); } else if (e.what == Happened::Crash) more("crashes"); else if (e.what == Happened::Move) p = 2;
		if (p > 0) { set("points", get("points") + p); const int now = level(); if (now > was) { const double gift = 100.0 * now; game.cash += gift; events.push_back({ Happened::Daily, "Level " + whole(now) + ": " + rankName(now), gift }); } }
	}
	switch (e.what) {
	case Happened::Move: {
		const std::string name = e.text.substr(0, e.text.find(" to wheelie")), base = name.substr(0, name.find(" x")); flow = std::min(1.0, flow + 0.05); if (base == "Inches away" && get("moments", 1) > 0 && moment <= 0 && !game.chased()) moment = 0.55; if (run) run->tell("move", base);
		if (base == "Close pass" || base == "Inches away") fill("near", 1); else if (base == "Swerve") fill("swerves", 1); else fill("tricks", 1); break; }
	case Happened::Flew: if (run) { run->tell("air", {}, e.landed.air); if (e.landed.flips) run->tell("flips", {}, std::abs(e.landed.flips), e.landed.clean); } if (e.landed.flips) { fill("flips", std::abs(e.landed.flips)); flow = std::min(1.0, flow + 0.2); } if (e.landed.spins) fill("spins", std::abs(e.landed.spins)); if (e.landed.clean) dust.burst(game.rearAt.at, 26, 6, 6, 7, 18); break;
	case Happened::Paid: if (run) run->tell("paid", {}, e.value); fill("paid", e.value); dirty = true; break;
	case Happened::Crash: if (run) run->tell("crash"); flow = std::max(0.0, flow - 0.25); dust.crash(game.bikeAt.point({ 0, 0.5, -2 }), Quat::about({ 0, 1, 0 }, placeAt(game.d).yaw - game.heading).turn({ 0, 0, -game.ride.S.speed })); break;
	case Happened::Busted: if (run) run->tell("police", "busted"); dirty = true; break;
	case Happened::Escaped: case Happened::Wrecked: if (run) run->tell("police", "lost"); dirty = true; break;
	default: break;
	}
	events.push_back(e);
}
const Gate* World::nextGate() const { return run && !run->job->gates.empty() && run->gate < static_cast<int>(run->job->gates.size()) ? &run->job->gates[static_cast<std::size_t>(run->gate)] : nullptr; }
Vec World::gateAt(int i) const { const Gate& g = run->job->gates[static_cast<std::size_t>(i)]; const Place p = placeAt(From + g.ahead); return { p.x + g.x * std::cos(p.yaw), 0, p.z - g.x * std::sin(p.yaw) }; }
std::string World::line() const { return run ? run->line() : game.chased() ? "Lose the police" : riders() > 1 && him().up ? whole(riders() + 1) + " riders up" : ""; }

// ---------------------------------------------------------------- the menus
void World::go(const std::string& to) { if (to != page) row = 0; if (to == "story" || to == "jobs") Before = to; page = to; draw(); }
void World::buy(const std::string& key, double cost, const std::function<void()>& then) { if (get(key) <= 0 && cost > 0) { if (game.cash < cost) { say(Happened::Lost, "Not enough cash"); return; } game.cash -= cost; set(key, 1); say(Happened::Paid, "Bought", 0); } then(); draw(); }
void World::shelf(const std::vector<Item>& list, const char* kind) {
	for (std::size_t i = 0; i < list.size(); i++) {
		const Item& it = list[i]; const std::string own = std::string("own.") + kind + "." + std::to_string(i); const bool free = it.cost <= 0 && !(std::string(kind) == "clothes" && i > 0), have = free || get(own) > 0, on = static_cast<std::size_t>(get(kind)) == i, story = it.cost <= 0 && !free && !have;
		rows.push_back({ it.name, on ? "On" : have ? "" : story ? "From the story" : dollars(it.cost), !story, [this, own, cost = it.cost, kind, i] { buy(own, cost, [this, kind, i] { set(kind, static_cast<double>(i)); dressed = true; }); }, {}, {}, it.colour, false });
	}
}
void World::draw() {
	rows.clear(); talk.clear(); const auto to = [this](const char* name) { return [this, name] { go(name); }; }; const auto flip = [this](const char* key, double was) { return [this, key, was] { set(key, get(key, was) > 0 ? 0 : 1); fit(); draw(); }; }; const auto on = [this](const char* key, double was) { return std::string(get(key, was) > 0 ? "On" : "Off"); };
	const auto job = [this](int i) { const Job& j = jobs()[static_cast<std::size_t>(i)]; const int n = static_cast<int>(get(std::string("star.") + j.id)); const bool can = opened(i); rows.push_back({ j.title, !can ? "Locked" : n ? whole(n) + " of 3 stars" : dollars(j.cash), can, [this, i] { Asked = i; go("brief"); }, {}, {}, 0, false }); };
	if (page == "main") {
		title = "REARBOUND"; int next = 0; while (next < 15 && get(std::string("star.") + jobs()[static_cast<std::size_t>(next)].id) > 0) next++;
		rows.push_back({ Under == At::Title ? "Ride" : "Keep riding", "", true, [this] { ride(); }, {}, {}, 0, false }); if (run) rows.push_back({ "Give up this mission", "", true, [this] { drop(); ride(); }, {}, {}, 0, false });
		rows.push_back({ "Story", get("star.s16") > 0 ? "Done" : jobs()[static_cast<std::size_t>(next)].title, true, to("story"), {}, {}, 0, false }); rows.push_back({ "Missions", whole(stars()) + " stars", true, to("jobs"), {}, {}, 0, false }); rows.push_back({ "Today", "", true, to("today"), {}, {}, 0, false }); rows.push_back({ "You", "Level " + whole(level()), true, to("me"), {}, {}, 0, false }); rows.push_back({ "Garage", dollars(std::floor(game.cash)), true, to("garage"), {}, {}, 0, false }); rows.push_back({ "Watch the replay", "", tape.length() > 2, [this] { tape.rewind(); at = At::Replay; }, {}, {}, 0, false }); rows.push_back({ "Extras", "", true, to("fun"), {}, {}, 0, false }); rows.push_back({ "Settings", "", true, to("settings"), {}, {}, 0, false }); rows.push_back({ "Controls", "", true, to("keys"), {}, {}, 0, false });
	} else if (page == "story" || page == "jobs") {
		title = page == "story" ? "Story" : "Missions"; int chapter = -1;
		for (int i = 0; i < static_cast<int>(jobs().size()); i++) { const Job& j = jobs()[static_cast<std::size_t>(i)]; if ((j.chapter > 0) != (page == "story")) continue; if (j.chapter > 0 && j.chapter != chapter) { chapter = j.chapter; rows.push_back({ chapterName(chapter), "", false, {}, {}, {}, 0, true }); } job(i); }
	} else if (page == "brief") {
		const Job& j = jobs()[static_cast<std::size_t>(Asked)]; title = j.title; for (const Said& s : j.say) talk.push_back(std::string(s.who) + ":  " + s.what); if (!j.say.empty()) talk.push_back("");
		talk.push_back(j.text); talk.push_back(std::string(SkyName[j.hour]) + (j.time > 0 && std::string(j.kind) != "duel" ? ", " + whole(j.time) + " seconds" : "") + (j.whole ? ", no crashing" : "") + ". Pays " + dollars(j.cash)); talk.push_back("Stars: finish it, do not crash, " + third(j)); rows.push_back({ "Start", "", true, [this] { begin(Asked); }, {}, {}, 0, false });
	} else if (page == "result") {
		const Job& j = jobs()[static_cast<std::size_t>(How.job)]; title = How.won ? "Mission done" : "Not this time";
		if (How.won) { talk.push_back(std::string(How.stars[0] ? "Star  " : "-  ") + "Finished"); talk.push_back(std::string(How.stars[1] ? "Star  " : "-  ") + "No crash"); talk.push_back(std::string(How.stars[2] ? "Star  " : "-  ") + third(j)); if (*j.end.who) { talk.push_back(""); talk.push_back(std::string(j.end.who) + ":  " + j.end.what); } talk.push_back("+" + dollars(How.cash)); if (!How.gift.empty()) talk.push_back(How.gift); } else talk.push_back(How.why);
		const int after = How.job + 1; if (How.won && j.chapter > 0 && after < 16) rows.push_back({ "Next mission", jobs()[static_cast<std::size_t>(after)].title, true, [this, after] { Asked = after; go("brief"); }, {}, {}, 0, false });
		rows.push_back({ How.won ? "Play it again" : "Try again", "", true, [this] { begin(How.job); }, {}, {}, 0, false }); rows.push_back({ "Watch the replay", "", tape.length() > 2, [this] { tape.rewind(); at = At::Replay; }, {}, {}, 0, false }); rows.push_back({ "Ride on", "", true, [this] { drop(); ride(); }, {}, {}, 0, false });
	} else if (page == "today") {
		title = "Today"; fill("", 0); const auto t = today(day); for (int i = 0; i < 3; i++) { const Task& k = t[static_cast<std::size_t>(i)]; const bool done = get("day.d" + std::to_string(i)) > 0; rows.push_back({ k.text, done ? "Done" : whole(get("day.n" + std::to_string(i))) + " of " + whole(k.n) + "   " + dollars(k.cash), true, {}, {}, {}, 0, false }); } talk.push_back(get("row") > 1 ? whole(get("row")) + " days in a row" : "They fill up while you ride. New ones tomorrow");
	} else if (page == "garage") {
		title = "Garage"; talk.push_back(dollars(std::floor(game.cash))); rows.push_back({ "Bikes", bikes()[static_cast<std::size_t>(game.set.bike)].name, true, to("bikes"), {}, {}, 0, false }); rows.push_back({ "Motor", game.motor().name, true, to("motor"), {}, {}, 0, false }); rows.push_back({ "Paint", "", true, to("paint"), {}, {}, 0, false }); rows.push_back({ "Rider", "", true, to("rider"), {}, {}, 0, false }); rows.push_back({ "Light under the bike", "", true, to("glow"), {}, {}, 0, false }); rows.push_back({ "Tire smoke", "", true, to("smoke"), {}, {}, 0, false });
	} else if (page == "rider") {
		title = "Rider"; talk.push_back(dollars(std::floor(game.cash))); rows.push_back({ "Riders", "Whole looks", true, to("who"), {}, {}, 0, false }); const auto part = [&](const char* name, const char* kind, const std::vector<Item>& list) { rows.push_back({ name, list[static_cast<std::size_t>(clampd(get(kind), 0, static_cast<double>(list.size() - 1)))].name, true, to(kind), {}, {}, 0, false }); };
		part("Skin", "skin", skins()); part("Hair", "hair", hairs()); part("Hair color", "locks", locks()); part("Beard", "beard", beards()); part("Build", "build", builds()); part("On his head", "head", heads()); part("Its color", "shell", shells()); part("Glasses", "face", faces()); part("Hoodie", "clothes", clothes()); part("Pants", "legs", legs()); part("Shoes", "shoes", shoes()); part("Gloves", "gloves", gloves());
	} else if (page == "who") {
		title = "Riders"; talk.push_back(dollars(std::floor(game.cash)));
		for (std::size_t i = 0; i < whos().size(); i++) { const Who& w = whos()[i]; const std::string own = "own.who." + std::to_string(i); bool can = true; if (*w.from) { can = false; for (std::size_t c = 0; c < clothes().size(); c++) if (clothes()[c].key == std::string(w.from)) can = get("own.clothes." + std::to_string(c)) > 0; }
			rows.push_back({ w.name, wears() == w.wear && static_cast<int>(get("clothes")) == w.top ? "On" : !can ? "From the story" : w.cost > 0 && get(own) <= 0 ? dollars(w.cost) : "", can, [this, own, i] { buy(own, whos()[i].cost, [this, i] { const Who& now = whos()[i]; const Wear& v = now.wear; const std::pair<const char*, int> all[] = { { "skin", v.skin }, { "hair", v.hair }, { "locks", v.locks }, { "beard", v.beard }, { "face", v.face }, { "build", v.build }, { "head", v.head }, { "shell", v.shell }, { "legs", v.legs }, { "shoes", v.shoes }, { "gloves", v.gloves }, { "clothes", now.top } }; for (const auto& [k, n] : all) set(k, n); dressed = true; }); }, {}, {}, 0, false }); }
	} else if (page == "me") {
		title = rankName(level()); const double p = get("points"); talk = { "Level " + whole(level()) + "     " + whole(p) + " points" + (level() < 30 ? ", next at " + whole(rankAt(level() + 1)) : ""), "" };
		const auto line = [this](const std::string& what, const std::string& value) { rows.push_back({ what, value, true, {}, {}, {}, 0, false }); }; const auto tenth = [](double v) { return whole(v) + "." + whole(std::fmod(v * 10, 10)); };
		line("Longest wheelie", tenth(get("best")) + " s"); line("Farthest on one wheel", whole(get("best.far")) + " m"); line("Best combo", dollars(std::floor(get("best.combo")))); line("Longest jump", tenth(get("best.air")) + " s"); line("Most flips in one jump", whole(get("best.flips"))); line("Top speed", whole(get("best.speed") / Units * 2.237) + " mph"); line("Miles ridden", tenth(get("all.miles"))); line("Flips landed", whole(get("all.flips"))); line("Police escaped", whole(get("all.escapes"))); line("Crashes", whole(get("all.crashes")));
	} else if (page == "bikes") { title = "Bikes"; talk.push_back(dollars(std::floor(game.cash)));
		for (int i = 0; i < 3; i++) { const double cost = i == 2 ? RoadBikeCost : 0; const std::string own = "own.bike." + std::to_string(i); rows.push_back({ bikes()[static_cast<std::size_t>(i)].name, game.set.bike == i ? "On" : cost > 0 && get(own) <= 0 ? dollars(cost) : "", true, [this, i, cost, own] { buy(own, cost, [this, i] { set("bike", i); fit(); }); }, {}, {}, 0, false }); }
	} else if (page == "motor") { title = "Motor"; talk.push_back(dollars(std::floor(game.cash)));
		for (int i = 0; i < 4; i++) { const std::string b = std::to_string(game.set.bike), own = "own.motor." + b + "." + std::to_string(i); const Motor& m = game.motorOf(i); rows.push_back({ m.name, (game.set.motor == i ? "On" : motorCost(i) > 0 && get(own) <= 0 ? dollars(motorCost(i)) : "") + "   " + whole(jround(m.power / 746)) + " hp", true, [this, i, own, b] { buy(own, motorCost(i), [this, i, b] { set("motor." + b, i); fit(); }); }, {}, {}, 0, false }); }
	} else if (page == "paint") { title = "Paint"; shelf(paints(), "paint"); } else if (page == "glow") { title = "Light under the bike"; shelf(glows(), "glow"); } else if (page == "smoke") { title = "Tire smoke"; shelf(smokes(), "smoke"); } else if (page == "clothes") { title = "Hoodie"; shelf(clothes(), "clothes"); } else if (page == "skin") { title = "Skin"; shelf(skins(), "skin"); } else if (page == "hair") { title = "Hair"; shelf(hairs(), "hair"); } else if (page == "locks") { title = "Hair color"; shelf(locks(), "locks"); } else if (page == "beard") { title = "Beard"; shelf(beards(), "beard"); } else if (page == "face") { title = "Glasses"; shelf(faces(), "face"); } else if (page == "build") { title = "Build"; shelf(builds(), "build"); } else if (page == "head") { title = "On his head"; shelf(heads(), "head"); } else if (page == "shell") { title = "Its color"; shelf(shells(), "shell"); } else if (page == "legs") { title = "Pants"; shelf(legs(), "legs"); } else if (page == "shoes") { title = "Shoes"; shelf(shoes(), "shoes"); } else if (page == "gloves") { title = "Gloves"; shelf(gloves(), "gloves"); }
	else if (page == "fun") { title = "Extras"; talk.push_back(whole(stars()) + " stars"); for (const Item& f : fun()) { const bool can = stars() >= f.stars; rows.push_back({ f.name, can ? on(f.key, 0) : "Opens at " + whole(f.stars) + " stars", can, flip(f.key, 0), {}, {}, 0, false }); } }
	else if (page == "settings") {
		title = "Settings"; const auto turn = [this](int by) { return [this, by] { const int n = (static_cast<int>(get("sky")) + by + 5) % 5; set("sky", n); sky.choose(n, false); draw(); }; }; rows.push_back({ "Sky", SkyName[static_cast<int>(clampd(get("sky"), 0, 4))], true, turn(1), turn(-1), turn(1), 0, false }); rows.push_back({ "Time goes by", on("moves", 1), true, [this] { set("moves", get("moves", 1) > 0 ? 0 : 1); sky.moves = get("moves", 1) > 0; draw(); }, {}, {}, 0, false });
		rows.push_back({ "Music", on("music", 1), true, flip("music", 1), {}, {}, 0, false }); rows.push_back({ "Riding help", on("help", 1), true, flip("help", 1), {}, {}, 0, false }); rows.push_back({ "Traffic", on("traffic", 1), true, flip("traffic", 1), {}, {}, 0, false }); rows.push_back({ "Police", on("police", 1), true, flip("police", 1), {}, {}, 0, false }); rows.push_back({ "Crew", on("crew", 1), true, [this] { set("crew", get("crew", 1) > 0 ? 0 : 1); gather(true); draw(); }, {}, {}, 0, false }); rows.push_back({ "Slow-motion close calls", on("moments", 1), true, flip("moments", 1), {}, {}, 0, false }); rows.push_back({ "Calm camera", on("calm", 0), true, flip("calm", 0), {}, {}, 0, false });
	} else { title = "Controls"; talk = { "W gas     S brake     A D steer", "Space lean back     Shift lean forward", "J K L H U I O Y  tricks, on one wheel or in the air", "E nitro     Q slow motion     both use the bar in the corner", "C camera     V his eyes     G sky     R replay     P photo", "Tab or Escape  menu" }; }
	if (page != "main") rows.push_back({ "Back", "", true, [this] { const std::string p = page; go(p == "brief" ? Before : p == "bikes" || p == "motor" || p == "paint" || p == "glow" || p == "smoke" || p == "rider" ? "garage" : p == "who" || p == "skin" || p == "hair" || p == "locks" || p == "beard" || p == "face" || p == "build" || p == "head" || p == "shell" || p == "clothes" || p == "legs" || p == "shoes" || p == "gloves" ? "rider" : "main"); }, {}, {}, 0, false });
	row = static_cast<int>(clampd(row, 0, static_cast<double>(rows.size() - 1))); while (rows[static_cast<std::size_t>(row)].head) row++;
}

// ---------------------------------------------------------------- the clock
void World::play(double dt, const Controls& c, const Keys& k) {
	const bool demo = at == At::Title; std::vector<Other> bikesAbout; if (!game.crashed) bikesAbout.push_back({ game.d, game.x, game.ride.S.speed }); const auto each = [this](const auto& f) { for (auto& m : mates) f(*m); if (rival) f(*rival); };
	each([&](const Mate& m) { if (m.on) bikesAbout.push_back({ m.game.d, m.game.x, m.game.crashed ? 0 : m.game.ride.S.speed }); }); game.others.assign(bikesAbout.begin() + (game.crashed ? 0 : 1), bikesAbout.end());
	game.cops = demo || rival || !(run ? run->job->cops : get("police", 1) > 0) ? 0 : 2; Controls mine = c; const bool waiting = run && run->wait > 0;
	if (demo) mine = game.crashed ? Controls{} : Demo.think(dt, game, {}, game.cars, bikesAbout); else game.pilot = false;
	if (waiting) { mine = {}; mine.brake = 1; }
	if (flow <= 0) Dry = true; else if (!k.nitro && !k.slow) Dry = false; // empty: let go before it works again
	const bool push = !demo && !waiting && k.nitro && !Dry && !game.crashed && game.ride.S.speed > 6, slow = !demo && k.slow && !Dry && !game.crashed;
	game.nitro += ((push ? 1 : 0) - game.nitro) * std::min(1.0, dt * 9); if (!push && game.nitro < 0.02) game.nitro = 0;
	moment = std::max(0.0, moment - dt); game.slow = slow ? 0.32 : moment > 0 && !demo ? 0.45 : 1; if (push && game.ride.S.air <= 0) flow = std::max(0.0, flow - 0.3 * dt); if (slow) flow = std::max(0.0, flow - 0.2 * dt); if (!push && !slow) flow = std::min(1.0, flow + (game.wheelie() ? 0.035 : 0.006) * dt);
	const double before = game.d; const double speed = game.pace(); game.tick(dt, mine); const double then = dt * speed; clock += then;
	if (demo) { game.events.clear(); if (game.view == Eyes) game.view = Behind; } else { const std::vector<Event> heard = std::move(game.events); game.events.clear(); for (const Event& e : heard) hear(e); }
	const double went = std::abs(gap(before, game.d)) < 60 ? gap(before, game.d) : 0; Gone += went; const bool up = game.wheelie() && !game.crashed; Together = up && game.ride.S.air <= 0 ? Together + went / Units : up ? Together : 0;
	each([&](Mate& m) { if (get("crew", 1) > 0 || &m == rival.get()) { if (waiting && &m == rival.get()) { m.game.ride.S.speed = 0; m.was = m.game.d; m.game.tick(then, {}); m.game.events.clear(); } else m.tick(then, him(), game.cars, bikesAbout); } else m.on = false; });
	if (!demo) {
		pickUp(then); if (up) { fill("up", then); if (game.ride.S.air <= 0) fill("long", game.score.time); fill("top", game.score.multiplier()); } if ((Miles += went) > 200) { fill("miles", Miles / Units / 1609.344); Miles = 0; }
		if (game.best > get("best")) set("best", game.best); if (game.ride.S.speed > get("best.speed") + 0.3) note("speed", game.ride.S.speed); if (Together > get("best.far") + 5) note("far", Together); if (went > 0) kept["all.miles"] += went / Units / 1609.344;
		kept["cash"] = game.cash; kept["view"] = game.view;
	}
	if (run) {
		Now now; now.up = up; now.wheel = up ? game.score.time : 0; now.cash = game.score.cash; now.mult = game.score.active ? game.score.multiplier() : 1; now.run = Together; now.gone = Gone; now.x = game.x; if (rival) { now.rival = true; now.rivalUp = rival->lifted(); now.rivalGone = rival->gone; }
		const double leftWait = run->wait; if (run->state == Run::On) run->step(then, now); if (leftWait > 0 && run->wait <= 0) say(Happened::Star, "Go!");
		if (run->passed) { run->passed = false; say(Happened::Coin, {}, 0); }
		if (run->state != Run::On && (Over += dt) > (run->state == Run::Won ? 1.6 : 1.2)) finish();
	}
	dust.tick(then); dust.ride(game, then, sky.wet, colour(smokes(), "smoke"), true); each([&](const Mate& m) { if (m.on && std::abs(gap(game.d, m.game.d)) < 160) dust.ride(m.game, then, sky.wet, 0xb8b4ae, false); });
}
void World::show(double dt) {
	Look mine{ "You", colour(paints(), "paint"), colour(clothes(), "clothes"), colour(glows(), "glow"), game.set.bike, wears() }; scene.him = figure(game, mine); for (auto& m : scene.mate) m.on = false; int n = 0;
	for (const auto& m : mates) if (m->on && std::abs(gap(game.d, m->game.d)) < 400) scene.mate[n++] = figure(m->game, m->look);
	if (rival) scene.mate[3] = figure(rival->game, rival->look);
	for (std::size_t i = 0; i < scene.car.size(); i++) { const Car& c = game.cars[i]; CarShow& s = scene.car[i]; s.on = c.on; s.kind = c.kind; if (!c.on) continue; s.at = game.carAt(c, c.kind == Semi ? 18.4 : 0); s.tail = game.carAt(c, -6.9); s.braking = c.braking; s.siren = c.chase > 0; }
	scene.eye = game.eye;
	if (at == At::Title || at == At::Menu) { // round him slowly, with room for the menu on the left
		Turn += dt * 0.12; const Vec he = scene.him.part[0].at + Vec{ 0, 2.6, 0 }; const double yaw = placeAt(game.d).yaw + 2.5 + 0.7 * std::sin(Turn); const Vec from{ std::sin(yaw) * 11, 1.1, std::cos(yaw) * 11 }, side = Vec{ from.z, 0, -from.x }.unit(); if (at == At::Title) scene.eye = { he + from, he - side * 2.4, 0, 46 };
	}
}
void World::tick(double dt, const Controls& c, const Keys& k) {
	dt = std::min(dt, 0.1); const double wet = sky.wet;
	if (at == At::Photo) { Turn += k.turn * dt * 1.5; Tilt = clampd(Tilt + k.tilt * dt, -0.12, 1.4); Far = clampd(Far * std::exp(k.zoom * dt), 3.5, 60); const Vec he = scene.him.riderAt.point(scene.him.pose.bone[Torso].at); scene.eye = { he + Vec{ std::sin(Turn) * std::cos(Tilt), std::sin(Tilt), std::cos(Turn) * std::cos(Tilt) } * Far, he, 0, 40 }; scene.eye.at.y = std::max(0.5, scene.eye.at.y); if (k.photo || k.back || k.menu) { at = At::Riding; show(0); } return; }
	if (at == At::Replay) {
		if (k.left || k.right) { tape.at = clampd(tape.at + (k.left ? -1 : 1), 0, tape.length()); } if (k.up || k.down) { tape.automatic = false; tape.angle = (tape.angle + (k.up ? 1 : Tape::Angles - 1)) % Tape::Angles; } if (k.ok) tape.still = !tape.still;
		scene = tape.play(dt); if (k.replay || k.back || k.menu) { tape.automatic = true; at = page == "result" || Under == At::Title ? (Under == At::Title ? At::Title : At::Menu) : At::Riding; show(0); draw(); } return;
	}
	if (at == At::Title || at == At::Menu) {
		const auto step = [this](int by) { const int n = static_cast<int>(rows.size()); do row = (row + by + n) % n; while (rows[static_cast<std::size_t>(row)].head); };
		if (k.up) step(-1); if (k.down) step(1);
		const Row now = rows[static_cast<std::size_t>(row)]; if (k.left && now.left) now.left(); else if (k.right && now.right) now.right(); else if (k.ok && now.can && now.does) now.does(); else if (k.back || (k.menu && at == At::Menu)) { if (page != "main") rows.back().does(); else if (at == At::Menu) ride(); }
		sky.tick(at == At::Title ? dt : dt * 0.5, Luck, events); if (at == At::Title) play(dt, {}, {}); show(dt);
	} else {
		if (k.photo) { at = At::Photo; Turn = placeAt(game.d).yaw + 0.9; Tilt = 0.12; Far = 12; return; } if (k.replay && tape.length() > 2) { tape.rewind(); at = At::Replay; return; } if (k.menu || k.back) { at = At::Menu; Under = At::Riding; go("main"); draw(); return; }
		if (k.view) game.view = static_cast<View>((game.view + 1) % Views); if (k.sky && !run) { const int n = (static_cast<int>(get("sky")) + 1) % 5; set("sky", n); sky.choose(n, false); say(Happened::Star, SkyName[n]); }
		const bool frozenSky = sky.moves; if (run) sky.moves = false; sky.tick(dt, Luck, events); sky.moves = frozenSky; play(dt, c, k); show(dt); if (at == At::Riding) tape.record(dt, scene);
	}
	if ((wet > 0.5) != (sky.wet > 0.5)) { game.set.tune.grip = sky.wet > 0.5 ? 0.86 : 1; game.ride.fit(game.set.bike, game.set.tune); }
}
} // namespace rb
