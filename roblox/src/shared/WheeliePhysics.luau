-- The riding model. Pure maths with no Roblox calls, so tests/ can run it.
-- The bike is an inverted pendulum pivoting on the rear contact patch.

local Config = require("./Config")
local P, F = Config.Physics, Config.Fender

local Physics = {}

local rad = math.rad
local CG = rad(P.CgAngle)

Physics.BalanceAngle = rad(90 - P.CgAngle)

function Physics.newState(yaw: number?)
	return {
		speed = 0,
		pitch = 0,
		pitchVel = 0,
		lean = 0,
		yaw = yaw or 0,
		scraping = false,
		looped = false,
		landedHard = false,
	}
end

function Physics.scrapeAngle(fenderHealth: number): number
	return rad(F.ScrapeAngle + (1 - fenderHealth / 100) * F.BendAngle)
end

-- input: throttle 0..1, brake 0..1, steer -1 (left)..1 (right), weight -1 (forward)..1 (back)
function Physics.step(s, input, map, fenderHealth: number, offroad: boolean, dt: number)
	local wheelUp = s.pitch > 0.01

	local top = if offroad then math.min(map.top, P.OffroadSpeed) else map.top
	local thrust = 0
	if s.speed < top then
		thrust = input.throttle * map.accel * (1 - (s.speed / top) ^ 3)
	end
	local brake = 0
	if s.speed > 0 then
		brake = input.brake * (if wheelUp then P.BrakeRear else P.BrakeBoth)
	end
	local coast = P.Coast + (if s.speed > top then 20 else 0)
	s.speed = math.max(0, s.speed + (thrust - brake - coast) * dt)

	local angle = CG + s.pitch
	local arm = P.CgDistance / P.Inertia
	local accel = (thrust - brake) * arm * math.sin(angle)
		- P.Gravity * arm * math.cos(angle)
		+ input.weight * P.LeanTorque

	-- The tail props the bike up until the fender snaps off.
	s.scraping = false
	if fenderHealth > 0 then
		local over = s.pitch - Physics.scrapeAngle(fenderHealth)
		if over > 0 then
			s.scraping = true
			accel -= over * F.Support + math.max(0, s.pitchVel) * 8
		end
	end

	local damping = P.Damping
	if wheelUp and math.abs(s.pitch - Physics.BalanceAngle) < rad(P.AssistRange) then
		damping += P.AssistDamping
	end
	s.pitchVel = (s.pitchVel + accel * dt) * math.exp(-damping * dt)
	s.pitch += s.pitchVel * dt

	s.landedHard = false
	if s.pitch <= 0 then
		s.landedHard = s.pitchVel < -1.6
		s.pitch, s.pitchVel = 0, 0
	end
	s.looped = s.pitch > rad(P.LoopAngle)

	local authority = if wheelUp then 0.6 else 1
	local targetLean = input.steer * rad(P.MaxLean) * authority * math.min(1, s.speed / 20)
	s.lean += (targetLean - s.lean) * (1 - math.exp(-6 * dt))
	-- Extra grip over real gravity so the bike feels nimble; positive yaw is left.
	local yawRate = 38 * math.tan(s.lean) / math.max(s.speed, 22)
	if s.speed < 20 then
		yawRate += input.steer * 1.6 * math.min(1, s.speed / 5) * (1 - s.speed / 20)
	end
	s.yaw -= yawRate * dt
	return s
end

return Physics
