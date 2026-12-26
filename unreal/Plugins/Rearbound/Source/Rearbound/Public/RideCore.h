// The riding model, the highway and the combos: the same sums as js/physics.js, js/ramps.js and js/score.js in the web game.
// Nothing of Unreal in here, so unreal/tests can run it against the web game and compare the numbers.
// Heights and u are metres; places on the highway (d, x) are game units, 3 to a metre.
#pragma once
#include <algorithm>
#include <cmath>
#include <functional>
#include <string>
#include <vector>

namespace rb {
constexpr double Tau = 6.283185307179586, Units = 3.0, G = 9.81;
inline double rad(double a) { return a * Tau / 360.0; }
inline double clampd(double v, double a, double b) { return std::min(b, std::max(a, v)); }
inline double mix(double a, double b, double t) { return a + (b - a) * t; }
inline double sgn(double v) { return v > 0 ? 1.0 : v < 0 ? -1.0 : 0.0; }
inline double jround(double v) { return std::floor(v + 0.5); }
inline double wrapAngle(double a) { return a - Tau * jround(a / Tau); }

// ---------------------------------------------------------------- the highway
constexpr double Half = 1500, Radius = 300, Road = 56, Edge = 31, Arc = Tau / 2 * Radius, Total = 4 * Half + Tau * Radius, RampHalf = 4;
inline double wrapD(double d) { return std::fmod(std::fmod(d, Total) + Total, Total); }
inline double gap(double a, double b) { return wrapD(b - a + Total / 2) - Total / 2; }
struct Place { double x, z, yaw; bool bend; };
inline Place placeAt(double d) {
	d = wrapD(d);
	if (d < 2 * Half) return { Radius, Half - d, 0, false };
	d -= 2 * Half;
	if (d < Arc) { const double a = d / Radius; return { Radius * std::cos(a), -Half - Radius * std::sin(a), a, true }; }
	d -= Arc;
	if (d < 2 * Half) return { -Radius, -Half + d, Tau / 2, false };
	d -= 2 * Half;
	const double a = Tau / 2 + d / Radius;
	return { Radius * std::cos(a), Half - Radius * std::sin(a), a, true };
}
struct Spot { double h = 0, k = 0, b = 0; bool soft = false; double grip = 1, rough = 1; }; // height, slope, bend; soft: a hill, not a ramp
struct RampKind {
	double length, radius, flat, tall, whole;
	RampKind(double len, double angle, double deck = 0) : length(len), radius(len / std::sin(rad(angle))), flat(deck), tall(radius * (1 - std::cos(rad(angle)))), whole(deck > 0 ? len * 2 + deck : len) {}
};
struct Ramp { double d, x; RampKind kind; };
inline void profile(const RampKind& k, double u, Spot& o) {
	o.h = o.k = o.b = 0; o.soft = false;
	if (u <= 0 || u >= k.whole) return;
	double s = 1;
	if (u > k.length) {
		if (u < k.length + k.flat) { o.h = k.tall; return; }
		u = k.whole - u; s = -1;
	}
	const double c = std::sqrt(k.radius * k.radius - u * u);
	o.h = k.radius - c; o.k = s * u / c; o.b = 1 / c;
}
inline const std::vector<Ramp>& ramps() {
	static const std::vector<Ramp> all = [] {
		const RampKind kicker(9, 30), big(13, 38), mega(18, 47), table(10, 27, 14);
		const struct { const RampKind* kind; double x; } row[] = { {&kicker, 14}, {&big, 0}, {&table, 14}, {&kicker, 0}, {&mega, 14}, {&kicker, 0}, {&kicker, -14}, {&big, 14}, {&table, 0}, {&big, 14}, {&kicker, 0},
			{&table, 14}, {&big, 0}, {&kicker, 14}, {&mega, 0}, {&big, 14}, {&kicker, -14}, {&table, 0}, {&big, 14}, {&kicker, 0}, {&kicker, 14}, {&big, 0} };
		std::vector<Ramp> out{ { 235, 14, big } };
		int i = 0;
		for (const auto& r : row) { const double d = 1080 + 320 * i++; if (d < 3320 - 600 || d > 3800) out.push_back({ d, r.x, *r.kind }); } // none that would throw him into the tunnel's roof
		return out;
	}();
	return all;
}
inline void ground(double d, double x, Spot& o) {
	for (const Ramp& r : ramps()) if (std::abs(x - r.x) <= RampHalf) { const double u = gap(r.d, d) / Units; if (u > 0 && u < r.kind.whole) { profile(r.kind, u, o); return; } }
	o.h = o.k = o.b = 0; o.soft = false;
}

// ---------------------------------------------------------------- the bikes
struct End { double spring, rise, squash, rebound, stop, hub, spin, rake = 0, load = 0, droop = 0; };
struct Physics {
	double bike = 115, rider = 75, inertia = 44, wheelbase = 4.4 / 3, wheelRadius = 1.0 / 3, cgAhead = 0.68, cgAbove = 0.6, slackHands = 0.3;
	double hangDown = 0.1, hangBack = 0.113, hangRub = 40, riderReach = 0.28, riderShift = 0.11, riderHigh = 0.41, arms = 9, knees = 10;
	End rear{ 8600, 1.2, 1000, 1750, 0.16, 16, 8 }, front{ 9400, 0.8, 850, 1500, 0.17, 13, 5, 0.454 };
	double bump = 60000, tyreSpring = 125000, tyreDamper = 1900, bite = 10, loose = 5, shape = 1.55;
	double grip = 1.2, drag = 0.36, rolling = 45, brakeRear = 1500, brakeFront = 1700, regen = 110, maxLean = 46, loopAngle = 102;
	double tail[2] = { -0.385, 0.664 }, fragile[3][2] = { { 0.3, 1.45 }, { 0.95, 0.9 }, { 0.05, 0.72 } }; // [ahead of, above] the rear axle
	double airFlip = 7.2, airTurn = 6.4, airQuick = 4.5, boostPush = 12, boostLimit = 34, boostThrow = 3, boostGain = 4, boostOver = 1.12;
	struct { double climb = 0.24, steep = 0.5, tip = 0.45, drop = 0.32, sink = 0.9, pull = 0.6, push = 1.3, brake = 0.5, quick = 11, skim = 10, rest = 1.5, gas = 250, burst = 450, cover = 750, sway = 0.5, tips = 0.6, trick = 0.3, base = 1.4, sure = 15, brace = 0; } help;
};
struct Motor { const char* name; double force, power, top; };
struct Bike { const char* name; Physics p; std::vector<Motor> maps; };
inline const std::vector<Bike>& bikes() {
	static const std::vector<Bike> all = [] {
		Bike varg{ "Stark VARG", {}, { { "Learner", 1850, 18000, 74 }, { "Trail", 2200, 29000, 90 }, { "Race", 2650, 47000, 106 }, { "Alpha", 3150, 60000, 124 } } };
		Bike surron{ "Surron", {}, { { "Stock", 950, 8000, 61.7 }, { "72 volt", 1250, 15000, 75 }, { "Race motor", 1600, 26000, 90 }, { "Full build", 1950, 36000, 104.6 } } };
		Physics& s = surron.p;
		s.bike = 57; s.inertia = 29; s.wheelbase = 1.259; s.wheelRadius = 0.312; s.cgAhead = 0.57; s.cgAbove = 0.55;
		s.hangDown = 0.144; s.hangBack = 0.163; s.riderReach = 0.22; s.riderShift = 0.125; s.riderHigh = 0.5;
		s.rear = { 5900, 1.2, 690, 1200, 0.15, 9.5, 4.6 }; s.front = { 6500, 0.8, 590, 1040, 0.16, 8, 3.2, 0.468 };
		s.tyreSpring = 100000; s.tyreDamper = 1450; s.drag = 0.34; s.rolling = 32; s.brakeRear = 1080; s.brakeFront = 900; s.regen = 72;
		s.tail[0] = -0.361; s.tail[1] = 0.503;
		const double f[3][2] = { { 0.24, 1.33 }, { 0.88, 0.77 }, { 0.05, 0.58 } };
		for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) s.fragile[i][j] = f[i][j];
		s.help.gas = 175; s.help.burst = 315; s.help.cover = 520; s.help.brace = 0.6;
		Bike sm = varg;
		sm.name = "Stark VARG SM";
		for (Motor& m : sm.maps) m.top *= 1.08;
		Physics& q = sm.p;
		q.bike = 118; q.grip = 1.42; q.drag = 0.33; q.rolling = 32; q.brakeRear = 1700; q.brakeFront = 1950;
		q.rear = { 9800, 1.2, 1120, 1950, 0.15, 16, 8 }; q.front = { 10600, 0.8, 950, 1680, 0.16, 13, 5, 0.454 };
		return std::vector<Bike>{ varg, surron, sm };
	}();
	return all;
}
struct Tune { double mass = 1, power = 1, top = 1, spring = 1, damp = 1, grip = 1, wheelie = 1, steer = 1; };

