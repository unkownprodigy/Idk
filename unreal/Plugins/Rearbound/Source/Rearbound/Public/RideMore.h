// What goes on round the ride: the crew and rivals, story and missions, today's list, the garage, coins, nitro and slow motion, the sky and
// the weather, sparks and smoke, the replay, photos and the menus. Nothing of Unreal in here, so unreal/tests can play all of it.
#pragma once
#include "RideGame.h"
#include <array>
#include <deque>
#include <map>
#include <memory>

namespace rb {
struct Dice { double seed = 11; double roll() { seed = std::fmod(seed * 16807, 2147483647.0); return seed / 2147483647; } double between(double a, double b) { return a + (b - a) * roll(); } };

// ---------------------------------------------------------------- someone else at the bars (js/crew.js)
struct Him { double speed = 0, d = 0, x = 0; bool up = false; }; // whoever is being ridden with
class Brain {
public:
	int id = 0; double line = 14, time = 0, keen = 0; bool alone = false; // alone: nobody to keep up with, he just rides
	double race = 0;   // racing: how fast, as a share of `top`; 0 is not racing
	double top = 100, late = 0; Dice dice;
	Controls think(double dt, RideGame& g, const Him& him, const std::vector<Car>& cars, const std::vector<Other>& others);
	double pick(const RideGame& g, const Him& him, double to, const std::vector<Other>& others) const;
	void fresh() { Plan = {}; Plan.left = dice.between(0.6, 2.5); }
private:
	struct { bool up = false, flown = false; double left = 1, tries = 0, wait = 2, hold = 0, held = 0; int trick = -1, flip = 0; } Plan; double Think = 0;
	bool open(const RideGame& g, double to, const std::vector<Car>& cars) const;
};
// Who he is and all he wears: places in the lists below; `shell` colours what is on his head or face.
struct Wear { int skin = 0, hair = 0, locks = 0, beard = 0, face = 0, build = 0, head = 0, shell = 0, legs = 0, shoes = 0, gloves = 0; bool operator==(const Wear&) const = default; };
struct Look { const char* name; unsigned paint, dye, glow; int bike; Wear wear = {}; }; // a rider: bike colour, clothes, light under the bike (0xrrggbb, 0 for none)
const std::vector<Look>& people();
struct Mate { // rides the same physics he does
	RideGame game; Brain brain; Look look; bool on = false; double gone = 0, was = 0, lost = 0; bool fell = false;
	Mate(int id, const Look& l);
	void join(const Him& him, bool beside); void tick(double dt, const Him& him, const std::vector<Car>& cars, const std::vector<Other>& others);
	bool lifted() const { return on && !game.crashed && game.ride.S.air <= 0 && game.ride.S.rel > rad(12); }
};

// ---------------------------------------------------------------- missions (js/missions.js)
struct Said { const char* who; const char* what; };
struct Gate { double ahead, x; };
struct Job {
	const char *id, *title; int chapter, hour; const char* kind; double need; int times; std::vector<std::string> names; const char* text; double par, cash;
	double time = 0; std::vector<Gate> gates = {}; const char* rival = ""; double pace = 0, keen = 0; bool cops = false, whole = false; const char* gift = ""; std::vector<Said> say = {}; Said end = { "", "" };
};
const std::vector<Job>& jobs(); const char* chapterName(int chapter); int jobAt(const std::string& id);
struct Now { bool up = false; double wheel = 0, cash = 0; int mult = 1; double run = 0, gone = 0, x = 0; bool rival = false, rivalUp = false; double rivalGone = 0; };
class Run { // one go at a job
public:
	const Job* job; enum { On, Won, Lost } state = On; std::string why; double time = 0, n = 0, need = 1, mine = 0, theirs = 0, gapped = 0, wait = 0; int gate = 0, crashes = 0, missed = 0; std::vector<std::string> names; bool passed = false;
	explicit Run(const Job& j);
	void tell(const char* what, const std::string& name = {}, double a = 0, bool b = false); void step(double dt, const Now& now);
	double left() const { return job->time > 0 ? std::max(0.0, job->time - time) : 1e9; }
	std::array<bool, 3> stars() const; std::string line() const;
private:
	bool is(const char* kind) const { return std::string(job->kind) == kind; } void finish(bool won, std::string reason = {}); void reach(double v);
};
std::string third(const Job& j);
struct Task { std::string kind, text; double n; bool adds; double cash; };
std::array<Task, 3> today(int day); // day: 20261226

// ---------------------------------------------------------------- the garage
struct Item { const char* key; const char* name; double cost; unsigned colour; int stars; }; // stars: how many it opens at, or 0
const std::vector<Item>& paints(); const std::vector<Item>& glows(); const std::vector<Item>& smokes(); const std::vector<Item>& clothes(); const std::vector<Item>& fun();
double motorCost(int motor);
const std::vector<Item>&skins(), &hairs(), &locks(), &beards(), &faces(), &builds(), &heads(), &shells(), &legs(), &shoes(), &gloves();
struct Who { const char* name; double cost; const char* from; int top; Wear wear; }; const std::vector<Who>& whos(); // whole riders; from: whose story gives it, or nothing
double thick(int build, int bone); // how stout a part of him is, 1 as he comes
const char* rankName(int level); double rankAt(int level); // what a level is called, and the points it starts at
 constexpr double RoadBikeCost = 15000;

// ---------------------------------------------------------------- the sky
struct Sky {
	double hour = 17.4, wet = 0, rain = 0, flash = 0; bool moves = true, storm = false;
	double high = 9, bearing = 17, sun = 9, dark = 0.4, fog = 0.012, bias = 0.3; Vec warm{ 1, 0.72, 0.48 }; // degrees, lux, 0..1
	void choose(int preset, bool now); void tick(double dt, Dice& dice, std::vector<Event>& events); int preset = 0;
private:
	double Goal = 17.4, GoalWet = 0, GoalRain = 0, Next = 6, Thunder = -1; bool Going = false;
};
extern const char* const SkyName[5];

// ---------------------------------------------------------------- sparks, smoke, dust, spray, rain and tyre marks
enum GrainKind { Streak, Puff, GrainKinds };
struct Grain { int kind = Streak; Vec at, v; double age = 0, life = 0, size = 1, grow = 0, drag = 0, fall = 0; float r = 1, g = 1, b = 1, a = 1; bool bounce = false; };
struct Mark { Vec at; double yaw = 0, wide = 0.3, dark = 0; };
class Dust {
public:
	static constexpr int Most[GrainKinds] = { 420, 260 }, Drops = 380, Marks = 260;
	std::vector<Grain> grains[GrainKinds]; std::vector<Mark> marks; int laid = 0; Dice dice; // laid: how many marks ever, each at laid % Marks
	Dust(); void tick(double dt); void ride(const RideGame& g, double dt, double wet, unsigned smoke, bool him); void burst(const Vec& at, int count, float r, float g, float b, double speed);
	void crash(const Vec& at, const Vec& v); void puff(const Vec& at, const Vec& v, double size, double life, float r, float g, float b, float a);
	static Grain drop(int i, const Vec& eye, double clock, double rain); // the rain round the camera
private:
	void add(const Grain& g); int Next[GrainKinds] = {}; double Owed[6] = {}; Vec LastMark;
};

// ---------------------------------------------------------------- everything that is drawn
struct Figure { bool on = false, fender = true; int bike = 0; Frame part[5], riderAt; RiderPose pose; Look look{}; bool boost = false; };
struct CarShow { bool on = false; int kind = 0; Frame at, tail; bool braking = false, siren = false; };
constexpr int MostMates = 4, MostCars = 23;
struct Scene { Figure him, mate[MostMates]; std::array<CarShow, MostCars> car; Eye eye; };
Scene between(const Scene& a, const Scene& b, double k);
class Tape { // the last seconds, to be seen again from the side
public:
	static constexpr double Rate = 30, Long = 16; std::deque<Scene> shots; double at = 0; int angle = 0; bool still = false; double pace = 0.6;
	void record(double dt, const Scene& s); void rewind() { at = std::max(0.0, length() - 9); angle = 0; still = false; Cut = 0; } double length() const { return shots.empty() ? 0 : static_cast<double>(shots.size() - 1) / Rate; }
	Scene play(double dt); static constexpr int Angles = 5; bool automatic = true;
private:
	double Owed = 0, Cut = 0; Vec Post; int Set = -1;
};

struct Coin { double d, x, y, away = 0; };
struct Keys { bool up = false, down = false, left = false, right = false, ok = false, back = false, menu = false, replay = false, photo = false, sky = false, nitro = false, slow = false, view = false; double turn = 0, tilt = 0, zoom = 0; }; // the first ten: just pressed
// ---------------------------------------------------------------- fingers on a screen
struct Finger { int id; double x, y; }; // across and down, as shares of the screen's height
struct Pad { const char* name; double x, y, r; bool down = false; };
class Touch { // a stick wherever the left thumb lands; buttons under the right one
public:
	std::vector<Pad> pads; bool on = false, stick = false; double sx = 0, sy = 0, kx = 0, ky = 0; // on: a finger has been seen; s: where the stick began, k: how far it is pushed, -1..1
	void tick(const std::vector<Finger>& now, double wide, bool riding, Controls& c, Keys& k); void lay(double wide, bool riding);
	bool tapped = false; double tx = 0, ty = 0; // a new finger that hit no button
private:
	std::map<int, int> Held; int Stick = -1; bool More = false, Riding = false;
};
struct Row { std::string text, note; bool can = true; std::function<void()> does, left, right; unsigned colour = 0; bool head = false; };

class World {
public:
	double moment = 0; void press(int i); int level() const; double note(const char* key, double v); Wear wears() const; // moment: how long a close call still slows everything; press: that row of the menu, by hand
	RideGame game; std::vector<std::unique_ptr<Mate>> mates; std::unique_ptr<Mate> rival; std::unique_ptr<Run> run; Sky sky; Dust dust; Tape tape; std::vector<Coin> coins; std::vector<Event> events;
	std::map<std::string, double> kept; bool dirty = false; int day = 20260101; // kept: everything worth saving; dirty: save it
	Scene scene; double flow = 0.5, clock = 0; bool dressed = true; // dressed: another bike or colour, so put it on
	enum class At { Title, Riding, Menu, Replay, Photo } at = At::Title;
	explicit World(const std::map<std::string, double>& saved, int today_);
	void tick(double dt, const Controls& c, const Keys& k);
	double get(const std::string& key, double otherwise = 0) const { const auto f = kept.find(key); return f == kept.end() ? otherwise : f->second; }
	void set(const std::string& key, double v) { kept[key] = v; dirty = true; }
	int stars() const; bool opened(int job) const; void begin(int job); void drop(); void ride();
	// The menu: a heading, some lines of talk and rows to choose from.
	std::string page = "main", title; std::vector<std::string> talk; std::vector<Row> rows; int row = 0; void go(const std::string& to); void draw();
	std::string line() const; double lineLeft() const { return run ? run->left() : 1e9; } const Gate* nextGate() const; Vec gateAt(int i) const; double From = 0;
	unsigned colour(const std::vector<Item>& list, const char* kind) const; bool music() const { return get("music", 1) > 0; }
	bool frozen() const { return at == At::Menu || at == At::Photo || at == At::Replay; } int riders() const { int n = 0; for (const auto& m : mates) n += m->lifted(); return n; }
private:
	Brain Demo; Dice Luck; double Was = 0, Miles = 0, Gone = 0, RunFrom = 0, Together = 0, Over = 0, Turn = 0, Tilt = 0.25, Far = 12; bool WasUp = false, Dry = false; int Asked = -1; std::string Before = "main"; At Under = At::Title; struct { bool won = false; std::string why; std::array<bool, 3> stars{}; double cash = 0; std::string gift; int job = -1; } How;
	void fit(); void hear(const Event& e); void fill(const char* kind, double amount); void finish(); void show(double dt); void gather(bool beside); void lay(); void pickUp(double dt); void play(double dt, const Controls& c, const Keys& k); void buy(const std::string& key, double cost, const std::function<void()>& then);
	void shelf(const std::vector<Item>& list, const char* kind); Him him() const; void say(Happened what, const std::string& text, double v = 0) { events.push_back({ what, text, v }); }
};
} // namespace rb
