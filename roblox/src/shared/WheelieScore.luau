-- Wheelie timing, payout and fender wear. The server runs this from the bike's
-- replicated position, so clients never report their own cash or times.

local Config = require("./Config")
local W, F = Config.Wheelie, Config.Fender

local Score = {}

function Score.new()
	return { active = false, time = 0, cash = 0, down = 0 }
end

function Score.multiplier(time: number): number
	return math.min(W.MaxMultiplier, 1 + math.floor(time / W.MultiplierEvery))
end

function Score.reset(s)
	s.active, s.time, s.cash, s.down = false, 0, 0, 0
end

-- Returns a finished wheelie { time, cash } when one is landed, otherwise nil.
function Score.step(s, pitch: number, speed: number, scraping: boolean, dt: number)
	local up = math.deg(pitch) >= W.MinAngle and speed >= W.MinSpeed
	if up then
		s.active = true
		s.down = 0
		s.time += dt
		local rate = W.CashPerSecond * Score.multiplier(s.time) * math.clamp(speed / 50, 0.4, 2)
		s.cash += rate * (if scraping then W.ScrapeBonus else 1) * dt
		return nil
	end
	if not s.active then
		return nil
	end
	s.down += dt
	if s.down < W.Grace then
		return nil
	end
	local result = { time = s.time, cash = math.floor(s.cash) }
	Score.reset(s)
	return if result.time >= W.MinDuration then result else nil
end

function Score.fenderDamage(speed: number, dt: number): number
	return F.DamagePerSecond * math.clamp(speed / 50, 0, 2) * dt
end

return Score
