-- lune run tests/physics
local Config = require("../src/shared/Config")
local Physics = require("../src/shared/WheeliePhysics")
local Score = require("../src/shared/WheelieScore")

local DT = 1 / 120
local failures = 0
local function check(name, ok, detail)
	print((if ok then "ok    " else "FAIL  ") .. name .. "  " .. (detail or ""))
	if not ok then failures += 1 end
end
local function input(t) return { throttle = t.throttle or 0, brake = t.brake or 0, steer = t.steer or 0, weight = t.weight or 0 } end

-- Runs a rider function that only gets to change its inputs every `react` seconds,
-- based on what it saw `react` seconds ago.
local function ride(map, seconds, react, rider, health)
	local s, score = Physics.newState(), Score.new()
	health = health or 100
	local cur, seen, nextT = input({}), { pitch = 0, vel = 0, speed = 0 }, 0
	local out = { best = 0, maxPitch = 0 }
	for i = 1, seconds / DT do
		local t = i * DT
		if t >= nextT then
			cur = rider(seen, t)
			seen = { pitch = math.deg(s.pitch), vel = math.deg(s.pitchVel), speed = s.speed }
			nextT = t + react
		end
		Physics.step(s, cur, map, health, false, DT)
		if s.scraping then health = math.max(0, health - Score.fenderDamage(s.speed, DT)) end
		Score.step(score, s.pitch, s.speed, s.scraping, DT)
		out.best = math.max(out.best, score.time)
		out.maxPitch = math.max(out.maxPitch, math.deg(s.pitch))
		if s.looped then out.looped = t break end
	end
	out.speed, out.health, out.yaw, out.cash = s.speed, health, s.yaw, score.cash
	return out
end

for i, map in Config.PowerMaps do
	local r = ride(map, 4, 0.1, function() return input({ throttle = 1, weight = -1 }) end)
	check(`map {i}: weight forward keeps the front down`, r.maxPitch < 1, `max {r.maxPitch}`)
	local w = ride(map, 6, 0.1, function() return input({ throttle = 1, weight = 1 }) end)
	check(`map {i}: throttle + lean back lifts off`, w.maxPitch > 40, `max {math.round(w.maxPitch)} loop at {w.looped}`)
	-- keyboard rider: all-or-nothing keys, 0.2 s reactions
	local h = ride(map, 40, 0.2, function(seen, t)
		if t < 0.6 then return input({ throttle = 1, weight = -1 }) end
		local e = seen.pitch + seen.vel * 0.3 - 46
		if e < -4 then return input({ throttle = 1, weight = 1 }) end
		if e > 4 then return input({ brake = if e > 12 then 1 else 0, weight = -1 }) end
		return input({ throttle = 1 })
	end)
	check(`map {i}: keyboard rider holds 20 s`, h.best > 20, string.format("best %.1fs speed %.0f fender %.0f cash %.0f", h.best, h.speed, h.health, h.cash))
	local n = ride(map, 40, 0.3, function(seen, t) -- beginner: slow, never brakes
		return input({ throttle = if seen.pitch < 45 then 1 else 0, weight = if seen.pitch < 35 then 1 else -1 })
	end)
	check(`map {i}: beginner gets something`, n.best > 1, string.format("best %.1fs loop %s", n.best, tostring(n.looped)))
end
local pinned = function() return input({ throttle = 1, weight = 1 }) end
local fresh = ride(Config.PowerMaps[4], 20, 0.1, pinned)
local broken = ride(Config.PowerMaps[4], 20, 0.1, pinned, 0)
check("fender buys time before looping", (fresh.looped or 99) > broken.looped + 1, `{fresh.looped} vs {broken.looped}`)
check("holding it on the fender breaks it", fresh.health == 0)
local r = ride(Config.PowerMaps[1], 3, 0.1, function() return input({ throttle = 1, weight = -1, steer = 1 }) end)
check("steer right turns right", r.yaw < -0.3, `yaw {r.yaw}`)
local sc = Score.new()
for _ = 1, 40 do Score.step(sc, 1, 50, false, DT) end
local paid = false
for _ = 1, 60 do if Score.step(sc, 0, 50, false, DT) then paid = true end end
check("tiny hop pays nothing", not paid)
if failures > 0 then error(`{failures} failed`) end