struct Input {
	double throttle = 0, brake = 0, steer = 0, weight = 0; // weight: -1 forward .. 1 back
	double trick = 0, noHands = 0, hang = 0, palm = 0;     // from a trick, 0..1
	bool onRoad = false; double heading = 0, pull = 0, roomLeft = 1e9, roomRight = 1e9;
};
struct Landed { bool any = false; double air = 0; int flips = 0, spins = 0; bool clean = false; };
struct RideState {
	double speed = 0, pitch = 0, pitchVel = 0, lean = 0, leanVel = 0, height = 0, rise = 0, dist = 0, body = 0, bodyVel = 0, legs = 0, legsVel = 0, hang = 0, ahead = 0, above = 0;
	double squat = 0, squatVel = 0, dive = 0, diveVel = 0, rearSpin = 0, frontSpin = 0;
	double slip = 0, skid = 0, slide = 0, thrust = 0, load = 0, ax = 0, az = 0, yaw = 0, grip = 1, rough = 1, used = 0, balance = 0, shake = 0, shakeVel = 0, dazed = 0;
	double airborne = 0; bool front = true, scraping = false; double scrape = 0, prop = 0, tipping = 0, gas = 0, sway = 0; bool looped = false, endo = false; double landing = 0;
	double air = 0, left = 0, flip = 0, turn = 0, turnVel = 0, turned = 0, fell = 0; bool wheelie = false; double slope = 0, rel = 0, stick = 0, caught = 0;
	Landed trick; const char* crashed = ""; bool hill = false, boost = false; double lift = 0, owed = 0, extra = 0;
	bool rolling = false; // whether the wheels have been set going
};
using Land = std::function<void(double, Spot&)>;

