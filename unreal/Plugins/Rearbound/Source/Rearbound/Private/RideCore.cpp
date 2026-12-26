#include "RideCore.h"

namespace rb {
namespace {
struct Bumps { double h, k; };
Bumps bumps(double x) { // slabs with a joint every so often
	const double j = std::fmod(x, 24.0) - 12, joint = std::abs(j) < 0.9 ? 0.009 * std::exp(-j * j * 12) : 0;
	return { 0.0045 * std::sin(x * 0.9) + 0.0035 * std::sin(x * 2.3 + 1) + 0.0018 * std::sin(x * 6.1 + 2) + joint,
		0.00405 * std::cos(x * 0.9) + 0.00805 * std::cos(x * 2.3 + 1) + 0.01098 * std::cos(x * 6.1 + 2) - 24 * j * joint };
}
constexpr double MinAngle = 12;
}

void RideModel::meet(const Land& land, double u, double y, double dist, Wheel& o) {
	At.grip = At.rough = 1;
	look(land, u, At);
	if (At.k != 0) look(land, u + R * At.k / std::hypot(1.0, At.k), At); // nearest point is uphill of the hub
	const double at = At.k != 0 ? u + R * std::sin(std::atan(At.k)) : u;
	const Bumps rough = bumps(dist);
	o.t = std::atan(At.k); o.nx = -std::sin(o.t); o.ny = std::cos(o.t);
	o.b = At.b; o.soft = At.soft; o.grip = At.grip; o.rough = At.rough; o.step = rough.k * At.rough;
	o.deep = R + rough.h * At.rough - (y - At.h - At.k * (u - at)) * o.ny;
}
double RideModel::finish(double angle, double speed, double goal, double left) {
	const double turns = (angle - goal) / Tau;
	double n = speed > 1.5 ? std::ceil(turns - 0.12) : speed < -1.5 ? std::floor(turns + 0.12) : jround(turns);
	if (std::abs(goal + n * Tau - angle) > 7.5 * left) n = jround(turns);
	return clampd((goal + n * Tau - angle) * std::max(4.0, 1 / std::max(0.1, left * 0.8)), -8.5, 8.5);
}
double RideModel::balancePoint(double v, double slope) const {
	const double pull = (P.drag * v * v + P.rolling) / (Mass * G) + std::tan(clampd(slope, -0.3, 0.5)), d = std::atan(pull);
	return Balance - std::asin(clampd(pull * R * std::cos(d) / Arm, -1, 1)) - d;
}
void RideModel::press(Wheel& o, const End& e, double y, double vy, double vx, double vz, double v) const {
	o.on = o.deep > -0.015;
	o.load = o.deep > 0 ? std::max(0.0, P.tyreSpring * o.deep + P.tyreDamper * (o.step * v - (vx * o.nx + vz * o.ny))) : 0;
	o.along = vx * o.ny - vz * o.nx;
	const double arm = R - std::max(0.0, o.deep), over = std::max(0.0, y - e.stop);
	o.cx = o.hx - o.nx * arm; o.cy = o.hy - o.ny * arm;
	o.strut = e.load + e.spring * (y + e.rise * std::max(0.0, y) * y) + P.bump * over + (vy > 0 ? e.squash * (1 + over * 8) : e.rebound) * vy;
}
double RideModel::roll(Wheel& o, double spin, double push, double brake, double grip, double inertia, double dt) const {
	const double bite = o.soft && o.grip < 1 ? P.loose : P.bite;
	const double most = o.load * grip, from = std::max(std::abs(o.along), 2.5), k = (spin - o.along) / from, curve = P.shape * std::atan(bite * k);
	const double f = most * std::sin(curve), rate = most * std::max(0.0, std::cos(curve)) * P.shape * bite / (1 + bite * k * (bite * k)) / from;
	double change = dt * (push - (spin > 0 ? brake : 0) - f) / (inertia + dt * rate);
	if (brake != 0 && spin + change < 0) change = -spin; // locked
	o.force = clampd(f + rate * change, -most, most);
	o.slip = k;
	o.twist = R * (o.force + inertia * change / dt);
	return spin + change;
}
double RideModel::feel(Wheel& o, const End& e, double y) {
	const double x = o.load * o.nx + o.force * o.ny, down = o.load * o.ny - o.force * o.nx, across = x * o.ey - down * o.ex, along = x * o.ex + down * o.ey;
	const double strut = y <= -e.droop ? std::min(o.strut, along) : y >= Hard ? std::max(o.strut, along) : o.strut;
	const double fx = strut * o.ex + across * o.ey, fy = strut * o.ey - across * o.ex;
	o.net = along - strut;
	const double turn = o.hx * fy - o.hy * fx + o.twist;
	FeltX += fx; FeltY += fy; FeltTurn += turn;
	return turn;
}
double RideModel::bottom(const Wheel& o, double travel, bool help) {
	if (o.deep < Rim || travel < Hard - 0.03) return 0;
	const double v = S.speed / Units, into = -((v - S.pitchVel * o.cy) * o.nx + (S.rise + S.pitchVel * o.cx) * o.ny), arm = o.cx * o.ny - o.cy * o.nx;
	S.height += std::min(o.deep - Rim, 0.6) * o.ny;
	if (into <= 0) return 0;
	const double j = into / (1 / Mass + arm * arm / Inertia);
	S.speed = std::max(0.0, v + j / Mass * o.nx) * Units;
	S.rise += j / Mass * o.ny;
	S.pitchVel += arm * j / Inertia * (help ? 0.3 - 0.28 * (S.stick > 0 && &o == &Back ? S.caught : 0) : 1);
	return into;
}
// Coming down askew the bike weaves until he has it back in hand.
void RideModel::jolt(double hit, double askew, double rel) {
	S.shakeVel -= clampd(hit * std::sin(askew) * 0.9 + (S.shakeVel < 0 ? -1 : 1) * std::min(hit, 12.0) * 0.07, -5, 5);
	S.dazed = std::min(1.0, S.dazed + clampd((hit - 3) / 14, 0, 0.7) + std::abs(std::sin(askew)) * 0.4 + (rel < 0 ? -rel * 0.5 : 0));
}

void RideModel::substep(const Input& in, const Motor& map, double fender, bool help, double dt, const Land& land, double moved) {
	RideState& s = S; Wheel& back = Back; Wheel& fore = Fore; const auto& H = P.help;
	const double m = Mass, c = std::cos(s.pitch), n = std::sin(s.pitch), geared = map.top * T.top / Units, top = geared * (1 + s.extra);
	double v = s.speed / Units; const double w = s.pitchVel;

	// The rider: a weight on springy arms and legs.
	const double thrown = clampd(s.ax * c + (s.az + G) * n, -14, 14), stood = (s.az + G) * c - s.ax * n;
	const double noHands = in.noHands, arms = P.arms * (1 - P.slackHands * noHands), hung = (in.hang - s.hang) * 8;
	const double lunge = arms * arms * (clampd(in.weight + s.used, -1, 1) - s.body) - 1.7 * arms * s.bodyVel + thrown / P.riderReach * 0.6;
	s.bodyVel += lunge * dt;
	s.body += s.bodyVel * dt;
	if (std::abs(s.body) > 1.15) { s.body = sgn(s.body) * 1.15; s.bodyVel = 0; }
	s.legsVel += (G - stood - P.knees * P.knees * s.legs - 1.1 * P.knees * s.legsVel) / (1 - Share) * dt;
	s.legs += s.legsVel * dt;
	if (s.legs < -0.3 || s.legs > 0.1) { s.legs = clampd(s.legs, -0.3, 0.1); s.legsVel = 0; }
	s.hang += hung * dt;
	const double ahead = s.ahead = P.cgAhead - P.riderShift * s.body - P.hangBack * s.hang, above = s.above = P.cgAbove + Share * s.legs - P.hangDown * s.hang;
	const double fx = P.riderShift * s.bodyVel + P.hangBack * hung, fy = P.hangDown * hung - Share * s.legsVel, bx = v + fx * c - fy * n, by = s.rise + fx * n + fy * c;

	// Both wheels, turned by the pitch.
	const double here = P.cgAhead + moved, wide = P.wheelbase - ahead, tilt = s.pitch + P.front.rake;
	back.ex = -n; back.ey = c;
	back.hx = -ahead * c - (s.squat - above) * n; back.hy = -ahead * n + (s.squat - above) * c;
	fore.ex = -std::sin(tilt); fore.ey = std::cos(tilt);
	fore.hx = wide * c + above * n + fore.ex * s.dive; fore.hy = wide * n - above * c + fore.ey * s.dive;
	meet(land, here + back.hx, s.height + back.hy, s.dist, back);
	meet(land, here + fore.hx, s.height + fore.hy, s.dist + P.wheelbase, fore);
	press(back, KRear, s.squat, s.squatVel, bx - w * back.hy + back.ex * s.squatVel, by + w * back.hx + back.ey * s.squatVel, v);
	press(fore, KFront, s.dive, s.diveVel, bx - w * fore.hy + fore.ex * s.diveVel, by + w * fore.hx + fore.ey * s.diveVel, v);

	s.slope = back.on || s.air < 0.05 ? back.t : 0;
	const double rel = s.rel = wrapAngle(s.pitch - s.slope), cr = std::cos(rel);
	if (cr < 0.2) { fore.load = 0; fore.on = false; }
	const bool up = !fore.on, down = back.load > 0, ramp = std::abs(s.slope) > 0.02 && !back.soft;
	const double moving = clampd(v * 4, 0, 1), over = back.soft && back.on ? w - v * back.b : w;
	const double lever = back.cx * back.ny - back.cy * back.nx, tall = std::max(0.3, -(back.cx * back.nx + back.cy * back.ny));

	const double lean = std::min(0.9, std::abs(s.lean)), heavy = s.air > 0 ? AirWeight : 1 / std::cos(lean), base = P.grip * T.grip;
	const double held = std::min(0.8, std::tan(lean) / (base * back.grip)), share = s.air > 0 ? 1 : std::sqrt(1 - held * held) / heavy, rearGrip = base * back.grip * share, frontGrip = base * fore.grip * share;

	// The motor: all its force at first, then all its power, and nothing past its top speed.
	const double motor = clampd((top - s.rearSpin) * 0.8, 0, 1) * std::min(map.force, map.power / std::max(s.rearSpin, 3.0)) * T.power;
	double want = in.throttle * motor, drag = P.regen * (1 - in.throttle) + in.brake * P.brakeRear, stop = in.brake * P.brakeFront * (1 - noHands), ease = 0;
	if (!help) { drag *= 0.5; stop *= 0.5; }
	s.used = 0;
	if (help && s.air > 0) want *= clampd((v * 1.1 - s.rearSpin) * 0.8, 0, 1);
	if (help && s.air <= 0 && !ramp) {
		// His right hand: gas asks for the front to rise, no gas for it to fall, within what motor, brake and tyre can do.
		const double heft = m * heavy * std::max(0.0, G * back.ny + (back.soft ? v * v * std::min(0.0, back.b) : 0));
		const double pulling = std::max(0.0, in.weight), pushing = std::max(0.0, -in.weight), off = s.balance - rel, live = T.wheelie, away = clampd(off / s.balance * 1.35, 0, 1);
		const double pull = H.pull * pulling * mix(0.2, 1, away), push = H.push * pushing * mix(0.35, 1, off > 0 ? away : clampd(-off / rad(12), 0, 1));
		const double caught = clampd((rel - std::max(s.balance * 0.4, rad(9))) / (s.balance * 0.2), 0, 1), raise = std::max(caught, clampd((in.weight - 0.12) / 0.2, 0, 1));
		ease = (1 - 1 / Pull) * (1 - raise);
		const double arm = tall * (1 - ease), hold = (heft * -lever + s.prop) / arm;
		const double skim = std::min(rad(H.skim) * std::min(live, 1.25), rad(22) * std::max(0.0, want / std::max(hold, 200.0) - 1) * live) * (1 - std::min(1.0, pushing * 3)) * clampd(1.15 - v / 20, 0.25, 1);
		const double low = clampd(3.5 * (skim - rel), up ? -1 : 0, 0.8) - (up ? pushing * 0.6 : 0);
		const double high = ((s.scraping ? 0.2 : H.climb + (off > 0 ? H.steep * off : -H.tip * off)) + pull - push) * live;
		const double fall = -(H.drop + (off > 0 ? H.sink * off : -0.5 * off) - pull * 0.6 + push) * live;
		const double turn = mix(fall, mix(low, high, raise), in.throttle) + s.tipping * raise - in.brake * H.brake * caught;
		const double about = Inertia + m * lever * lever, give = hold + about * H.quick * (1 - H.trick * in.trick) * (1 - 0.5 * s.dazed) * (turn - over) / arm;
		const double burst = in.throttle * std::max(caught, pulling) * (std::max(0.0, hold) + H.gas + H.burst * pulling) * clampd((1.3 - v / top) * 4, 0, 1) * clampd((1.35 - s.rearSpin / top) * 6, 0, 1);
		const double climb = back.soft ? in.throttle * 0.5 * m * G * clampd(-back.nx, 0, 0.4) : 0;
		want = clampd(give, 0, std::max(std::max(want, burst) + climb, (1 - in.throttle) * H.rest * std::max(0.0, hold) * caught));
		drag = mix(drag, P.regen * (1 - in.throttle) + clampd(-give, 0, H.cover * (1 - 0.5 * in.throttle * pulling) + in.brake * P.brakeRear), caught);
		s.used = mix(H.brace * in.brake * moving - 0.55 * in.throttle * (1 - raise), clampd((turn - over) * H.sway, -0.4, 0.4), caught) * (1 - std::abs(in.weight));
	}
	if (help) {
		if (down) {
			drag = std::min(drag, back.load * rearGrip * 0.9);
			want = std::min(want, back.load * rearGrip * clampd(1.5 - (s.rearSpin - v) / std::max(v, 2.5) * 1.2, 0.4, 1.2)) * (1 - clampd((s.slide - 0.15) * 3, 0, 0.7));
		}
		stop = std::min(stop, fore.load * frontGrip * 0.9) * clampd(1 + back.deep * 9 + std::min(0.0, w) * (0.2 - std::min(0.0, back.deep) * 3), 0, 1);
	}
	s.rearSpin = roll(back, s.rearSpin, want, drag * moving, rearGrip, P.rear.spin, dt);
	s.frontSpin = roll(fore, s.frontSpin, fore.load > 0 ? 0 : -1.5 * sgn(s.frontSpin), stop * moving, frontGrip, P.front.spin, dt);
	const double soon = std::min(1.0, dt * 14);
	s.slip += ((down ? clampd((back.slip - 0.1) * 1.6, 0, 1) : 0) - s.slip) * soon;
	s.skid += ((down && drag > 200 ? clampd((-back.slip - 0.2) * 1.8, 0, 1) * moving : 0) - s.skid) * soon;

	FeltX = -P.drag * v * v - P.rolling * (down ? moving * back.rough : 0) - P.hangRub * in.palm * moving; FeltY = -m * G * heavy; FeltTurn = -Apart * lunge;
	const double tip = feel(back, KRear, s.squat);
	feel(fore, KFront, s.dive);
	double along = FeltX, upward = FeltY, torque = FeltTurn - ease * tall * std::max(0.0, back.force);
	if (back.soft && help) along -= 0.55 * std::min(0.0, back.load * back.nx + fore.load * fore.nx);

	// The tail of the fender: a springy strut that skates along the road until it snaps.
	s.scraping = false;
	s.scrape = s.prop = 0;
	if (fender > 0 && cr > -0.5 && rel > 0.6) {
		const double fwd = P.tail[0] - ahead, high = P.tail[1] - above, tx = fwd * c - high * n, ty = fwd * n + high * c;
		look(land, here + tx, At);
		const double depth = At.h - (s.height + ty) - (1 - fender / 100) * 0.03;
		if (depth > 0 && depth < 0.5) {
			const double push = std::min(mix(700, 9000, clampd(v / 4, 0, 1)), std::max(0.0, 42000 * depth - 900 * (s.rise + w * tx))), rub = push * 0.35 * moving;
			s.scraping = true; s.scrape = push; s.prop = push * (back.cx - tx);
			upward += push; along -= rub; torque += tx * push + ty * rub;
		}
	}

	const bool flying = up && !back.on && !s.scraping;
	if (up && down) {
		const double about = Inertia + m * tall * tall * 0.8;
		if (help && ramp) torque += clampd(about * 22 * (v * back.b + in.weight * 1.1 - w), -9000, 9000) - tip; // carries the wheelie up the ramp
		else if (help && s.stick > 0 && in.weight > -0.4) torque += (clampd(about * ((s.balance - rad(2) - rel) * 16 - w * 9), -7000, 7000) - tip) * std::min(1.0, s.stick / 0.25) * s.caught;
		else if (!help) torque -= clampd(H.base * about * over, -400, 400);
	}
	s.stick = std::max(0.0, s.stick - dt);
	s.extra = std::max(0.0, s.extra - dt * (up ? 0.006 : 0.04));

	// A ramp's boost: along the deck on the way up, then straight up off the lip.
	const bool deck = !back.soft && back.t > 0.02, nose = !fore.soft && fore.t > 0.02;
	s.boost = (deck && down) || (nose && !up);
	if (s.boost) {
		const double t = std::max(deck ? back.t : 0, nose ? fore.t : 0), push = m * P.boostPush * clampd((P.boostLimit - v / std::cos(t)) / 4, 0, 1) * (1 - in.brake);
		along += push * std::cos(t); upward += push * std::sin(t);
		if (s.owed == 0 || s.air > 0.3) s.owed = std::max(v, std::min(v + P.boostGain, geared * P.boostOver));
		s.lift = P.boostThrow;
	} else if (!deck && s.owed != 0) {
		if (flying) {
			const double throwing = std::min(s.lift / dt, P.boostThrow / 0.2);
			upward += m * throwing;
			s.lift -= throwing * dt;
			if (s.rise < 0) along += m * clampd((s.owed - v) / std::max(0.25, s.left), 0, 14);
		} else {
			along += m * clampd((s.owed - v) * 10, 0, 14) * (1 - in.brake);
			s.lift = std::max(0.0, s.lift - dt * 20);
			if ((s.owed -= dt * 10) < v && s.lift == 0) s.owed = 0;
		}
	}

	// In the air he throws the bike round with his body; let go and, with help on, he gets it ready to land.
	if (flying) {
		look(land, here + v * falling(0), At);
		if (At.h != 0) look(land, here + v * falling(At.h), At);
		s.left = falling(At.h);
		if (help && !At.soft && At.k > 0) { along -= m * 5; s.owed = std::min(s.owed, v); }
		if (s.air > 0.06) {
			const double floor = std::atan(At.k);
			if (std::abs(in.weight) > 0.2) torque += Inertia * P.airQuick * (in.weight * P.airFlip - w);
			else if (help) torque += Inertia * 12 * (finish(s.pitch, w, s.wheelie || (in.throttle > 0.25 && !s.hill) ? std::max(s.balance - rad(3.6), rad(27)) + floor : rad(6) + floor, s.left) - w);
		}
	}

	v = std::max((ramp || back.soft) && down ? in.throttle * 2 : 0, v + along / m * dt);
	s.speed = v * Units;
	s.rise += upward / m * dt;
	s.pitchVel = w + torque / Inertia * dt;
	s.ax += (along / m - s.ax) * std::min(1.0, dt * 60);
	s.az += (upward / m - s.az) * std::min(1.0, dt * 60);
	s.squatVel += back.net / P.rear.hub * dt;
	s.diveVel += fore.net / P.front.hub * dt;
	s.squat += s.squatVel * dt;
	s.dive += s.diveVel * dt;
	if (s.squat > Hard || s.squat < -KRear.droop) { s.squat = clampd(s.squat, -KRear.droop, Hard); s.squatVel = 0; }
	if (s.dive > Hard || s.dive < -KFront.droop) { s.dive = clampd(s.dive, -KFront.droop, Hard); s.diveVel = 0; }
	const double blowBack = bottom(back, s.squat, help), blowFore = cr < 0.2 ? 0 : bottom(fore, s.dive, help), blow = std::max(blowBack, blowFore);

	const double turned = s.pitchVel * dt;
	s.height += s.rise * dt;
	s.pitch = wrapAngle(s.pitch + turned);
	s.dist += s.speed / Units * dt;
	s.thrust = back.force;
	s.load = back.load;
	if (back.on) { s.grip = back.grip; s.rough = back.rough; } else s.grip = s.rough = 1;
	if (flying) {
		if (s.air == 0) { s.flip = s.turned = s.fell = 0; s.wheelie = s.airborne > 0.15; }
		s.air += dt;
		s.flip += turned;
		s.fell = std::max(s.fell, -s.rise);
	} else {
		if (s.air > 0.12) {
			const bool clean = back.on && up && rel > rad(MinAngle) && rel < rad(P.loopAngle);
			const double hit = std::max(blow, s.fell * 0.5);
			s.caught = 1 - clampd((std::abs(rel - s.balance) - rad(H.sure)) / rad(16), 0, 1);
			if (clean) s.stick = std::min(0.9, 0.35 + s.air * 0.3);
			s.extra = clampd(v / geared - 1, 0, 0.15);
			s.landing = std::max(s.landing, hit * 0.6);
			jolt(hit, s.turn, rel);
			if (s.air > 0.5) s.trick = { true, s.air, static_cast<int>(jround(s.flip / Tau)), static_cast<int>(jround(std::abs(s.turned) / Tau)), clean };
		}
		s.air = s.left = 0;
	}
	if (up) s.airborne += dt;
	else {
		if (s.airborne > 0.12) { s.landing = std::max(s.landing, -w); jolt(-w * 0.6, s.lean * 0.5, 0); }
		s.airborne = 0;
	}
	s.front = !up;
	if (down) s.hill = back.soft;

	if (cr < 0.35 || flying) for (const auto& part : P.fragile) {
		const double fwd = part[0], high = part[1];
		look(land, here + (fwd - ahead) * c - (high - above) * n, At);
		const double deep = At.h - (s.height + (fwd - ahead) * n + (high - above) * c);
		if (deep <= 0 || deep >= 1) continue;
		if (s.air > 0.4) s.crashed = "Landed on your head"; else (s.pitchVel > 0 ? s.looped : s.endo) = true;
	}
	if (!flying && (rel > rad(P.loopAngle) || rel < rad(-65))) (s.pitchVel > 0 ? s.looped : s.endo) = true;
}

void RideModel::step(const Input& in, const Motor& map, double fender, double dt, bool help, const Land& land) {
	RideState& s = S;
	s.landing = 0; s.trick = {}; s.looped = s.endo = false; s.crashed = "";
	if (!s.rolling) { s.rolling = true; s.rearSpin = s.frontSpin = s.speed / Units; }
	s.balance = balancePoint(s.speed / Units, s.air > 0 || (std::abs(s.slope) > 0.02 && !s.hill) ? 0 : s.slope);
	const int steps = std::max(1, static_cast<int>(std::ceil(dt * 480 - 0.01)));
	const double from = s.dist;
	for (int i = 0; i < steps; i++) substep(in, map, fender, help, dt / steps, land, s.dist - from);
	const bool flying = s.air > 0, wheelie = s.airborne > 0.1 && !flying;
	const double v = std::max(3.0, s.speed / Units);

	// Left alone, a wheelie tips further and faster. Working the gas or his weight catches it.
	const double works = std::abs(in.throttle - s.gas) + std::abs(in.weight - s.sway);
	s.tipping = wheelie ? (s.tipping + clampd(s.rel - s.balance, -0.15, 0.15) * P.help.tips * dt) * std::exp(-3 * works) : 0;
	s.gas = in.throttle; s.sway = in.weight;
	s.shakeVel += (-9.5 * 9.5 * s.shake - (3.4 - 1.6 * s.dazed) * s.shakeVel) * dt;
	s.shake += s.shakeVel * dt;
	s.dazed *= std::exp(-dt * 2.2);

	// Lean.
	const double hands = (1 - 0.3 * in.noHands) * (1 - 0.35 * s.hang), steering = 1.35;
	const double quick = (flying ? 0.4 : wheelie ? 0.88 : 1) * 13 * std::sqrt(T.steer) / (1 + v / 55) * Nimble * (1 - 0.35 * s.dazed) * hands;
	const double steer = in.steer * hands, grip = P.grip * T.grip * s.grip, most = std::min({ rad(P.maxLean), std::atan(grip * 0.94), std::atan(2.1 * v / G) }) * (wheelie ? 0.88 : 1);
	double target;
	if (flying) target = in.steer * 0.35 * std::min(1.0, s.air * 2);
	else {
		double turn = std::tan(steer * most) * G * steering / v + in.pull;
		if (in.onRoad) {
			const double cross = clampd(steer * std::min(6.2 * T.steer, v * std::sin(0.5)) + in.pull, -in.roomLeft, in.roomRight);
			turn = (cross / v - std::sin(in.heading)) * quick * 0.28;
		}
		target = clampd(std::atan(turn * v / (G * steering)), -most, most);
	}
	for (int i = 0; i < 2; i++) {
		s.leanVel += (quick * quick * (target - s.lean) - 2 * 0.9 * quick * s.leanVel) * dt / 2;
		s.lean += s.leanVel * dt / 2;
	}
	if (flying) s.yaw = 0;
	else {
		const double pull = G * steering * std::tan(s.lean + s.shake * 0.5), busy = clampd(std::abs(s.thrust) / std::max(1.0, s.load * grip), 0, 1), holds = grip * G * steering;
		const double lost = std::max(0.0, std::abs(pull) - holds * std::sqrt(1 - busy * busy * 0.8) * (1 - 0.5 * std::max(s.slip, s.skid)));
		s.yaw = clampd(pull, -holds, holds) * (1 - 0.3 * s.slide) / v;
		s.slide = clampd(s.slide + (lost * 0.25 - s.slide * 4 * (help ? 1 : 0.6)) * dt, 0, 1);
		if (s.speed > 3) s.speed -= (std::abs(pull) * 0.035 + s.slide * grip * G * 0.6) * Units * dt;
		if (s.slide > 0.62 && s.speed > 20) s.crashed = "Slid out";
	}

	// Turning round in the air, about the vertical.
	if (flying) {
		if (std::abs(in.steer) > 0.4 && !s.hill && s.air > 0.15 && s.air + s.left > 0.8) s.turnVel += (in.steer * P.airTurn - s.turnVel) * std::min(1.0, dt * P.airQuick);
		else if (help) s.turnVel += (finish(s.turn, s.turnVel, 0, s.left) - s.turnVel) * std::min(1.0, dt * 12);
		s.turn += s.turnVel * dt;
		s.turned += s.turnVel * dt;
	} else {
		s.turn = wrapAngle(s.turn);
		if (std::abs(s.turn) > 1.1) s.crashed = "Landed sideways";
		s.turn *= std::exp(-9 * dt);
		s.turnVel = 0;
	}
}

// ---------------------------------------------------------------- combos
double Score::add(const std::string& name, double worth) {
	active = true; down = 0; count++;
	const auto at = std::find(recent.begin(), recent.end(), name);
	const bool fresh = at == recent.end();
	if (fresh) moves++; else recent.erase(at);
	recent.insert(recent.begin(), name);
	if (recent.size() > 4) recent.resize(4);
	const double paid = jround(worth * multiplier() * (fresh ? 1 : 0.4));
	cash += paid;
	return paid;
}
Banked Score::step(const RideState& s, double dt) {
	if (s.air > 0.1 ? time > 0 : s.rel >= rad(MinAngle) && s.speed >= 8) {
		active = true; down = 0; time += dt; longest = std::max(longest, time);
		cash += 8 * multiplier() * clampd(s.speed / 50, 0.4, 2) * (s.scraping ? 1.5 : 1) * dt;
		return {};
	}
	if (!active || s.air > 0) return {};
	if ((down += dt) > 0.25) time = 0;
	if (down < 1.3) return {};
	const Banked done{ count > 0 || longest >= 0.6, std::floor(cash), longest, multiplier() };
	*this = {};
	return done;
}
double Score::judge(const Landed& t, std::string& name) {
	const int n = std::abs(t.flips);
	const double each = t.flips < 0 ? 85 : 60;
	name.clear();
	if (n) name = (n == 1 ? std::string() : n == 2 ? "Double " : n == 3 ? "Triple " : n == 4 ? "Quad " : std::to_string(n) + "x ") + (t.flips < 0 ? "frontflip" : "backflip");
	if (t.spins) name += (n ? " + " : "") + std::to_string(t.spins * 360);
	if (name.empty() && t.air > 1.4) name = "big air";
	if (!name.empty() && name[0] >= 'a' && name[0] <= 'z') name[0] = static_cast<char>(name[0] - 32);
	return jround((std::max(0.0, t.air - 0.5) * 12 + each * n * (n + 1) / 2 + 55.0 * t.spins * (t.spins + 1) / 2) * (t.clean ? 2 : 1));
}
} // namespace rb
