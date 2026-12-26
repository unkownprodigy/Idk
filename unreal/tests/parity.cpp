// The C++ riding model against the web game's, step by step. See run.sh.
#include "RideCore.h"
#include <cstdio>
#include <fstream>
#include <iostream>
#include <sstream>
int main(int, char** argv) {
	std::ifstream f(argv[1]); std::string line; rb::RideModel ride; rb::Score score; rb::Motor map{}; bool help = true; double d = 0, x = 0, worst = 0; long n = 0, wrong = 0;
	while (std::getline(f, line)) {
		std::istringstream in(line); std::string kind; in >> kind;
		if (kind == "R") { int b, m, h; double v; rb::Tune t; in >> b >> m >> h >> x >> d >> v >> t.power >> t.mass >> t.spring; ride.fit(b, t); ride.reset(v); score = {}; map = rb::bikes()[b].maps[m]; help = h; continue; }
		rb::Input i; int road; double want[18], won; int bad; in >> i.throttle >> i.brake >> i.steer >> i.weight >> road >> i.heading; i.onRoad = road; for (double& w : want) in >> w; in >> won >> bad; std::string name; std::getline(in >> std::ws, name);
		ride.step(i, map, 100, 1.0 / 120, help, [&](double u, rb::Spot& o) { rb::ground(d + u * 3, x, o); });
		const auto& s = ride.S; d = rb::wrapD(d + s.speed / 120);
		double paid = 0; std::string called; const auto b = score.step(s, 1.0 / 120); if (b.any) paid = b.cash; if (s.trick.any) paid += score.judge(s.trick, called);
		const double got[18] = { s.speed, s.pitch, s.pitchVel, s.lean, s.height, s.rise, s.squat, s.dive, s.rearSpin, s.yaw, s.air, s.flip, s.turn, s.body, s.slide, s.shake, s.dist, s.scrape };
		for (int k = 0; k < 18; k++) { const double e = std::abs(got[k] - want[k]) / (k == 17 ? 1000 : 1); if (e > 1e-4 && wrong < 5) printf("step %ld value %d: %.9g, web %.9g\n", n, k, got[k], want[k]); worst = std::max(worst, e); }
		if (paid != won || called != name || (s.looped || s.endo || *s.crashed) != (bad != 0)) { if (wrong < 5) printf("step %ld: paid %g '%s', web %g '%s'\n", n, paid, called.c_str(), won, name.c_str()); wrong++; }
		n++;
	}
	printf("%ld steps, biggest difference %.2g, wrong results %ld\n", n, worst, wrong);
	return n < 1000 || worst > 1e-4 || wrong;
}
