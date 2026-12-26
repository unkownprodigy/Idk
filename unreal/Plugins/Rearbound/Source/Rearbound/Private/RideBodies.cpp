// Turning, the crash physics of the web game's js/bodies.js, and the shapes the rider was recorded in.
#include "RideGame.h"

namespace rb {
#include "Shapes.inl"
static_assert(BoneCount == Bones);
extern const char* const BoneName[Bones] = { "torso", "head", "upperArmR", "foreArmR", "handR", "thighR", "shinR", "footR", "upperArmL", "foreArmL", "handL", "thighL", "shinL", "footL" };
Vec boneRest(int bone) { return Vec{ RestAt[bone][0], RestAt[bone][1], RestAt[bone][2] } * Units; }

Quat Quat::between(const Vec& a, const Vec& b) {
	const Vec p = a.unit(), q = b.unit(), c = p.cross(q); const double w = 1 + p.dot(q);
	if (w < 1e-6) return about((std::abs(p.x) < 0.8 ? p.cross({ 1, 0, 0 }) : p.cross({ 0, 1, 0 })).unit(), Tau / 2);
	return Quat{ c.x, c.y, c.z, w }.unit();
}
Quat Quat::basis(const Vec& up, const Vec& side) {
	const Vec b = up.unit(); Vec a = side - b * side.dot(b); if (a.length() < 1e-6) a = b.cross({ 0, 0, 1 }); a = a.unit(); const Vec c = a.cross(b);
	const double t = a.x + b.y + c.z; Quat q;
	if (t > 0) { const double s = std::sqrt(t + 1) * 2; q = { (b.z - c.y) / s, (c.x - a.z) / s, (a.y - b.x) / s, s / 4 }; }
	else if (a.x > b.y && a.x > c.z) { const double s = std::sqrt(1 + a.x - b.y - c.z) * 2; q = { s / 4, (b.x + a.y) / s, (c.x + a.z) / s, (b.z - c.y) / s }; }
	else if (b.y > c.z) { const double s = std::sqrt(1 + b.y - a.x - c.z) * 2; q = { (b.x + a.y) / s, s / 4, (c.y + b.z) / s, (c.x - a.z) / s }; }
	else { const double s = std::sqrt(1 + c.z - a.x - b.y) * 2; q = { (c.x + a.z) / s, (c.y + b.z) / s, s / 4, (a.y - b.x) / s }; }
	return q.unit();
}

int clipLength(int clip) { return Clips[clip].count; }
double clipRate() { return PoseRate; }
// One bone of a recorded move, between two of its pictures, in units.
Frame clipBone(int clip, double picture, int bone) {
	const ClipSpan& c = Clips[clip]; const double p = clampd(picture, 0, c.count - 1); const int i = static_cast<int>(p), j = std::min(i + 1, c.count - 1); const double k = p - i;
	const short *a = PoseData + ((c.first + i) * Bones + bone) * 7, *b = PoseData + ((c.first + j) * Bones + bone) * 7;
	const double same = a[3] * 1.0 * b[3] + a[4] * 1.0 * b[4] + a[5] * 1.0 * b[5] + a[6] * 1.0 * b[6] < 0 ? -1 : 1, s = Units / 8000;
	return { { mix(a[0], b[0], k) * s, mix(a[1], b[1], k) * s, mix(a[2], b[2], k) * s }, Quat{ mix(a[3], b[3] * same, k), mix(a[4], b[4] * same, k), mix(a[5], b[5] * same, k), mix(a[6], b[6] * same, k) }.unit() };
}
// Where the bike's parts turn, in units: 0 back wheel, 1 fender, 2 bars, 3 front wheel, 4 right grip.
Vec hinge(int bike, int part) { const Hinges& h = BikeHinges[bike == 1]; const double* p = part == 0 ? h.rear : part == 1 ? h.fender : part == 2 ? h.turn : part == 3 ? h.front : h.grip; return Vec{ p[0], p[1], p[2] } * Units; }
double rakeOf(int bike) { return BikeHinges[bike == 1].rake; }

namespace {
constexpr double Fall = G * Units, Tick = 1.0 / 240;
struct Where { double d, x; };
Where locate(double px, double pz) {
	if (pz < -Half) { const double a = std::atan2(-Half - pz, px); return { 2 * Half + a * Radius, std::hypot(px, pz + Half) - Radius }; }
	if (pz > Half) { const double a = std::atan2(pz - Half, -px); return { 4 * Half + Arc + a * Radius, std::hypot(px, pz - Half) - Radius }; }
	return px > 0 ? Where{ Half - pz, px - Radius } : Where{ 2 * Half + Arc + pz + Half, -px - Radius };
}
// How far a point is past the guardrail, and the way back to the road.
double pastRail(const Vec& p, Vec& out) {
	const double cz = clampd(p.z, -Half, Half), dx = p.x, dz = p.z - cz, far = std::max(std::hypot(dx, dz), 1e-9), off = far - Radius, side = sgn(off);
	out = { -dx / far * side, 0, -dz / far * side };
	const double past = std::abs(off) - (Edge + 1.6); return p.y < 3 && past < 1.5 ? past : -1; // whatever has flown over it stays over
}
double underGround(const Vec& p, Vec& out) {
	out = { 0, 1, 0 };
	if (p.y > 26) return -p.y;
	const Where w = locate(p.x, p.z); Spot o; ground(w.d, w.x, o);
	if (o.h == 0) return -p.y;
	const double deep = o.h * Units - p.y;
	if (deep > 2.2) return -p.y; // came in from the side: inside the frame
	const double yaw = placeAt(w.d).yaw, c = 1 / std::hypot(1.0, o.k), s = o.k * c;
	out = { std::sin(yaw) * s, c, std::cos(yaw) * s };
	return deep * c;
}
const double Thick[Joints] = { 0.42, 0.3, 0.45, 0.25, 0.25, 0.17, 0.17, 0.17, 0.17, 0.3, 0.3, 0.17, 0.17, 0.24, 0.24 };
}

void Tumbler::start(const Frame& at, std::vector<Vec> hull, const Vec& speed, const Vec& spin, double gyration) {
	position = at.at; turn = at.turn; Points = std::move(hull); velocity = speed; turning = spin; K2 = gyration * gyration; Spare = 0;
}
double Tumbler::push(const Vec& r, const Vec& normal, double depth) {
	const Vec v = turning.cross(r) + velocity; const double into = v.dot(normal);
	if (into < 0) {
		Vec c = r.cross(normal); const double j = -(1 + (into < -3 ? 0.25 : 0)) * into / (1 + c.dot(c) / K2);
		velocity += normal * j; turning += c * (j / K2); hit = std::max(hit, -into);
		Vec t = v - normal * into; const double slide = t.length();
		if (slide > 1e-3) { t = t * (-1 / slide); c = r.cross(t); const double f = std::min(0.6 * j, slide / (1 + c.dot(c) / K2)); velocity += t * f; turning += c * (f / K2); }
	}
	return depth;
}
void Tumbler::step(double dt) {
	hit = 0;
	for (Spare += dt; Spare >= Tick; Spare -= Tick) {
		velocity.y -= Fall * Tick; position += velocity * Tick;
		const double w = turning.length(); if (w > 14) turning = turning * (14 / w);
		if (w > 1e-3) turn = (Quat::about(turning.unit(), std::min(w, 14.0) * Tick) * turn).unit();
		double lift = 0, inward = 0; Vec wall, n;
		for (const Vec& p : Points) {
			const Vec r = turn.turn(p); const double deep = underGround(position + r, n);
			if (deep > 0) lift = std::max(lift, push(r, n, deep));
			const double past = pastRail(position + r, n);
			if (past > 0) { if (past > inward) { inward = past; wall = n; } push(r, n, past); }
		}
		position.y += lift * 0.5; position += wall * (inward * 0.5);
		if (lift > 0) turning = turning * (1 - 0.8 * Tick);
	}
}

void Ragdoll::start(const Vec (&joints)[Joints], const Vec (&speeds)[Joints]) {
	for (int i = 0; i < Joints; i++) { now[i] = joints[i]; Old[i] = joints[i] - speeds[i] * Tick; }
	Rods.clear(); Limits.clear(); Spare = 0;
	const int all[][2] = { { Pelvis, Neck }, { Neck, Skull }, { ShoulderR, ShoulderL }, { HipR, HipL }, { Pelvis, HipR }, { Pelvis, HipL }, { ShoulderR, ElbowR }, { ShoulderL, ElbowL }, { ElbowR, WristR }, { ElbowL, WristL }, { HipR, KneeR }, { HipL, KneeL }, { KneeR, AnkleR }, { KneeL, AnkleL },
		{ Neck, ShoulderR }, { Neck, ShoulderL }, { Pelvis, ShoulderR }, { Pelvis, ShoulderL }, { Skull, ShoulderR }, { Skull, ShoulderL }, { Neck, HipR }, { Neck, HipL }, { ShoulderR, HipL }, { ShoulderL, HipR } };
	for (const auto& r : all) Rods.push_back({ r[0], r[1], (joints[r[0]] - joints[r[1]]).length() });
	Limits = { { ShoulderR, WristR, 0.7 }, { ShoulderL, WristL, 0.7 }, { HipR, AnkleR, 1 }, { HipL, AnkleL, 1 }, { KneeR, KneeL, 0.36 }, { AnkleR, AnkleL, 0.4 }, { Skull, Pelvis, 1.7 }, { KneeR, Neck, 1.1 }, { KneeL, Neck, 1.1 }, { WristR, WristL, 0.3 } };
}
void Ragdoll::joint() {
	const auto hold = [this](const Rod& r, double share) { const Vec v = now[r.b] - now[r.a]; const double l = std::max(v.length(), 1e-6); const Vec by = v * ((l - r.length) / l * share); now[r.a] += by; now[r.b] = now[r.b] - by; };
	for (const Rod& r : Rods) hold(r, 0.5);
	for (const Rod& r : Limits) if ((now[r.a] - now[r.b]).length() < r.length) hold(r, 0.2);
}
void Ragdoll::step(double dt) {
	hit = 0;
	for (Spare += dt; Spare >= Tick; Spare -= Tick) {
		for (int i = 0; i < Joints; i++) { const Vec was = now[i]; now[i] += (now[i] - Old[i]) * 0.9995; now[i].y -= Fall * Tick * Tick; Old[i] = was; }
		for (int i = 0; i < 6; i++) joint();
		for (int i = 0; i < Joints; i++) {
			Vec up, n; Vec &p = now[i], &o = Old[i]; const double deep = Thick[i] + underGround(p, up);
			if (deep > 0) {
				const double fall = std::max(0.0, (o - p).dot(up)) / Tick; hit = std::max(hit, fall);
				p += up * deep; o += up * ((p - o).dot(up) - std::max(0.0, fall - 4) * 0.3 * Tick); // he bounces
				Vec v = p - o; v = v - up * v.dot(up); const double slide = v.length();
				if (slide > 1e-6) o += v * std::min(1.0, (deep * 0.6 + Fall * Tick * Tick * 0.6) / slide);
			}
			const double past = pastRail(p, n) + Thick[i];
			if (past > 0 && p.y < 3) { p += n * past; o = o + (p - o) * 0.3; }
		}
	}
}
} // namespace rb
