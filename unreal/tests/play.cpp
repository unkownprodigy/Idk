// Plays the whole game by script and checks that everything stays where it can be. See run.sh. With a file name it also writes poses to draw.
#include "RideGame.h"
#include <cstdio>
#include <map>
using namespace rb;
static int bad = 0; static void must(bool ok, const char* what) { if (!ok && bad++ < 12) printf("WRONG: %s\n", what); }
int main(int argc, char** argv) {
	std::map<std::string, int> seen; double worst = 0, jumpy = 0, dug = 0, stretch = 0; long n = 0, apart = 0; FILE* out = argc > 1 ? fopen(argv[1], "w") : nullptr;
	for (int run = 0; run < 18; run++) {
		Settings set; set.bike = run % 3; set.help = run % 4 != 3; set.motor = 1 + run % 3; RideGame g(set); g.view = static_cast<View>(run % 4); if (run % 2) g.place(1000 + run * 330, run % 4 == 1 ? 14 : 0, 50);
		Vec was = g.eye.at; bool crash = false; double air = 0;
		for (int i = 0; i < 60 * 60; i++) {
			const RideState& s = g.ride.S; Controls c; const double e = (s.rel + s.pitchVel * 0.3) * 57.3 - 42; const int t = i / 150 % 9;
			c.throttle = s.air > 0 ? 0 : e < 2 || run % 6 == 5 ? 1 : 0; c.weight = s.air > 0 ? (run % 5 == 2 ? 1 : 0) : e < -4 && s.speed > 18 ? 1 : e > 4 ? -1 : 0; c.steer = i / 40 % 5 == 0 ? (i / 40 % 2 ? 0.8 : -0.8) : clampd((7 - g.x) * 0.05, -0.3, 0.3);
			if (t < 8 && (s.air > 0.2 ? s.left > 0.6 : g.wheelie())) c.trick[t] = true;
			g.tick(1.0 / 60, c); n++;
			for (const Event& v : g.events) if (v.what == Happened::Move || v.what == Happened::Crash || v.what == Happened::Paid) seen[v.what == Happened::Crash ? "crash: " + v.text : v.what == Happened::Paid ? "paid" : v.text.substr(0, v.text.find(" x"))]++;
			g.events.clear();
			for (const Frame& f : { g.bikeAt, g.rearAt, g.frontAt, g.barsAt, g.fenderAt }) { const double l = f.turn.x * f.turn.x + f.turn.y * f.turn.y + f.turn.z * f.turn.z + f.turn.w * f.turn.w; must(std::isfinite(f.at.length()) && std::abs(l - 1) < 1e-3, "a part of the bike"); }
			const Frame* b = g.rider.bone; for (int k = 0; k < Bones; k++) must(std::isfinite(b[k].at.length()) && b[k].at.length() < 12, "a bone");
			if (!g.crashed) for (int k : { UpperArmR, UpperArmL, ThighR, ThighL }) for (int m = 0; m < 2; m++) { const double l = (b[k + m].at - b[k + m + 1].at).length(), l0 = k == UpperArmR || k == UpperArmL ? m ? 0.96 : 0.99 : (boneRest(k + m) - boneRest(k + m + 1)).length(); stretch = std::max(stretch, std::abs(l - l0)); }
			must(std::abs(g.x) <= Edge + 1e-9, "on the road"); must(g.eye.at.y > 0.3 && g.eye.fov > 30 && g.eye.fov < 120, "camera");
			if (!g.crashed && s.air <= 0 && s.speed > 1) { const double low = g.rearAt.at.y - g.ride.P.wheelRadius * Units; Spot o; ground(g.d + (g.ride.P.cgAhead - s.ahead * std::cos(s.pitch) + s.above * std::sin(s.pitch)) * Units, g.x, o); worst = std::max(worst, std::abs(low - o.h * Units)); if (std::abs(low - o.h * Units) > 0.8) apart++; }
			if (g.crashed) { dug = std::min(dug, g.bikeAt.point({ 0, 0.5, -2 }).y); must(g.riderAt.at.y > -0.5, "rider above the road"); }
			if (!crash && !g.crashed && i > 60 && air <= 0) jumpy = std::max(jumpy, (g.eye.at - was).length() * 60 - std::max(s.speed, 20.0));
			was = g.eye.at; crash = g.crashed; air = s.air;
			if (out && run < 6 && i % 97 == 0) { fprintf(out, "%d %d", g.crashed, set.bike); for (const Frame& f : { g.bikeAt, g.rearAt, g.frontAt, g.barsAt, g.fenderAt, g.riderAt }) fprintf(out, " %g %g %g %g %g %g %g", f.at.x, f.at.y, f.at.z, f.turn.x, f.turn.y, f.turn.z, f.turn.w); for (int k = 0; k < Bones; k++) fprintf(out, " %g %g %g %g %g %g %g", b[k].at.x, b[k].at.y, b[k].at.z, b[k].turn.x, b[k].turn.y, b[k].turn.z, b[k].turn.w); fprintf(out, " %g %g %g %g %g %g %g %d %d\n", g.eye.at.x, g.eye.at.y, g.eye.at.z, g.eye.to.x, g.eye.to.y, g.eye.to.z, g.eye.fov, g.tricking(), g.flying()); }
		}
	}
	must(apart < n / 1000, "back wheel off the ground"); must(stretch < 0.1, "stretched limbs");
	printf("%ld frames. Back wheel off the ground in %ld of them, by at most %.3f units, camera quicker than him by %.1f, limbs stretched %.2f, bike in the road %.2f\n", n, apart, worst, jumpy, stretch, dug);
	for (const auto& [name, count] : seen) printf("%s: %d; ", name.c_str(), count);
	printf("\n%d wrong\n", bad); if (out) fclose(out);
	return bad > 0;
}
