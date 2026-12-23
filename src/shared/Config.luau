-- Every number you are likely to want to tune lives here.
-- Scale: 3 studs = 1 metre. Speeds are studs/second.

local Config = {}

Config.STUDS_PER_METER = 3

-- Bike geometry. Bike space has its origin at the rear axle, forward is -Z.
Config.WHEEL_RADIUS = 1
Config.WHEELBASE = 4.4
Config.ROOT_OFFSET = { 0, 1, -2 }

Config.Physics = {
	Gravity = 29.4,
	CgDistance = 3, -- rear contact patch to centre of mass (bike + rider)
	CgAngle = 42, -- degrees above horizontal; balance point is 90 - this
	Inertia = 12,
	LeanTorque = 3.2, -- rider shifting weight forward / back
	Damping = 1.2,
	AssistDamping = 3.0, -- extra damping near the balance point. 0 = hardcore
	AssistRange = 14, -- degrees either side of the balance point
	LoopAngle = 86, -- past this you have looped out
	BrakeRear = 26, -- rear brake with the front wheel up
	BrakeBoth = 44, -- both brakes with both wheels down
	Coast = 2.5,
	MaxLean = 38,
	OffroadSpeed = 40,
}

Config.Fender = {
	ScrapeAngle = 62, -- the tail touches the road here
	BendAngle = 10, -- a fully bent fender touches this much later
	Support = 60, -- how hard the tail props the bike up
	DamagePerSecond = 16, -- at 50 studs/s
	RepairCost = 150,
}

Config.Wheelie = {
	MinAngle = 12,
	MinSpeed = 8,
	Grace = 0.2, -- front wheel may touch this long without ending the wheelie
	MinDuration = 0.6, -- shorter hops pay nothing
	CashPerSecond = 12,
	MultiplierEvery = 5, -- seconds per +1x
	MaxMultiplier = 8,
	ScrapeBonus = 1.5,
}

-- Power maps: accel is peak thrust, top is top speed.
Config.PowerMaps = {
	{ name = "10 HP  Learner", accel = 25, top = 62, cost = 0 },
	{ name = "35 HP  Trail", accel = 30, top = 76, cost = 750 },
	{ name = "60 HP  Race", accel = 36, top = 92, cost = 3000 },
	{ name = "80 HP  Alpha", accel = 43, top = 112, cost = 9000 },
}

Config.Colors = {
	{ name = "White", rgb = { 232, 234, 236 }, cost = 0 },
	{ name = "Grey", rgb = { 92, 100, 98 }, cost = 0 },
	{ name = "Red", rgb = { 200, 32, 38 }, cost = 500 },
	{ name = "Volt", rgb = { 190, 240, 40 }, cost = 1500 },
	{ name = "Sunset", rgb = { 255, 120, 60 }, cost = 1500 },
}

Config.CRASH_SECONDS = 2.6

-- Upload assets/motor_loop.wav in Studio's Asset Manager, then paste the ID
-- here, e.g. "rbxassetid://123456". Left empty, the motor is silent.
Config.MOTOR_SOUND_ID = ""

return Config
