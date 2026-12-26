// The whole game apart from drawing it: where he is on the highway, the traffic, tricks, combos, crashes, how he sits on the bike and where the
// camera is. Nothing of Unreal in here, so unreal/tests can play it. Everything is in game units, 3 to a metre, y up, forward -z, right +x.
#pragma once
#include "RideCore.h"

namespace rb {
struct Vec {
	double x = 0, y = 0, z = 0;
	Vec operator+(const Vec& o) const { return { x + o.x, y + o.y, z + o.z }; }
	Vec operator-(const Vec& o) const { return { x - o.x, y - o.y, z - o.z }; }
	Vec operator*(double k) const { return { x * k, y * k, z * k }; }
	Vec& operator+=(const Vec& o) { x += o.x; y += o.y; z += o.z; return *this; }
	double dot(const Vec& o) const { return x * o.x + y * o.y + z * o.z; }
	Vec cross(const Vec& o) const { return { y * o.z - z * o.y, z * o.x - x * o.z, x * o.y - y * o.x }; }
	double length() const { return std::sqrt(dot(*this)); }
	Vec unit() const { const double l = length(); return l > 1e-9 ? *this * (1 / l) : Vec{ 0, 1, 0 }; }
};
struct Quat {
	double x = 0, y = 0, z = 0, w = 1;
	static Quat about(const Vec& axis, double angle) { const double s = std::sin(angle / 2); return { axis.x * s, axis.y * s, axis.z * s, std::cos(angle / 2) }; }
	static Quat between(const Vec& a, const Vec& b); // the shortest way round from one direction to another
	static Quat basis(const Vec& up, const Vec& side); // y along `up`, x as near `side` as it can be
	Quat operator*(const Quat& q) const { return { w * q.x + x * q.w + y * q.z - z * q.y, w * q.y - x * q.z + y * q.w + z * q.x, w * q.z + x * q.y - y * q.x + z * q.w, w * q.w - x * q.x - y * q.y - z * q.z }; }
	Quat back() const { return { -x, -y, -z, w }; }
	Quat unit() const { const double l = std::sqrt(x * x + y * y + z * z + w * w); return { x / l, y / l, z / l, w / l }; }
	Vec turn(const Vec& v) const { const Vec u{ x, y, z }, t = u.cross(v) * 2; return v + t * w + u.cross(t); }
};
struct Frame { // a place and a direction
	Vec at; Quat turn;
	Frame operator*(const Frame& o) const { return { at + turn.turn(o.at), turn * o.turn }; }
	Vec point(const Vec& v) const { return at + turn.turn(v); }
	Frame back() const { const Quat q = turn.back(); return { q.turn(at * -1), q }; }
};

// The bones, in the order of Shapes.inl.
enum Bone { Torso, Head, UpperArmR, ForeArmR, HandR, ThighR, ShinR, FootR, UpperArmL, ForeArmL, HandL, ThighL, ShinL, FootL, Bones };
extern const char* const BoneName[Bones];
Vec boneRest(int bone); // where a bone starts in the model, units
// Where each bone has taken the skin: a point p of the model, in units, ends up at pose[b].at + pose[b].turn.turn(p - boneRest(b)).
struct RiderPose { Frame bone[Bones]; };

// ---------------------------------------------------------------- crash physics
class Tumbler { // the bike: a rigid body with contact impulses and friction
public:
	Vec position, velocity, turning; Quat turn; double hit = 0;
	void start(const Frame& at, std::vector<Vec> hull, const Vec& speed, const Vec& spin, double gyration);
	void step(double dt);
private:
	std::vector<Vec> Points; double K2 = 1, Spare = 0;
	double push(const Vec& r, const Vec& normal, double depth);
};
enum Joint { Pelvis, Neck, Skull, ShoulderR, ShoulderL, ElbowR, ElbowL, WristR, WristL, HipR, HipL, KneeR, KneeL, AnkleR, AnkleL, Joints };
class Ragdoll { // the rider: joints with weight, held together by rods
public:
	Vec now[Joints]; double hit = 0;
	void start(const Vec (&joints)[Joints], const Vec (&speeds)[Joints]);
	void step(double dt);
private:
	struct Rod { int a, b; double length; }; Vec Old[Joints]; std::vector<Rod> Rods, Limits; double Spare = 0;
	void joint();
};

// ---------------------------------------------------------------- traffic
enum CarKind { Sedan, Hatch, Suv, Pickup, Van, BoxTruck, Semi, CopCar, CarKinds };
struct KindInfo { const char* name; double len, wide, tall, go, stop; int share; bool heavy; };
const KindInfo& kindInfo(int kind);
struct Car {
	int kind = Sedan, dir = 1, lane = 1, to = -1; bool on = false, passed = false, braking = false;
	double d = 0, x = 0, v = 0, a = 0, want = 30, path = 0, from = 0, headway = 1.2, room = 6, eager = 1, think = 0, since = 9, held = 0, quiet = 0, tap = 0, hit = 0, still = 0, tilt = 0;
	double chase = 0, slip = 0, bust = 0, out = 0; int flank = 0; bool seen = false; // the police: how long they have been after him, and how near they are to having or losing him
};
struct Other { double d = 0, x = 0, v = 0; }; // another bike on the road, for the drivers to see

// ---------------------------------------------------------------- the game
struct Controls { double throttle = 0, brake = 0, steer = 0, weight = 0; bool trick[8] = {}; }; // weight: 1 back, which lifts the front
enum class Happened { Crash, Recover, Move, Knock, Paid, Landing, Boost, Launch, Pass, Horn, Thump, Swoosh, FenderGone, Spotted, Escaped, Busted, Wrecked, Coin, Won, Lost, Thunder, Daily, Star, Flew };
struct Event { Happened what; std::string text; double value = 0; Landed landed = {}; };
enum View { Behind, Low, Beside, Eyes, Views };
struct Eye { Vec at, to; double roll = 0, fov = 60; };
struct Settings { int bike = 0, motor = 2; bool help = true, calm = false, traffic = true; Tune tune; };

class RideGame {
public:
	Settings set; RideModel ride; Score score; std::vector<Car> cars; std::vector<Event> events; // events: emptied by whoever draws the game
	double d = 60, x = 7, heading = 0, fender = 100, best = 0, cash = 0, clock = 0; bool crashed = false; View view = Behind;
	Input input;
	bool pilot = false; double pull = 0; // steered by rb::Brain: which way it wants to go, m/s across
	double slow = 1, nitro = 0;          // what time runs at; and the extra push, 0..1
	int cops = 0; std::vector<Other> others; // how many patrol cars may be about
	void chaseNow(); bool chased() const; void callOff();
	void again(double along, double across, double speed) { recover(); place(along, across, speed); events.clear(); }
	const Vec& doll(int joint) const { return Doll.now[joint]; } bool boosting() const { return nitro > 0 && ride.S.air <= 0 && !crashed; }
	double foldAt() const { return Hung; }
	explicit RideGame(const Settings& s = {});
	void choose(const Settings& s);      // another bike, motor or tuning: from the next moment he stands still
	void tick(double dt, const Controls& c); // dt: real seconds
	void place(double along, double across, double speed);
	// To draw, all brought up to date by tick():
	Frame bikeAt, rearAt, frontAt, barsAt, fenderAt; RiderPose rider; Frame riderAt; Eye eye; // riderAt: what the pose is measured from
	Frame carAt(const Car& c, double ahead = 0) const; // ahead: that much further along, for the two halves of a lorry
	const Motor& motor() const { return bikes()[set.bike].maps[set.motor]; }
	const Motor& motorOf(int i) const { return bikes()[set.bike].maps[i]; }
	bool wheelie() const { return ride.S.air > 0.1 ? score.time > 0 : ride.S.rel >= rad(12) && ride.S.speed >= 8; }
	int tricking() const { return Doing; } // the trick he is doing, or -1
	bool flying() const { return ride.S.air > 0; }
	double pace() const { return Pace; }

private:
	double Spare = 0, Pace = 1, CrashTimer = 0, WasAir = 0, Wear = 0, Paying = 0, Seed = 7;
	bool Boosted = false; int Doing = -1; bool DoingAir = false, Paid = false, Held[8] = {}, Spent[8] = {}; double DoingFor = 0; int Knocks = 0;
	struct { int side = 0, row = 0; double since = 9, held = 0; } Swing;
	Tumbler Bike; Ragdoll Doll; Vec Middle; Quat BoneAt[Bones], BoneTurn[Bones]; 
	double Spun = 0, FrontSpun = 0, Counter = 0, Corner = 0, Pivot = 0, Bars = 0, Hung = 0, Lean = 0, Moving = 0; int Clip = -1; double ClipTime = 0; RiderPose Raw; Vec Sway, SwayV; double WasLean = 0, WasSpeed = 0;
	double CamX = 7, CamHeading = 0, Roll = 0, Push = 0, Kick = 0, Rush = 0, Lift = 0, Cine = 0, Close = 0, Side = 0, CamUp = 0, Clear = 1, CrashRise = 6, Shake = 0, Level = 0, Glance = 0, Bank = 0; View Was = Behind;
	double chance() { Seed = std::fmod(Seed * 16807, 2147483647.0); return Seed / 2147483647; }
	double between(double a, double b) { return a + (b - a) * chance(); }
	void tell(Happened what, std::string text = {}, double value = 0) { events.push_back({ what, std::move(text), value }); }
	void step(); bool follow(); void guide(); void tricks(double dt); void crash(const char* why, double wall = 0); void recover(); void move(const std::string& name, double worth, const std::string& more = {});
	Frame road(double along, double across, double turn = 0) const; double floorAt(double along, double across) const;
	void send(Car& c, bool anywhere); double home(const Car& c, int lane) const; bool clear(const Car& c, int lane) const; double leader(const Car& c, int lane, double& speed) const; void drive(Car& c, double dt); void traffic(double dt); void meetings(); void patrol(Car& c, double dt); Happened pursue(Car& c, double dt); double CopRest = 0;
	void drawBike(double dt); void drawRider(double dt); void drawCrash(); void placeCamera(double dt); int clip() const;
};
} // namespace rb