class RideModel {
public:
	Physics P; Tune T; double Balance = 0, Stand = 0, Up = 0, AirWeight = 1; // AirWeight: moon gravity
	RideState S;
	explicit RideModel(int bike = 0, Tune tuning = {}) { fit(bike, tuning); reset(); }
	void fit(int bike, Tune tuning = {}) {
		P = bikes()[bike].p; T = tuning;
		R = P.wheelRadius; Arm = std::hypot(P.cgAhead, P.cgAbove); Balance = std::atan(P.cgAhead / P.cgAbove); Stand = P.cgAbove + R - 0.008; Up = R + Arm;
		const double own = P.bike * T.mass;
		Mass = own + P.rider; Inertia = P.inertia * Mass / (P.bike + P.rider); Share = P.rider / Mass; Apart = own * P.rider / Mass * P.riderHigh * P.riderReach;
		Pull = T.power * (P.bike + P.rider) / Mass; Nimble = std::sqrt((P.bike + P.rider) / Mass);
		KRear = P.rear; KRear.load = Mass * G * (P.wheelbase - P.cgAhead) / P.wheelbase;
		KFront = P.front; KFront.load = Mass * G * P.cgAhead / P.wheelbase * std::cos(P.front.rake);
		for (End* e : { &KRear, &KFront }) { e->spring *= T.spring; e->squash *= T.damp; e->rebound *= T.damp; e->droop = std::min(0.12, e->load / e->spring); }
	}
	void reset(double speed = 0) { S = {}; S.speed = speed; S.height = Stand; S.ahead = P.cgAhead; S.above = P.cgAbove; S.balance = Balance; Back = {}; Fore = {}; }
	void step(const Input& in, const Motor& map, double fender, double dt, bool help, const Land& land);

private:
	struct Wheel { double hx = 0, hy = 0, cx = 0, cy = 0, ex = 0, ey = 1, t = 0, nx = 0, ny = 1, b = 0, grip = 1, rough = 1, step = 0, deep = 0, load = 0, along = 0, strut = 0, force = 0, slip = 0, twist = 0, net = 0; bool soft = false, on = false; } Back, Fore;
	Spot At; double R = 0, Arm = 0, Mass = 0, Inertia = 0, Share = 0, Apart = 0, Pull = 0, Nimble = 0; End KRear{}, KFront{}; double FeltX = 0, FeltY = 0, FeltTurn = 0;
	static constexpr double Hard = 0.24, Rim = 0.055;
	static void look(const Land& land, double u, Spot& o) { if (land) land(u, o); else { o.h = o.k = o.b = 0; o.soft = false; } }
	void meet(const Land& land, double u, double y, double dist, Wheel& o);
	static double finish(double angle, double speed, double goal, double left);
	double balancePoint(double v, double slope) const;
	void press(Wheel& o, const End& e, double y, double vy, double vx, double vz, double v) const;
	double roll(Wheel& o, double spin, double push, double brake, double grip, double inertia, double dt) const;
	double feel(Wheel& o, const End& e, double y);
	double bottom(const Wheel& o, double travel, bool help);
	double falling(double floor) const { return (S.rise + std::sqrt(std::max(0.0, S.rise * S.rise + 2 * G * AirWeight * std::max(0.0, S.height - floor - Up + 0.09)))) / (G * AirWeight); }
	void jolt(double hit, double askew, double rel);
	void substep(const Input& in, const Motor& map, double fender, bool help, double dt, const Land& land, double moved);
};
// How fast he may cross the road and still straighten up within so many metres.
inline double crossRoom(double metres) { return std::sqrt(8.0 * 8.0 * 0.16 + 2 * 8.0 * std::max(0.0, metres)) - 8.0 * 0.4; }
inline double fenderWear(const RideState& s, double dt) { return 16 * clampd(s.speed / 50, 0.25, 2) * clampd(s.scrape / 500, 0.3, 3) * dt; }

// ---------------------------------------------------------------- combos
struct Banked { bool any = false; double cash = 0, longest = 0; int mult = 1; };
struct Score {
	bool active = false; double time = 0, longest = 0, cash = 0, down = 0; int moves = 0, count = 0; std::vector<std::string> recent;
	int multiplier() const { return static_cast<int>(std::min(20.0, 1 + std::floor(longest / 6) + moves)); }
	double add(const std::string& name, double worth);
	Banked step(const RideState& s, double dt);
	double judge(const Landed& t, std::string& name);
};
} // namespace rb
