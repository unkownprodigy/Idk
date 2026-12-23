-- Sunset highway: two long straights joined by half circles, garage on the inside.
local roblox = require("@lune/roblox")
local Parts = require("./Parts")
local Instance, CFrame, Vector3, Enum = roblox.Instance, roblox.CFrame, roblox.Vector3, roblox.Enum
local V, A, rgb, make = Vector3.new, CFrame.Angles, Parts.rgb, Parts.make

local HALF, RADIUS, ROAD = 1500, 300, 56
local RAIL = ROAD / 2 + 5
local GAP = 45 -- half-width of the garage opening

return function()
	local map = Instance.new("Folder")
	map.Name = "Map"
	local function folder(n)
		local f = Instance.new("Folder")
		f.Name = n
		f.Parent = map
		return f
	end
	local ground, obstacles, scenery = folder("Ground"), folder("Obstacles"), folder("Scenery")
	local rng = 7
	local function random(a, b) -- deterministic, so rebuilding gives the same map
		rng = (rng * 16807) % 2147483647
		return a + (b - a) * (rng / 2147483647)
	end
	local ASPHALT, WHITE, YELLOW, STEEL = rgb(62, 60, 66), rgb(225, 222, 214), rgb(228, 170, 50), rgb(150, 150, 160)

	for i = -1, 1 do
		make(ground, "Grass", V(2000, 4, 1400), CFrame.new(0, -2.15, i * 1400), rgb(92, 116, 64), "Grass", { collide = true, query = true })
	end

	-- Frame on the centre line at distance d; forward is -Z of the frame. Offset +X is outside.
	local ARC = math.pi * RADIUS
	local TOTAL = 4 * HALF + 2 * ARC
	local function at(d)
		d = d % TOTAL
		if d < 2 * HALF then return CFrame.new(RADIUS, 0, HALF - d) end
		d -= 2 * HALF
		if d < ARC then
			return CFrame.new(0, 0, -HALF) * A(0, d / RADIUS, 0) * CFrame.new(RADIUS, 0, 0)
		end
		d -= ARC
		if d < 2 * HALF then return CFrame.new(-RADIUS, 0, -HALF + d) * A(0, math.pi, 0) end
		d -= 2 * HALF
		return CFrame.new(0, 0, HALF) * A(0, math.pi + d / RADIUS, 0) * CFrame.new(RADIUS, 0, 0)
	end

	local function road(cf, len, i)
		make(ground, "Road", V(ROAD, 1, len), cf * CFrame.new(0, -0.5 + (i % 2) * 0.015, 0), ASPHALT, "Asphalt", { collide = true, query = true })
	end
	for i = 0, 5 do
		road(CFrame.new(RADIUS, 0, HALF - 250 - i * 500), 500, 0)
		road(CFrame.new(-RADIUS, 0, HALF - 250 - i * 500), 500, 0)
	end
	local segs = 36
	for _, start in { 2 * HALF, 4 * HALF + ARC } do
		for i = 0, segs - 1 do
			road(at(start + (i + 0.5) * ARC / segs), 2 * (RADIUS + ROAD / 2) * math.tan(math.pi / segs / 2) + 0.3, i + 1)
		end
	end

	-- Paint
	local function paint(d, x, w, len, color)
		make(scenery, "Paint", V(w, 0.05, len), at(d) * CFrame.new(x, 0.03, 0), color, "SmoothPlastic", { shadow = false })
	end
	local d = 0
	while d < TOTAL do
		paint(d, 14, 0.5, 12, WHITE)
		paint(d, -14, 0.5, 12, WHITE)
		d += 40
	end
	local function edge(x, w, color)
		for _, s in { 1, -1 } do
			for i = 0, 5 do
				make(scenery, "Paint", V(w, 0.05, 500), CFrame.new(s * RADIUS + x, 0.03, HALF - 250 - i * 500), color, "SmoothPlastic", { shadow = false })
			end
		end
		for _, start in { 2 * HALF, 4 * HALF + ARC } do
			local n = 60
			for i = 0, n - 1 do paint(start + (i + 0.5) * ARC / n, x, w, ARC / n * (RADIUS + math.abs(x)) / RADIUS + 0.1, color) end
		end
	end
	edge(0.6, 0.4, YELLOW)
	edge(-0.6, 0.4, YELLOW)
	edge(26, 0.5, WHITE)
	edge(-26, 0.5, WHITE)

	-- Guardrails
	local function rail(cf, len)
		make(obstacles, "Rail", V(0.35, 1.1, len), cf * CFrame.new(0, 2.1, 0), STEEL, "Metal", { collide = true, query = true })
		make(scenery, "RailRidge", V(0.5, 0.3, len), cf * CFrame.new(0, 2.1, 0), rgb(175, 175, 185), "Metal", { shadow = false })
		make(scenery, "RailPost", V(0.4, 2.4, 0.4), cf * CFrame.new(0, 1, 0), rgb(95, 90, 95), "Metal")
	end
	for _, side in { 1, -1 } do
		local x = RAIL * side
		for i = 0, 2 * HALF / 20 - 1 do
			local along = (i + 0.5) * 20
			if side == 1 or math.abs(HALF - along) > GAP then
				rail(at(along) * CFrame.new(x, 0, 0), 20)
			end
			rail(at(2 * HALF + ARC + along) * CFrame.new(x, 0, 0), 20)
		end
		for _, start in { 2 * HALF, 4 * HALF + ARC } do
			local n = 48
			for i = 0, n - 1 do
				rail(at(start + (i + 0.5) * ARC / n) * CFrame.new(x, 0, 0), 2 * (RADIUS + x) * math.tan(math.pi / n / 2) + 0.2)
			end
		end
	end

	-- Palms
	local function palm(cf)
		local h, lean = random(26, 40), random(-0.05, 0.05)
		local trunk = cf * A(lean, random(0, 6), lean)
		for i = 0, 3 do
			make(scenery, "Trunk", V(h / 4 + 0.4, 1.9 - i * 0.3, 1.9 - i * 0.3), trunk * CFrame.new(0, h / 8 + i * h / 4, 0) * A(0, 0, math.pi / 2), rgb(112, 84, 62), "Wood", { shape = "Cylinder" })
		end
		local crown = trunk * CFrame.new(0, h, 0)
		for i = 0, 8 do
			local f = crown * A(0, i * 2 * math.pi / 9, 0) * A(math.rad(18), 0, 0)
			local green = rgb(70 + i % 3 * 12, 104 + i % 2 * 12, 48)
			make(scenery, "Frond", V(1.9, 0.18, 5.5), f * CFrame.new(0, 0, -2.6), green, "Grass")
			make(scenery, "Frond", V(1.5, 0.16, 5), f * CFrame.new(0, 0, -5.2) * A(math.rad(-38), 0, 0) * CFrame.new(0, 0, -2.4), green, "Grass")
			make(scenery, "Frond", V(0.8, 0.14, 3.4), f * CFrame.new(0, 0, -5.2) * A(math.rad(-38), 0, 0) * CFrame.new(0, 0, -4.7) * A(math.rad(-32), 0, 0) * CFrame.new(0, 0, -1.6), green, "Grass")
		end
	end
	d = 30
	while d < TOTAL do
		palm(at(d) * CFrame.new(RAIL + random(9, 16), 0, 0))
		if math.abs(HALF - d) > GAP + 25 then palm(at(d + 45) * CFrame.new(-RAIL - random(9, 16), 0, 0)) end
		d += 110
	end

	-- Street lights
	d = 80
	while d < TOTAL do
		local cf = at(d) * CFrame.new(RAIL + 3, 0, 0)
		make(scenery, "LightPole", V(24, 0.6, 0.6), cf * CFrame.new(0, 12, 0) * A(0, 0, math.pi / 2), rgb(88, 88, 96), "Metal", { shape = "Cylinder" })
		make(scenery, "LightArm", V(9, 0.4, 0.4), cf * CFrame.new(-4.3, 24, 0), rgb(88, 88, 96), "Metal")
		make(scenery, "Lamp", V(2.4, 0.3, 0.9), cf * CFrame.new(-8, 23.7, 0), rgb(255, 214, 150), "Neon", { shadow = false })
		d += 200
	end

	-- Skyline, outside the loop
	for i = 0, 69 do
		local cf = at(i * TOTAL / 70 + random(-20, 20))
		local w, h, l = random(50, 90), random(35, 190), random(50, 85)
		local b = cf * CFrame.new(RAIL + 170 + random(0, 130), h / 2, 0)
		local g = random(70, 105)
		make(scenery, "Building", V(w, h, l), b, rgb(g + 14, g, g + 10), "Concrete", { shadow = false })
		for y = 1, math.floor(h / 22) do
			make(scenery, "Windows", V(0.4, 4, l * random(0.3, 0.8)), b * CFrame.new(-w / 2, y * 22 - h / 2 - 8, 0), rgb(255, 196, 120), "Neon", { shadow = false })
		end
	end

	-- Garage, facing the road (+X)
	local g = CFrame.new(205, 0, 0)
	make(ground, "GarageFloor", V(100, 1, 80), g * CFrame.new(17, -0.48, 0), rgb(96, 96, 102), "Concrete", { collide = true, query = true })
	local wall = rgb(44, 46, 52)
	local solid = { collide = true, query = true }
	make(obstacles, "Wall", V(1, 22, 80), g * CFrame.new(-32, 11, 0), wall, "Concrete", solid)
	make(obstacles, "Wall", V(46, 22, 1), g * CFrame.new(-9.5, 11, 39.5), wall, "Concrete", solid)
	make(obstacles, "Wall", V(46, 22, 1), g * CFrame.new(-9.5, 11, -39.5), wall, "Concrete", solid)
	make(scenery, "Roof", V(50, 1.2, 84), g * CFrame.new(-8, 22.5, 0), rgb(30, 31, 36), "Metal", { collide = true })
	make(scenery, "RoofGlow", V(0.4, 0.5, 84), g * CFrame.new(17.1, 22, 0), rgb(255, 90, 50), "Neon")
	for i = -1, 1 do
		local tube = make(scenery, "CeilingLight", V(36, 0.4, 1.2), g * CFrame.new(-9, 21.6, i * 24), rgb(255, 244, 226), "Neon", { shadow = false })
		local light = Instance.new("PointLight")
		light.Range, light.Brightness = 42, 1.2
		light.Color = rgb(255, 238, 214)
		light.Parent = tube
	end
	local sign = make(scenery, "Sign", V(1, 9, 50), g * CFrame.new(16.5, 28, 0), rgb(24, 25, 29), "SmoothPlastic")
	local gui = Instance.new("SurfaceGui")
	gui.Face = Enum.NormalId.Right
	gui.CanvasSize = roblox.Vector2.new(1000, 180)
	gui.Parent = sign
	local label = Instance.new("TextLabel")
	label.Size = roblox.UDim2.new(1, 0, 1, 0)
	label.BackgroundTransparency = 1
	label.Text = "WHEELIE HIGHWAY"
	label.TextColor3 = rgb(255, 240, 225)
	label.TextScaled = true
	label.Font = Enum.Font.GothamBlack
	label.Parent = gui

	local spawn = Instance.new("SpawnLocation")
	spawn.Name = "Spawn"
	spawn.Size = V(30, 0.2, 40)
	spawn.CFrame = g * CFrame.new(5, 0.1, 0) * A(0, -math.pi / 2, 0)
	spawn.Anchored, spawn.CanCollide = true, false
	spawn.Transparency = 1
	spawn.Neutral = true
	spawn.Duration = 0
	spawn.Parent = map
	return map
end
