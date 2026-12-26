// The game round the riding model: see RideGame.h. The numbers are the web game's (js/main.js, js/traffic.js).
#include "RideGame.h"
#include <cstdio>

namespace rb {
int clipLength(int clip); double clipRate(); Frame clipBone(int clip, double picture, int bone); Vec hinge(int bike, int part); double rakeOf(int bike);
namespace {
constexpr double Step = 1.0 / 120;
const Vec AxisX{ 1, 0, 0 }, AxisY{ 0, 1, 0 }, AxisZ{ 0, 0, 1 };
double ease(double k, double dt) { return 1 - std::exp(-k * dt); }
double smooth(double t) { return t * t * (3 - 2 * t); }
Quat blend(const Quat& a, const Quat& b, double k) { const double s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -1 : 1; return Quat{ mix(a.x, b.x * s, k), mix(a.y, b.y * s, k), mix(a.z, b.z * s, k), mix(a.w, b.w * s, k) }.unit(); }
Vec blend(const Vec& a, const Vec& b, double k) { return a + (b - a) * k; }
const char* const GroundTrick[8] = { "Knee knocker", "One leg", "No hands", "Hand drag", "Seat stand", "High chair", "Side saddle", "Lay back" };
const char* const AirTrick[8] = { "Heel clicker", "Can-can", "Superman", "No hander", "Tsunami", "Cliffhanger", "Nac-nac", "Rock solid" };
constexpr double Lanes[2] = { 7, 21 }, SemiAhead = 18.4;
constexpr int Drag = 3;
enum Move { MoveRide, MoveFast, MoveBrake, MoveWheelie, MoveTrick, MoveAir = 12, MoveAirTrick, MoveFlip = 21 }; // as in Shapes.inl
const Vec NeckRest{ 0, 4.35, -0.03 };
}
const KindInfo& kindInfo(int kind) {
	static const KindInfo all[CarKinds] = { { "sedan", 7.2, 2.78, 4.35, 4.4, 7, 6, false }, { "hatch", 6.3, 2.68, 4.6, 4.2, 7, 3, false }, { "suv", 7.1, 2.9, 5.3, 4, 6.6, 5, false }, { "pickup", 8.7, 2.94, 5.8, 4, 6.3, 3, false },
		{ "van", 8.9, 2.94, 7.9, 3, 5.8, 2, false }, { "box", 12.4, 3.55, 10.4, 2.1, 5, 2, true }, { "semi", 29, 3.75, 12.4, 1.5, 4.4, 2, true }, { "cop", 7.4, 2.78, 4.65, 4.4, 7, 0, false } };
	return all[kind];
}

RideGame::RideGame(const Settings& s) {
	std::vector<int> deck; for (int k = 0; k < CarKinds; k++) for (int n = 0; n < kindInfo(k).share; n++) deck.push_back(k);
	for (int i = 0; i < 20; i++) { Car c; c.dir = i % 9 < 5 ? 1 : -1; c.kind = deck[static_cast<std::size_t>(std::fmod(i * 0.618034, 1.0) * static_cast<double>(deck.size()))]; cars.push_back(c); }
	for (int i = 0; i < 3; i++) { Car c; c.kind = CopCar; cars.push_back(c); }
	choose(s); d = 700;
	for (Car& c : cars) send(c, true);
}
void RideGame::choose(const Settings& s) { set = s; ride.fit(set.bike, set.tune); recover(); events.clear(); }
void RideGame::place(double along, double across, double speed) { d = wrapD(along); x = across; heading = 0; ride.reset(speed); WasAir = 0; score = {}; for (Car& c : cars) send(c, true); }

Frame RideGame::road(double along, double across, double turned) const { const Place p = placeAt(along); return { { p.x + across * std::cos(p.yaw), 0, p.z - across * std::sin(p.yaw) }, Quat::about(AxisY, p.yaw + turned) }; }
double RideGame::floorAt(double along, double across) const { Spot o; ground(along, across, o); return o.h; }

void RideGame::tick(double dt, const Controls& c) {
	const double real = std::min(dt, 0.1); dt = real * Pace; Pace += (slow - Pace) * std::min(1.0, real * (slow < 1 && !crashed ? 9 : 1.6)); clock += dt;
	const double stop = clampd(c.brake, 0, 1), gas = clampd(c.throttle, 0, 1) * (1 - stop);
	input.throttle += (gas - input.throttle) * ease(12, dt); input.brake += (stop - input.brake) * ease(12, dt);
	input.steer += (clampd(c.steer, -1, 1) - input.steer) * ease(14, dt); input.weight += (clampd(c.weight, -1, 1) - input.weight) * ease(18, dt);
	for (int i = 0; i < 8; i++) Held[i] = c.trick[i];
	if (!crashed) for (Spare += dt; Spare >= Step && !crashed; Spare -= Step) step();
	if (crashed) {
		if ((CrashTimer -= dt) <= 0) recover();
		else { Bike.step(dt); Doll.step(dt); if (std::max(Bike.hit, Doll.hit) > 7) tell(Happened::Thump, {}, std::min(1.0, std::max(Bike.hit, Doll.hit) / 60)); }
	}
	traffic(dt);
	if (crashed) drawCrash(); else { drawBike(dt); drawRider(dt); }
	placeCamera(dt);
}

// ---------------------------------------------------------------- riding along the highway
void RideGame::guide() {
	const RideState& s = ride.S; const bool eager = set.help && s.air <= 0 && std::abs(input.steer) < 0.2;
	input.pull = 0; input.onRoad = true; input.heading = heading; input.roomLeft = input.roomRight = 1e9;
	if (pilot) { input.pull = pull; return; }
	if (!set.help) return;
	input.roomLeft = crossRoom((Edge - 0.6 + x) / Units); input.roomRight = crossRoom((Edge - 0.6 - x) / Units); // a hard swerve ends beside the barrier and not in it
	if (!eager) return;
	for (const Ramp& r : ramps()) { const double a = gap(d, r.d); if (a > -r.kind.whole * 3 && a < std::max(130.0, s.speed * 2) && std::abs(x - r.x) < 6.8) { input.pull = clampd((r.x - x) / Units * 1.8, -4, 4); return; } }
}
bool RideGame::follow() { // true if that ended in a crash
	RideState& s = ride.S;
	if (s.air <= 0) heading += s.yaw * Step;
	else if (s.air > 0.1) { // a long flight bends back to come down on the road
		const double fast = std::max(s.speed, s.owed * Units), reach = (s.speed + fast) / 2 * s.left, out = sgn(heading), most = std::asin(clampd(std::max(0.0, Edge - 5 - x * out) / std::max(reach, 1.0), 0, 1));
		heading -= out * std::max(0.0, std::abs(heading) - most) * Step * 4;
		if (set.help) heading *= 1 - Step * 3;
	}
	d = wrapD(d + s.speed * std::cos(heading) * Step * (placeAt(d).bend ? Radius / (Radius + x) : 1));
	const double was = x; x += s.speed * std::sin(heading) * Step;
	if (std::abs(x - was) > 1e-5) { // into the side of a ramp
		const double at = d + ride.P.cgAhead * Units, foot = s.height - ride.Stand - 0.125;
		if (floorAt(at, x) > std::max(foot + 0.4, floorAt(at, was) + 0.3)) { x = was; heading *= -0.3; s.speed *= 0.96; Shake = std::max(Shake, 0.25); tell(Happened::Thump, {}, 0.35); }
	}
	if (std::abs(x) > Edge) {
		const double into = s.speed * std::sin(heading) * sgn(x); x = sgn(x) * Edge;
		if (into > 24) { crash("Into the barrier", sgn(x)); return true; }
		if (into > 1) { heading *= -0.25; s.speed *= 0.94; Shake = std::max(Shake, 0.25); tell(Happened::Thump, {}, 0.35); }
	}
	return false;
}
void RideGame::move(const std::string& name, double worth, const std::string& more) { const double paid = score.add(name, worth); tell(Happened::Move, name + more, paid); }
void RideGame::tricks(double dt) {
	const RideState& s = ride.S; const bool up = wheelie() && s.air <= 0, high = s.air > 0.18, can = high ? s.left > (set.help ? 0.42 : 0.05) : s.air <= 0 && s.speed > 8;
	if (Doing >= 0 && (!Held[Doing] || !can || DoingAir != high)) Doing = -1;
	for (int i = 0; i < 8; i++) {
		if (!Held[i]) Spent[i] = false;
		if (!Held[i] || Spent[i] || !can || i == Doing) continue;
		if (Doing >= 0) Spent[Doing] = true;
		Doing = i; DoingAir = high; DoingFor = 0; Paid = false; Knocks = 0; tell(Happened::Swoosh, {}, 0.3);
	}
	Paying = 0; input.trick = input.noHands = 0;
	if (Doing >= 0) {
		const double before = DoingFor; DoingFor += dt; const char* name = (DoingAir ? AirTrick : GroundTrick)[Doing];
		if (DoingAir || (up && (Doing != Drag || Hung > 0.8))) {
			if (!Paid && DoingFor > 0.35) { Paid = true; move(name, (DoingAir ? 45 : 18) * (Doing > 3 ? 1.5 : 1)); }
			if (!DoingAir && Paid) Paying = 1;
			if (!DoingAir && Doing == 0 && std::floor(DoingFor * 2.4) > std::floor(before * 2.4)) { Knocks++; tell(Happened::Knock, {}, Knocks); score.cash += 4 * score.multiplier(); }
		}
		if (!DoingAir) { input.trick = Paying; input.noHands = Doing == 2 || Doing == 7 ? 1 : 0; }
	}
	input.hang = clampd(Hung, 0, 1); input.palm = Hung > 0.8 && up ? 1 : 0;
}
void RideGame::step() {
	RideState& s = ride.S; guide();
	ride.step(input, motor(), fender, Step, set.help, [this](double u, Spot& o) { ground(d + u * Units, x, o); });
	if (follow()) return;
	if (nitro > 0 && s.air <= 0) { const double most = motor().top * set.tune.top * 1.28; if (s.speed < most) s.speed += std::min(17.0 * nitro * Step, most - s.speed); Rush = std::max(Rush, 0.75 * nitro); }
	if (s.boost && !Boosted) { Boosted = true; tell(Happened::Boost); }
	else if (Boosted && !s.boost && (s.air > 0 || s.lift == 0)) { Boosted = false; if (s.air > 0) { Rush = 1; tell(Happened::Launch); } }
	if (s.scraping && s.speed > 3 && fender > 0) {
		Wear += fenderWear(s, Step);
		if (Wear >= 1) { Wear -= 1; fender = std::max(0.0, fender - 1); if (fender == 0) tell(Happened::FenderGone, "Fender snapped"); }
	}
	if (s.landing > 0.5) { const double hard = std::min(s.landing, 9.0); Shake = std::max(Shake, std::min(0.9, hard * 0.12)); SwayV.y -= hard * 1.1; tell(Happened::Landing, {}, hard / 9); }
	if (s.looped) return crash("Looped out");
	if (s.endo) return crash("Over the bars");
	if (*s.crashed) return crash(s.crashed);
	if (s.air <= 0 && WasAir > 0.3 && Doing >= 0 && DoingAir && DoingFor > 0.3) return crash("Landed mid-trick");
	if (s.trick.any) {
		const Landed t = s.trick; events.push_back({ Happened::Flew, {}, t.air, t }); std::string name; const double worth = score.judge(t, name);
		if (worth > 5) {
			if (t.clean) s.speed = std::max(s.speed, std::min(motor().top * set.tune.top * 0.85, s.speed + 7.0 * (1 + std::abs(t.flips))));
			if (!name.empty()) { move(name, worth, t.clean ? " to wheelie" : ""); if (t.clean) Kick = 1; } else if (score.active) { score.cash += worth; score.down = 0; }
		}
	}
	WasAir = s.air; tricks(Step);
	const int way = s.air > 0 || s.speed < 20 ? 0 : s.lean > 0.36 ? 1 : s.lean < -0.36 ? -1 : 0; // swerves: a full lean one way and then the other
	Swing.since += Step; if (Swing.since > 1.5 || Swing.held > 2) Swing.row = 0;
	if (way) {
		const bool swung = way == -Swing.side && Swing.since < 1.5; Swing.held = way == Swing.side ? Swing.held + Step : 0; Swing.side = way; Swing.since = 0;
		if (swung) { Swing.row++; tell(Happened::Swoosh, {}, 0.5); if (wheelie()) move("Swerve", 8 + Swing.row * 2, Swing.row > 1 ? " x" + std::to_string(Swing.row) : ""); }
	}
	if (!wheelie()) Swing.row = 0;
	score.cash += wheelie() ? 14 * Paying * score.multiplier() * clampd(s.speed / 50, 0.4, 2) * (s.scraping ? 1.5 : 1) * Step : 0;
	const Banked b = score.step(s, Step);
	if (b.any) { cash += b.cash; const bool record = b.longest > best; if (record) best = b.longest; char text[64]; if (record) std::snprintf(text, sizeof text, "New best %.1fs", b.longest); else if (b.mult > 1) std::snprintf(text, sizeof text, "x%d combo", b.mult); else std::snprintf(text, sizeof text, "Landed"); tell(Happened::Paid, text, b.cash); }
}

// ---------------------------------------------------------------- crashing
void RideGame::crash(const char* why, double wall) {
	RideState& s = ride.S; if (crashed) return;
	drawBike(0); drawRider(0); crashed = true; CrashTimer = 3; if (!set.calm) Pace = 0.3;
	tell(Happened::Crash, why, std::floor(score.cash)); score = {}; Swing = {}; Doing = -1; Shake = 1;
	const double yaw = placeAt(d).yaw - heading; const Vec go{ -std::sin(yaw), 0, -std::cos(yaw) }, v = go * s.speed, across = Quat::about(AxisY, yaw - s.turn).turn(AxisX);
	Vec spin = across * s.pitchVel; spin.y = -s.turnVel; Vec man = v; man.y = s.rise * Units; Vec machine = man; const Vec swing = spin;
	const bool car = why == std::string("Hit a car");
	if (car) { machine = machine * -0.15; machine.y += 6; spin += across * -5; spin.y += 3; man = man * 0.8; man.y += 17; }
	if (wall != 0) { const Vec out = Quat::about(AxisY, placeAt(d).yaw).turn({ wall, 0, 0 }); machine += out * (-1.35 * machine.dot(out)); spin += go * ((out.dot(across) < 0 ? -1 : 1) * 5); man.y += 8; }
	if (s.endo) man.y += 4;
	if (s.slide > 0.5) spin += go * (sgn(s.lean) * 5);
	spin += go * ((chance() < 0.5 ? 1 : -1) * between(1.2, 2.8)); spin.y += between(-1, 1);
	const bool small = set.bike == 1; Middle = small ? Vec{ 0, 0.62, -1.95 } : Vec{ 0, 0.95, -2.1 };
	std::vector<Vec> hull = small ? std::vector<Vec>{ { 0, -0.94, 0 }, { 0, -0.66, 0.66 }, { 0, -0.94, -3.78 }, { 0, -0.66, -4.44 }, { 0, 0, -4.71 }, { 0, 0, 0.94 }, { 1.18, 2.34, -2.63 }, { -1.18, 2.34, -2.63 }, { 0.68, 0.04, -1.31 }, { -0.68, 0.04, -1.31 }, { 0, 1.5, 1.08 }, { 0, 1.7, -0.36 }, { 0, 2.1, -3.04 }, { 0.27, 1, -2.3 }, { -0.27, 1, -2.3 } }
		: std::vector<Vec>{ { 0, -1, 0 }, { 0, -0.7, 0.7 }, { 0, -1, -4.4 }, { 0, -0.7, -5.1 }, { 0, 0, -5.4 }, { 0, 0, 1 }, { 1.15, 2.75, -2.85 }, { -1.15, 2.75, -2.85 }, { 0.55, 0.1, -1.55 }, { -0.55, 0.1, -1.55 }, { 0, 2, 1 }, { 0, 2.1, -0.4 }, { 0, 2.6, -3.3 }, { 0.4, 1.6, -2.4 }, { -0.4, 1.6, -2.4 }, { 0.2, 1.8, -4.9 }, { -0.2, 1.8, -4.9 } };
	for (Vec& p : hull) p = p - Middle;
	const Vec centre = bikeAt.point(Middle); Bike.start({ centre, bikeAt.turn }, std::move(hull), machine, spin, small ? 1.28 : 1.45);
	// He keeps every bit of motion he had.
	const Frame* b = rider.bone; const Vec local[Joints] = { b[Torso].at, b[Torso].at + b[Torso].turn.turn(NeckRest - boneRest(Torso)), b[Head].at, b[UpperArmR].at, b[UpperArmL].at, b[ForeArmR].at, b[ForeArmL].at, b[HandR].at, b[HandL].at, b[ThighR].at, b[ThighL].at, b[ShinR].at, b[ShinL].at, b[FootR].at, b[FootL].at };
	Vec joints[Joints], speeds[Joints]; for (int i = 0; i < Joints; i++) { joints[i] = bikeAt.point(local[i]); joints[i].y = std::max(joints[i].y, 0.3); speeds[i] = man + swing.cross(joints[i] - centre); }
	Doll.start(joints, speeds);
	for (int i = 0; i < Bones; i++) BoneTurn[i] = bikeAt.turn * b[i].turn;
	drawCrash(); // to learn which way each bone lay
}
void RideGame::recover() {
	crashed = false; Pace = 1; ride.reset(0); x = 7; heading = 0; Lean = Corner = Counter = Hung = Rush = Kick = 0; Doing = -1; Boosted = false; WasAir = 0; Pivot = ride.Up; Clip = -1; Sway = SwayV = {}; WasLean = WasSpeed = 0; Spare = 0; score = {}; fender = fender > 0 ? fender : 100;
	for (Car& c : cars) if (c.on && std::abs(c.x - x) < 6 && std::abs(gap(c.d, d)) < kindInfo(c.kind).len + 45) send(c, false);
	tell(Happened::Recover); drawBike(0); drawRider(0);
}
void RideGame::drawCrash() {
	bikeAt.turn = Bike.turn; bikeAt.at = Bike.position - Bike.turn.turn(Middle);
	const Vec* j = Doll.now; const Vec right = j[ShoulderR] - j[ShoulderL], up = j[Neck] - j[Pelvis], across = j[HipR] - j[HipL];
	Frame now[Bones]; const auto lay = [&now](int bone, const Vec& at, const Vec& along, const Vec& side) { now[bone] = { at, Quat::basis(along, side) }; };
	lay(Torso, j[Pelvis], up, right); lay(Head, j[Skull], j[Skull] - j[Neck], right);
	for (int k = 0; k < 2; k++) {
		const int o = k * (UpperArmL - UpperArmR); const Vec sh = j[ShoulderR + k], e = j[ElbowR + k], w = j[WristR + k], h = j[HipR + k], n = j[KneeR + k], a = j[AnkleR + k];
		lay(UpperArmR + o, sh, sh - e, right); lay(ForeArmR + o, e, e - w, right); lay(HandR + o, w, e - w, right);
		lay(ThighR + o, h, h - n, across); lay(ShinR + o, n, n - a, across); lay(FootR + o, a, blend((n - a).unit(), up.unit(), 0.35), across);
	}
	riderAt = { j[Pelvis], {} };
	if (CrashTimer >= 3) for (int i = 0; i < Bones; i++) BoneAt[i] = now[i].turn;
	for (int i = 0; i < Bones; i++) rider.bone[i] = { now[i].at - j[Pelvis], (now[i].turn * BoneAt[i].back() * BoneTurn[i]).unit() };
	const Frame part = bikeAt; rearAt = part * Frame{ hinge(set.bike, 0), Quat::about(AxisX, Spun) };
	const Frame fork = part * Frame{ hinge(set.bike, 2), Quat::about(AxisX, rakeOf(set.bike)) * Quat::about(AxisY, Bars) }; barsAt = fork;
	frontAt = fork * Frame{ Quat::about(AxisX, -rakeOf(set.bike)).turn(hinge(set.bike, 3) - hinge(set.bike, 2)), Quat::about(AxisX, FrontSpun) }; fenderAt = part * Frame{ hinge(set.bike, 1), {} };
}

// ---------------------------------------------------------------- the bike as it is drawn
void RideGame::drawBike(double dt) {
	const RideState& s = ride.S; const Physics& p = ride.P;
	Spun -= s.rearSpin / p.wheelRadius * dt; FrontSpun -= s.frontSpin / p.wheelRadius * dt; Spun = std::fmod(Spun, Tau); FrontSpun = std::fmod(FrontSpun, Tau);
	const double lifted = s.air > 0 ? 0 : clampd((s.rel - 0.22) / 0.3, 0, 1), stepOut = s.slide * std::tanh(s.lean * 8); Counter += (lifted - Counter) * std::min(1.0, dt * 6);
	Hung += ((Doing == Drag && !DoingAir ? 1 : 0) - Hung) * std::min(1.0, dt * 5);
	// Steers into the lean; on the back wheel the front one, up in the air, turns the other way.
	const double free = (stepOut * 1.2 - s.lean * 0.5 / (1 + s.speed / 40)) * (1 - Counter) + clampd(s.leanVel * 0.035, -0.2, 0.2) * (1 - Counter * 0.5) + 0.82 * std::tanh(s.lean * 1.9) * Counter + clampd(s.shakeVel * 0.05, -0.35, 0.35);
	Bars = free + (-1.12 - free) * Hung;
	const double bend = s.air <= 0 && placeAt(d + s.speed * 0.25).bend ? std::min(0.4, 0.7 * std::atan(s.speed * s.speed / (Radius * G * Units))) : 0; Corner += (bend - Corner) * std::min(1.0, dt * 5);
	Lean = s.lean - Corner; const double much = std::abs(Lean); Lean = sgn(Lean) * (much < 0.6 ? much : 0.6 + 0.3 * std::tanh((much - 0.6) / 0.3));
	const double tilt = s.shake, floor_ = floorAt(d + p.cgAhead * Units, x); Pivot += ((s.air > 0 ? 0.5 : s.height - floor_) - Pivot) * std::min(1.0, dt * 10);
	const auto shift = [](double y, double z) { return Frame{ { 0, y, z }, {} }; }; const auto spin = [](const Vec& axis, double angle) { return Frame{ {}, Quat::about(axis, angle) }; };
	bikeAt = road(d, x, -heading - stepOut) * shift((s.height - Pivot) * Units, -p.cgAhead * Units) * spin(AxisZ, -Lean - tilt) * shift(Pivot * Units, 0) * spin(AxisY, -s.turn - tilt * 0.5) * spin(AxisX, s.pitch) * shift(-s.above * Units, s.ahead * Units);
	bikeAt.turn = bikeAt.turn.unit();
	const int b = set.bike; rearAt = bikeAt * Frame{ hinge(b, 0) + Vec{ 0, s.squat * Units, 0 }, Quat::about(AxisX, Spun) };
	barsAt = bikeAt * Frame{ hinge(b, 2), Quat::about(AxisX, rakeOf(b)) * Quat::about(AxisY, Bars) };
	frontAt = barsAt * Frame{ Quat::about(AxisX, -rakeOf(b)).turn(hinge(b, 3) - hinge(b, 2)) + Vec{ 0, s.dive * Units, 0 }, Quat::about(AxisX, FrontSpun) };
	double fold = (1 - fender / 100) * 0.62 + (s.scraping ? 0.07 + std::sin(clock * 70) * 0.04 : 0); const Vec tip{ 0, p.tail[1] * Units - hinge(b, 1).y, -p.tail[0] * Units };
	for (int i = 0; i < 24 && s.air <= 0; i++, fold += 0.04) if ((Quat::about(AxisX, s.rel).turn(Quat::about(AxisX, -fold).turn(tip) + hinge(b, 1))).y > -p.wheelRadius * Units) break;
	fenderAt = bikeAt * Frame{ hinge(b, 1), Quat::about(AxisX, -fold) }; riderAt = bikeAt;
}

// ---------------------------------------------------------------- the rider: a recorded move, pushed about by what the bike does under him
int RideGame::clip() const {
	const RideState& s = ride.S;
	if (s.air > 0.12) return Doing >= 0 && DoingAir ? MoveAirTrick + Doing : std::abs(s.pitchVel) > 2.5 ? MoveFlip : MoveAir;
	if (Doing >= 0 && !DoingAir) return MoveTrick + Doing;
	return s.rel > 0.3 ? MoveWheelie : input.brake > 0.5 && s.speed > 10 ? MoveBrake : s.speed > 58 ? MoveFast : MoveRide;
}
void RideGame::drawRider(double dt) {
	const RideState& s = ride.S; const int want = clip(); const bool fresh = Clip < 0;
	if (want != Clip) { Clip = want; ClipTime = 0; } else ClipTime += dt;
	const double last = clipLength(Clip) - 1, at = ClipTime * clipRate(); double picture = at;
	if (at > last) { if (Clip >= MoveAir || Clip == MoveBrake) picture = last; else { const double from = Clip >= MoveTrick ? last * 0.45 : 0, span = last - from; picture = last - std::abs(std::fmod(at - last, 2 * span) - (std::fmod(at - last, 2 * span) > span ? 2 * span : 0)); } } // there and back again
	const double near = fresh ? 1 : ease(13, dt);
	for (int i = 0; i < Bones; i++) { const Frame f = clipBone(Clip, picture, i); Raw.bone[i].at = blend(Raw.bone[i].at, f.at, near); Raw.bone[i].turn = blend(Raw.bone[i].turn, f.turn, near); }
	// His weight: down on his legs in a landing, back in a wheelie, and thrown about by swerves and the motor.
	if (dt > 0) {
		const double h = std::min(dt, 0.05), push = clampd((s.speed - WasSpeed) / h / 60, -1, 1), swing = clampd((s.lean - WasLean) / h, -4, 4); WasSpeed = s.speed; WasLean = s.lean;
		const Vec goal{ clampd(-swing * 0.09 - s.lean * 0.18, -0.4, 0.4), -clampd(-s.legs * 1.6, -0.12, 0.42) - 0.04 * std::abs(swing), s.body * 0.4 + push * 0.22 };
		SwayV += (goal - Sway) * (260 * h) - SwayV * std::min(1.0, 15 * h); Sway += SwayV * h; const double far = Sway.length(); if (far > 0.7) { Sway = Sway * (0.7 / far); SwayV = SwayV * 0.5; }
	}
	rider = Raw; Frame* b = rider.bone; const Vec fit = set.bike == 1 ? Vec{ 0, -0.3, 0.2 } : Vec{}, pegs = set.bike == 1 ? Vec{ 0, -0.085, 0.235 } : Vec{};
	const Vec neck = b[Torso].point(NeckRest - boneRest(Torso)), hips = b[Torso].at, hips2 = hips + fit + Sway * 0.6, neck2 = neck + fit + Sway; const Quat lean = Quat::between(neck - hips, neck2 - hips2);
	const auto carry = [&](int bone) { b[bone].at = hips2 + lean.turn(b[bone].at - hips); b[bone].turn = (lean * b[bone].turn).unit(); };
	const Frame turned = Frame{ hinge(set.bike, 2), Quat::about(AxisX, rakeOf(set.bike)) * Quat::about(AxisY, Bars) } * Frame{ hinge(0, 2), Quat::about(AxisX, rakeOf(0)) }.back();
	// Two bones from a fixed end to a fixed end: where the joint between them goes.
	const auto reach = [&b](int first, int second, int third, const Vec& from, const Vec& to) {
		const Vec a0 = b[first].at, m0 = b[second].at, e0 = b[third].at; const bool arm = first == UpperArmR || first == UpperArmL; const double l1 = arm ? 0.99 : (boneRest(first) - boneRest(second)).length(), l2 = arm ? 0.96 : (boneRest(second) - boneRest(third)).length(); Vec way = to - from; const double far = clampd(way.length(), std::abs(l1 - l2) + 0.02, l1 + l2 - 0.01); way = way.unit();
		const Vec end = from + way * far, was = (e0 - a0).unit(); Vec pole = m0 - a0; pole = pole - was * pole.dot(was); pole = Quat::between(was, way).turn(pole); pole = pole - way * pole.dot(way); pole = pole.length() > 1e-4 ? pole.unit() : way.cross(AxisX).unit();
		const double along = (l1 * l1 + far * far - l2 * l2) / (2 * far); const Vec mid = from + way * along + pole * std::sqrt(std::max(0.0, l1 * l1 - along * along));
		b[first] = { from, (Quat::between(m0 - a0, mid - from) * b[first].turn).unit() }; b[second] = { mid, (Quat::between(e0 - m0, end - mid) * b[second].turn).unit() }; b[third].at = end;
	};
	Vec from[4]; const int limb[4] = { UpperArmR, UpperArmL, ThighR, ThighL };
	for (int i = 0; i < 4; i++) from[i] = hips2 + lean.turn(b[limb[i]].at - hips);
	for (int i = 0; i < 4; i++) {
		const int first = limb[i]; Frame end = b[first + 2]; Vec to = end.at;
		if (i < 2) { // a hand that is on the bars goes with them
			const Vec grip = hinge(0, 4), mine{ i ? -grip.x : grip.x, grip.y, grip.z }; const double on = smooth(clampd(1 - ((to - mine).length() - 0.55) / 0.5, 0, 1)); const Frame with = turned * end;
			to = blend(to + (from[i] - Raw.bone[first].at), with.at, on); end.turn = blend(end.turn, with.turn, on);
		} else { const double on = smooth(clampd(1 - ((to - Vec{ i == 2 ? 0.55 : -0.55, 0.15, -1.35 }).length() - 0.9) / 0.7, 0, 1)); to = blend(to + (from[i] - Raw.bone[first].at), to + pegs, on); }
		reach(first, first + 1, first + 2, from[i], to); b[first + 2].turn = end.turn;
	}
	carry(Head); carry(Torso);
}

// ---------------------------------------------------------------- traffic
double RideGame::home(const Car& c, int lane) const { return c.dir * (Lanes[lane] + (kindInfo(c.kind).heavy ? 1.3 * lane : 0)); }
Frame RideGame::carAt(const Car& c, double ahead) const { Frame f = road(c.d + c.dir * ahead, c.x, (c.dir < 0 ? Tau / 2 : 0) + c.tilt); return f; }
void RideGame::send(Car& c, bool anywhere) {
	const KindInfo& k = kindInfo(c.kind); const double v = ride.S.speed;
	c.on = c.passed = c.braking = false; c.to = -1; c.path = c.a = c.held = c.quiet = c.tap = c.hit = c.still = c.tilt = 0; c.since = 9; c.think = between(0, 2); c.headway = between(0.95, 1.7); c.room = between(5, 8); c.eager = between(0.5, 1.4);
	if (!set.traffic) return;
	if (c.kind == CopCar) { c.chase = c.bust = c.out = c.slip = 0; c.flank = 0; c.seen = false; if (anywhere || CopRest > 0 || &c - cars.data() >= 20 + std::min(1, cops)) return; }
	for (int tries = 0; tries < 14; tries++) {
		const bool late = !anywhere && c.dir > 0 && v < 27 && chance() < 0.6; const double at = anywhere ? between(-220, 1440) : late ? -230 : between(1000, 1460);
		if (anywhere && at > (c.dir > 0 ? -70 : -40) - k.len && at < (c.dir > 0 ? 130 : 260) + k.len) continue;
		const int lane = k.heavy || chance() >= 0.52 ? 1 : 0; const double there = wrapD(d + at); bool taken = false;
		for (const Car& o : cars) if (&o != &c && o.on && o.dir == c.dir && (o.lane == lane || o.to == lane) && std::abs(gap(o.d, there)) < kindInfo(o.kind).len + k.len + 34) taken = true;
		if (taken) continue;
		c.lane = lane; c.d = there; c.on = true; c.want = k.heavy ? between(26, 30) : lane ? between(28, 35) : between(33, 41); c.v = c.want * 0.96; c.x = home(c, lane);
		return;
	}
}
double RideGame::leader(const Car& c, int lane, double& speed) const { // how much room there is to whatever is next in that lane
	const KindInfo& k = kindInfo(c.kind); double room = 1e9; speed = 0; const auto see = [&](double along, double len, double v) { const double to = c.dir * gap(c.d, along); if (to > 0 && to - k.len - len < room) { room = to - k.len - len; speed = v; } };
	for (const Car& o : cars) if (&o != &c && o.on && o.dir == c.dir && (o.lane == lane || o.to == lane)) see(o.d, kindInfo(o.kind).len, o.v);
	for (const Other& o : others) if (std::min(std::abs(o.x - home(c, lane)), std::abs(o.x - c.x)) < 0.6 + k.wide + 0.45) see(o.d + 2.2, 2.8, c.dir * o.v);
	const double off = std::min(std::abs(x - home(c, lane)), std::abs(x - c.x)); if ((ride.S.air <= 0 || crashed) && off < 0.6 + k.wide + 0.45) see(d + 2.2, 2.8, crashed ? 0 : c.dir * ride.S.speed);
	return room;
}
bool RideGame::clear(const Car& c, int lane) const {
	const KindInfo& k = kindInfo(c.kind);
	for (const Ramp& r : ramps()) if (r.x == c.dir * 14.0) { const double u = c.dir * gap(c.d, r.d + (c.dir > 0 ? 0 : r.kind.whole * 3)); if (u > -r.kind.whole * 3 - k.len - 25 && u < c.v * 6.5 + 45) return false; }
	const auto fits = [&](double to, double len, double v) { const double room = std::abs(to) - len - k.len; return to > 0 ? room > 6 + c.v * 0.55 + std::max(0.0, c.v - v) * 2.6 : room > 7 + v * 0.45 + std::max(0.0, v - c.v) * 3.2; };
	for (const Car& o : cars) if (&o != &c && o.on && o.dir == c.dir && (o.lane == lane || o.to == lane) && !fits(c.dir * gap(c.d, o.d), kindInfo(o.kind).len, o.v)) return false;
	return std::abs(x - home(c, lane)) > k.wide + 3 || fits(c.dir * gap(c.d, d), 2.8, c.dir * ride.S.speed);
}
void RideGame::drive(Car& c, double dt) {
	const KindInfo& k = kindInfo(c.kind); double v = 0, room = leader(c, c.lane, v); if (c.to >= 0) { double v2 = 0; const double other = leader(c, c.to, v2); if (other < room) { room = other; v = v2; } }
	const auto press = [&](double r, double w) { const double free = 1 - std::pow(c.v / c.want, 4); if (r > 1e8) return k.go * free; const double near = c.room + std::max(0.0, c.v * c.headway + c.v * (c.v - w) / (2 * std::sqrt(k.go * k.stop))); return k.go * (free - std::pow(near / std::max(r, 0.5), 2)); };
	double a = press(room, v);
	if (c.tap > 0) { c.tap -= dt; a = std::min(a, -4.0); }
	if (c.hit > 0) { c.hit -= dt; a = std::min(a, -13.0); }
	c.quiet -= dt; c.held = room < 40 && c.v < c.want * 0.7 ? c.held + dt : 0;
	if (c.held > 3.5 && c.quiet < 0) { c.quiet = between(5, 11); tell(Happened::Horn, {}, clampd(1.2 - std::abs(gap(d, c.d)) / 170, 0, 1)); }
	if (v < -5 && room / (c.v - v) < 2.6) { a = std::min(a, -9.0); if (c.quiet < 0) { c.quiet = 4; tell(Happened::Horn, {}, 1); } } // he is coming straight at them
	a = clampd(a, -25, k.go); c.a += (a - c.a) * std::min(1.0, dt * (a < -10 ? 14 : 5)); c.v = std::max(0.0, c.v + c.a * dt); if (c.v == 0 && c.a < 0) c.a = 0;
	c.still = c.v < 0.5 ? c.still + dt : 0; c.braking = c.a < -1.9 || c.v < 0.2; c.d = wrapD(c.d + c.dir * c.v * dt); c.since += dt;
	const double was = c.x;
	if (c.to >= 0) { c.path += dt / 3.6 * clampd(c.v / 14, 0, 1); c.x = mix(home(c, c.lane), home(c, c.to), smooth(std::min(1.0, c.path))); if (c.path >= 1) { c.lane = c.to; c.to = -1; c.path = c.since = 0; } }
	else {
		c.x = home(c, c.lane);
		if ((c.think -= dt) <= 0) {
			c.think = between(0.6, 1.5); double v2 = 0; const int lane = 1 - c.lane;
			if (!k.heavy && c.since > 6 && c.hit <= 0) { const double other = leader(c, lane, v2); const bool stuck = room < 30 + c.v * 2.2 && v < c.want * 0.9 && press(other, v2) - press(room, v) > 0.5 / c.eager, over = c.lane == 0 && c.since > 14 && other > c.v * 5 && chance() < 0.12; if ((stuck || over) && clear(c, lane)) { c.to = lane; c.path = 0; } }
		}
	}
	c.tilt = c.v > 1 && dt > 0 ? c.tilt + (clampd(-(c.x - was) * c.dir / (c.v * dt), -0.2, 0.2) - c.tilt) * std::min(1.0, dt * 6) : c.tilt;
}
void RideGame::traffic(double dt) {
	if (!set.traffic) { for (Car& c : cars) c.on = false; return; }
	CopRest -= dt;
	for (Car& c : cars) { if (c.kind == CopCar) { patrol(c, dt); continue; } const double len = kindInfo(c.kind).len, away = c.on ? gap(d, c.d) : -1e9; if (away < -260 - len || away > 1560 || (c.still > 12 && std::abs(away) > 170)) { send(c, false); if (!c.on) continue; } drive(c, dt); }
	if (!crashed) meetings();
}
// ---------------------------------------------------------------- the police (js/police.js)
bool RideGame::chased() const { for (const Car& c : cars) if (c.on && c.chase > 0) return true; return false; }
void RideGame::callOff() { for (Car& c : cars) if (c.kind == CopCar) c = [] { Car n; n.kind = CopCar; return n; }(); CopRest = 25; }
void RideGame::chaseNow() { // one right behind him with its lights on
	for (Car& c : cars) if (c.kind == CopCar && !c.on) { c = {}; c.kind = CopCar; c.on = true; c.d = wrapD(d - 75); c.x = 20; for (int i = 0; i < 18; i++) { const double at = wrapD(d - 70 - 12 * (i / 3)), across = i % 3 == 0 ? 20 : i % 3 == 1 ? 8 : 24; bool taken = false; for (const Car& o : cars) if (&o != &c && o.on && std::abs(gap(o.d, at)) < kindInfo(o.kind).len + 28 && std::abs(o.x - across) < 7) taken = true; if (!taken) { c.d = at; c.x = across; break; } } c.v = std::max(20.0, ride.S.speed); c.chase = 0.01; c.want = 30; tell(Happened::Spotted, "Police behind you"); return; }
}
void RideGame::patrol(Car& c, double dt) {
	if (cops <= 0 && c.chase <= 0) { c.on = false; return; }
	const double away = c.on ? gap(d, c.d) : -1e9;
	if (c.chase <= 0) {
		if (away < -270 || away > 1560 || (c.still > 12 && std::abs(away) > 170)) { send(c, false); if (!c.on) return; }
		drive(c, dt);
		if (!crashed && c.hit <= 0 && ride.S.speed > 15 && wheelie() && std::abs(away) < 75) { c.chase = 0.01; c.to = -1; tell(Happened::Spotted, "Police! Lose them"); }
		return;
	}
	const Happened end = pursue(c, dt);
	if (c.chase > 22 && !c.seen && cops > 1) { c.seen = true; for (Car& o : cars) if (o.kind == CopCar && !o.on) { o = {}; o.kind = CopCar; o.on = true; o.d = wrapD(d - 190); o.x = 6; o.v = ride.S.speed + 12; o.chase = 0.01; tell(Happened::Spotted, "One more behind you"); break; } }
	if (end == Happened::Recover) return;
	const double lasted = c.chase; c.chase = c.bust = c.out = 0; c.lane = 1; c.to = -1; c.want = 30;
	if (end == Happened::Busted) { const double fine = std::min(500.0, std::floor(cash * 0.1)); cash -= fine; tell(end, "Busted", fine); callOff(); return; }
	if (end == Happened::Escaped) c.on = false;
	CopRest = 20; if (!chased()) { const double pay = std::floor(150 + 10 * lasted); cash += pay; tell(end, end == Happened::Wrecked ? "Patrol car wrecked" : "Lost the police", pay); }
}
Happened RideGame::pursue(Car& c, double dt) { // Recover: nothing yet
	const RideState& s = ride.S; const double mine = crashed ? 0 : s.speed, wide = kindInfo(CopCar).wide, len = kindInfo(CopCar).len; constexpr double Side_ = 25;
	c.chase += dt; const double lead = gap(c.d, d), away = std::abs(lead), look = 34 + c.v * 1.7;
	struct Thing { double a, x, wide, len, v; Car* car; }; std::vector<Thing> all, near;
	for (Car& o : cars) if (&o != &c && o.on) all.push_back({ gap(c.d, o.d), o.x, kindInfo(o.kind).wide, kindInfo(o.kind).len, o.dir * o.v, &o });
	for (const Ramp& r : ramps()) all.push_back({ gap(c.d, r.d + r.kind.whole * 1.5), r.x, RampHalf, r.kind.whole * 1.5, 0, nullptr });
	if (lead < len + 7) all.push_back({ lead, x, 1.6, 2.8, mine, nullptr });
	for (const Thing& t : all) if (t.a > -t.len - len - 3 && t.a < look + std::max(0.0, -t.v) * 1.2 + t.len) near.push_back(t);
	const bool beside = std::fmod(c.chase, 13) > 6.5 && mine > 24 && x > 2 && x < Side_ + 2; if (!beside) c.flank = 0; else if (!c.flank) c.flank = x > 13 ? -1 : 1;
	const double aim = beside ? clampd(x + c.flank * 8, -Side_, Side_) : lead < len + 7 ? clampd(x + (c.x < x ? -7 : 7), -Side_, Side_) : clampd(x, -Side_, Side_);
	double line = c.x, least = 1e18;
	for (double to = -Side_; to <= Side_; to += 2.5) {
		double cost = std::abs(to - aim) + std::abs(to - c.x) * 0.7; if (to < 3.5) cost += x > 1 ? 90 + (3.5 - to) * 3 : 10;
		for (const Thing& t : near) { const double room = std::abs(to - t.x) - t.wide - wide; const bool over = (t.x - to) * (t.x - c.x) < 0 && t.a - t.len < len + 8; if (room < 1.1 || over) cost += 60 + 180 * (1 - clampd((t.a - t.len - len) / look, 0, 1)); else if (room < 3) cost += 6; }
		if (cost < least) { least = cost; line = to; }
	}
	const double push = clampd((line - c.x) * 1.9, -1, 1) * std::min(26.0, 3 + c.v * 0.34) * clampd(c.v / 10, 0, 1); c.slip += (clampd((line - c.x) * 1.9, -std::abs(push), std::abs(push)) - c.slip) * std::min(1.0, dt * 5);
	double want = clampd(mine + clampd((lead - (beside ? -3 : 17)) * 0.55, -26, 30), 0, 84);
	const auto stop = [&](double room, double v) { if (room < 60 + c.v) want = std::min(want, std::max(0.0, v) + std::max(0.0, room - 4) * 0.85); };
	for (const Thing& t : near) if (t.a > 0 && std::abs(c.x - t.x) < t.wide + wide + 0.3) stop(t.a - t.len - len, t.v);
	if (lead > 0 && std::abs(c.x - x) < wide + 1.4) stop(lead - len - 3, mine);
	c.a += (clampd((want - c.v) * 3, -34, 15) - c.a) * std::min(1.0, dt * 9); c.v = std::max(0.0, c.v + c.a * dt); c.braking = c.a < -2.5 || c.v < 0.3; c.still = 0;
	c.x = clampd(c.x + c.slip * dt, -Side_ - 1, Side_ + 1); c.d = wrapD(c.d + c.v * dt); c.lane = c.x > 14 ? 1 : 0; c.to = -1; c.tilt += (clampd(c.v > 4 ? -c.slip / c.v : 0, -0.35, 0.35) - c.tilt) * std::min(1.0, dt * 7);
	for (const Thing& t : near) {
		const double room = std::abs(t.a - (c.v - t.v) * dt) - t.len - len; if (!t.car || room > -0.4 || std::abs(c.x - t.x) > t.wide + wide - 0.25) continue;
		if (std::abs(c.v - t.v) > 14) { c.hit = t.car->hit = 5; return Happened::Wrecked; }
		if (t.a > 0) c.v = std::min(c.v, std::max(0.0, t.v));
	}
	c.bust = away < 42 && std::abs(c.x - x) < 22 && mine < 12 ? c.bust + dt : std::max(0.0, c.bust - dt); c.out = away > 210 ? c.out + dt : std::max(0.0, c.out - dt * 2);
	return c.bust > 2.2 ? Happened::Busted : c.out > 4.5 || c.chase > 100 ? Happened::Escaped : Happened::Recover;
}
void RideGame::meetings() {
	const RideState& s = ride.S; const double half = ride.P.wheelbase * Units / 2;
	for (Car& c : cars) {
		if (!c.on) continue;
		const KindInfo& k = kindInfo(c.kind); const double along = std::abs(gap(d, c.d) - half); if (along > k.len + 30) { c.passed = c.passed && along < 200; continue; }
		const double off = std::abs(x - c.x), space = off - k.wide, rush = std::abs(s.speed - c.dir * c.v); const bool beside = space < 0.55 && along < k.len + 2.2, over = s.air > 0 && (s.height - ride.Up + 0.24) * Units > k.tall + 0.2;
		if (beside && !over) { c.hit = 4; crash("Hit a car"); return; }
		if (c.passed) continue;
		if (beside) { c.passed = true; move("Over a car", 40); }
		else if (along < k.len + 1) {
			c.passed = true; if (space < 24 && rush > 8) tell(Happened::Pass, {}, clampd(rush / 110, 0.15, 0.9) * clampd(1.25 - space / 22, 0.12, 1));
			if (space > 6 || s.air > 0 || rush < 10) continue;
			if (space < 3 && c.dir > 0 && chance() < 0.4) c.tap = 0.5; // he made them jump
			if (s.speed < 30 || (!score.active && s.speed < 50)) continue;
			const bool close = space < 2.4; if (close && chance() < 0.6) tell(Happened::Horn, {}, 1); move(close ? "Inches away" : "Close pass", close ? 35 : 15);
		}
	}
}

// ---------------------------------------------------------------- the camera
void RideGame::placeCamera(double dt) {
	const RideState& s = ride.S; const double calm = set.calm ? 0 : 1; Shake *= std::exp(-6 * dt); Kick *= std::exp(-4 * dt); Rush *= std::exp(-1.1 * dt); const double jog = Shake > 0.01 ? Shake * calm : 0; const bool riding = !crashed;
	if (view == Eyes && riding) {
		const bool first = Was != Eyes; Was = Eyes; CamX = x; CamHeading = heading * 0.4; Roll = Cine = Close = 0; CrashRise = 6; const bool high = s.air > 0.1;
		if (first) { Level = s.rel; Glance = heading; Bank = s.lean; }
		if (!high) Level += (std::min(s.rel * (s.rel < 0 ? 0.45 : 0.96), 0.95) - Level) * std::min(1.0, dt * 9); // his neck makes up for the bike's angle
		Glance += (heading * 0.75 - Glance) * std::min(1.0, dt * 7); Bank += (s.lean * calm * 0.42 - Bank) * std::min(1.0, dt * 7);
		const double dip = 0.27 * clampd(1 - Level / 0.6, 0, 1), pitch = s.pitch - Level - 0.16 - dip - (high ? 0 : s.slope * 0.35);
		const Quat q = road(d, x, -Glance - calm * s.turn).turn * Quat::about(AxisZ, -Bank) * Quat::about(AxisX, pitch);
		eye.at = bikeAt.point(rider.bone[Head].at) + q.turn({ 0, 0.42, -0.34 }); eye.at.y = std::max(eye.at.y + std::sin(clock * 93) * jog * 0.07, floorAt(d, x) * Units + 0.6); eye.to = eye.at + q.turn({ 0, 0, -10 });
		const Vec go = (eye.to - eye.at).unit(), flat = go.cross(AxisY).unit(), side = q.turn(AxisX); eye.roll = std::atan2(side.dot(flat.cross(go)), side.dot(flat)); eye.fov = 74 + calm * (s.speed * 0.1 + Kick * 6 + Rush * 9);
		return;
	}
	Was = view; const View from_ = view == Eyes ? Behind : view; const auto near = [dt](double k) { return std::min(1.0, dt * k); };
	CamHeading += (heading * 0.4 - CamHeading) * near(4); CamX += (x - CamX) * near(9); Roll += ((riding ? -s.lean * 0.1 * calm : 0) - Roll) * near(5); Push += (input.throttle * (s.air > 0 ? 0 : 1) - Push) * near(3);
	Close += ((riding && from_ == Behind && s.air <= 0 && Doing >= 0 && DoingFor > 0.15 ? 1 : 0) - Close) * near(2.6); Side += ((riding && from_ != Beside && Hung > 0.1 ? -1 : 0) - Side) * near(3); CamUp += ((s.air > 0 ? 0 : s.rel) - CamUp) * near(3);
	if (riding) { Lift += (std::max(0.0, s.height - ride.Up + (s.air > 0 ? s.rise / 9 : 0)) * Units - Lift) * near(9); Cine += ((s.air > 0.1 && s.air + s.left > 1.3 && s.left > 0.8 && !set.calm && from_ != Beside ? 1 : 0) - Cine) * near(3.2); } else Cine *= std::exp(-3 * dt);
	struct Seat { Vec from, to; }; static const Seat seats[3] = { { { 0.5, 4.5, 9.9 }, { 0, 3.2, -7 } }, { { 3.4, 1.5, 8.5 }, { -0.4, 3.9, -3 } }, { { 13.5, 2.8, -2.6 }, { 0, 2.7, -1.8 } } };
	const Seat show{ { 4.1, 3.1, 7.4 }, { -0.6, 3.6, -4.5 } }, low{ { 2.9 * sgn(Side), 1.45, 5.7 }, { 0.55 * sgn(Side), 2.35, -1.6 } }, wide{ { 10.5, 1.2, 9.5 }, { 0, 4.6, -2.2 } }; const double hang = std::abs(Side);
	const auto pick = [&](Vec Seat::* m) { return blend(blend(blend(seats[from_].*m, show.*m, Close * (1 - hang)), low.*m, hang), wide.*m, Cine); }; Vec at = pick(&Seat::from), aim = pick(&Seat::to);
	bool blocked = false; for (const Ramp& r : ramps()) { const double g = gap(d - 14, r.d); if (std::abs(CamX + at.x - r.x) < 5.5 && std::abs(x - r.x) > 4 && g < 26 && g > -r.kind.whole * 3 - 4) blocked = true; } // tucks in behind him when a ramp would block the view
	Clear += ((blocked ? 0 : 1) - Clear) * near(blocked ? 7 : 2); at.x *= Clear; if (riding) CrashRise = at.y + Lift;
	const Frame f = road(d, CamX, -CamHeading); const double behind = floorAt(d - at.z, CamX + at.x) * Units; at.y -= from_ == Behind ? CamUp * 0.9 : 0; eye.at = f.point(at); eye.to = f.point(aim);
	if (riding) { const double above = clampd((Lift - 24) / 36, 0, 1); eye.at.y = std::max(eye.at.y + Lift + Cine * (above * 11 - std::min(3.0, Lift * 0.12)), behind + 1.6); eye.to.y += Lift - Cine * above * 1.6; }
	else { Vec away = Doll.now[Pelvis] - road(d, x).at; away.y = 0; eye.at += away; CrashRise += (9.5 - CrashRise) * near(9); eye.to = Doll.now[Pelvis]; eye.to.y = std::max(2.0, eye.to.y); eye.at.y = std::max(CrashRise, eye.to.y + 4); }
	if (jog > 0) eye.at += Vec{ std::sin(clock * 71), std::sin(clock * 93), std::sin(clock * 57) } * (jog * 0.35);
	eye.roll = Roll; eye.fov = 57 + calm * (s.speed * 0.14 + Push * 2.5 + Kick * 7 + Rush * 11);
}
} // namespace rb
