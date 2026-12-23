-- Builds the electric motocross bike out of parts, in bike space:
-- origin at the rear axle, forward -Z, right +X, 3 studs = 1 metre.
local roblox = require("@lune/roblox")
local Parts = require("./Parts")
local Config = require("../src/shared/Config")
local Instance, CFrame, Vector3 = roblox.Instance, roblox.CFrame, roblox.Vector3
local V, A, rgb, make = Vector3.new, CFrame.Angles, Parts.rgb, Parts.make

local BLACK, RUBBER, METAL, DARK, BODY, RED =
	rgb(28, 29, 31), rgb(20, 20, 21), rgb(150, 154, 158), rgb(52, 55, 58), rgb(232, 234, 236), rgb(200, 32, 38)

return function()
	local bike = Instance.new("Model")
	bike.Name = "VargBike"
	local pi = math.pi

	local function weld(name, p0, p1)
		local w = Instance.new("Weld")
		w.Name = name
		w.Part0, w.Part1 = p0, p1
		w.C0 = p0.CFrame:Inverse() * p1.CFrame
		w.C1 = CFrame.new()
		w.Parent = p1
	end
	-- A pivot is an invisible part the client rotates through its "Pivot" weld.
	local function pivot(name, cf, size)
		return make(bike, name, size or V(0.2, 0.2, 0.2), cf, BLACK, nil, { anchored = false, transparency = 1, shadow = false })
	end
	local function piece(hub, name, size, cf, color, material, opts)
		opts = opts or {}
		opts.anchored = false
		local p = make(bike, name, size, cf, color, material, opts)
		p.Massless = true
		weld("Fix", hub, p)
		return p
	end
	local function tube(hub, name, a, b, d, color, material)
		local cf, len = Parts.along(a, b)
		return piece(hub, name, V(len, d, d), cf, color, material, { shape = "Cylinder" })
	end
	local function mirrored(fn) fn(1) fn(-1) end

	local ro = Config.ROOT_OFFSET
	local root = pivot("Root", CFrame.new(ro[1], ro[2], ro[3]), V(1.1, 1.8, 3.2))
	bike.PrimaryPart = root

	local function wheel(name, hub, radius, width)
		local c = hub.CFrame.Position
		local n = 24
		for i = 0, n - 1 do
			local a = i / n * 2 * pi
			local cf = CFrame.new(c) * A(a, 0, 0)
			local w = 2 * radius * math.tan(pi / n)
			piece(hub, "Tire", V(width, 0.17, w + 0.02), cf * CFrame.new(0, radius - 0.15, 0), RUBBER, "Rubber")
			piece(hub, "Rim", V(width * 0.6, 0.06, w * 0.86), cf * CFrame.new(0, radius - 0.26, 0), BLACK, "Metal")
			local side = if i % 2 == 0 then 0.09 else -0.09
			piece(hub, "Knob", V(0.12, 0.08, 0.11), cf * CFrame.new(side, radius - 0.04, 0), RUBBER, "Rubber")
			piece(hub, "Knob", V(0.1, 0.09, 0.09), cf * CFrame.new(-side * 2, radius - 0.07, 0), RUBBER, "Rubber")
		end
		for i = 0, 11 do
			local a = i / 12 * 2 * pi
			local x = if i % 2 == 0 then 0.08 else -0.08
			tube(hub, "Spoke", c + V(x, math.cos(a) * 0.1, math.sin(a) * 0.1), c + V(0, math.cos(a + 0.25) * (radius - 0.27), math.sin(a + 0.25) * (radius - 0.27)), 0.05, METAL, "Metal")
		end
		tube(hub, "Hub", c - V(0.2, 0, 0), c + V(0.2, 0, 0), 0.3, DARK, "Metal")
		tube(hub, "Disc", c - V(0.2, 0, 0), c - V(0.16, 0, 0), 0.75, METAL, "Metal")
	end

	-- Rear wheel
	local rearHub = pivot("RearHub", CFrame.new(0, 0, 0))
	weld("Pivot", root, rearHub)
	wheel("Rear", rearHub, Config.WHEEL_RADIUS, 0.42)
	tube(rearHub, "Sprocket", V(0.21, 0, 0), V(0.25, 0, 0), 0.7, RED, "Metal")

	-- Swingarm, chain
	mirrored(function(s)
		tube(root, "Swingarm", V(0.32 * s, 0, 0.12), V(0.3 * s, 0.12, -1.75), 0.2, METAL, "Metal")
		piece(root, "AxleBlock", V(0.1, 0.26, 0.4), CFrame.new(0.33 * s, 0, 0), DARK, "Metal")
	end)
	tube(root, "Chain", V(0.23, 0.34, 0), V(0.23, 0.28, -1.75), 0.06, DARK, "Metal")
	tube(root, "Chain", V(0.23, -0.34, 0), V(0.23, 0, -1.75), 0.06, DARK, "Metal")
	tube(root, "Shock", V(0, 0.2, -1.2), V(0, 1.15, -1.55), 0.24, RED, "Metal")

	-- Motor + the big structural battery
	tube(root, "Motor", V(-0.3, 0.15, -1.95), V(0.32, 0.15, -1.95), 0.62, DARK, "Metal")
	tube(root, "MotorCap", V(0.3, 0.15, -1.95), V(0.35, 0.15, -1.95), 0.4, METAL, "Metal")
	local batt = CFrame.new(0, 0.62, -2.42) * A(math.rad(-14), 0, 0)
	piece(root, "Battery", V(0.56, 1.25, 0.95), batt, DARK, "Metal")
	for i = -3, 3 do
		piece(root, "BatteryFin", V(0.62, 0.05, 0.85), batt * CFrame.new(0, i * 0.16, 0), BLACK, "Metal")
	end
	piece(root, "SkidPlate", V(0.5, 0.08, 1.15), CFrame.new(0, -0.14, -2.35) * A(math.rad(8), 0, 0), BLACK, "Metal")

	-- Frame
	local head = V(0, 1.75, -3.3)
	mirrored(function(s)
		tube(root, "Frame", head + V(0.1 * s, 0, 0), V(0.27 * s, 1.15, -1.7), 0.15, DARK, "Metal")
		tube(root, "Frame", V(0.27 * s, 1.15, -1.7), V(0.27 * s, 0.05, -1.7), 0.17, DARK, "Metal")
		tube(root, "Frame", head + V(0.1 * s, -0.25, 0.02), V(0.24 * s, -0.1, -2.8), 0.13, DARK, "Metal")
		tube(root, "Subframe", V(0.2 * s, 1.2, -1.75), V(0.17 * s, 1.55, -0.2), 0.1, DARK, "Metal")
		tube(root, "Subframe", V(0.24 * s, 0.75, -1.65), V(0.17 * s, 1.45, -0.35), 0.09, DARK, "Metal")
		tube(root, "Peg", V(0.28 * s, 0, -1.8), V(0.72 * s, 0.02, -1.8), 0.14, METAL, "Metal")
	end)

	-- Bodywork (named "Body*" so it takes the paint colour)
	mirrored(function(s)
		local shroud = CFrame.new(0.38 * s, 1.36, -2.72) * A(0, math.rad(9 * s), 0) * A(math.rad(-24), 0, 0)
		piece(root, "BodyShroud", V(0.08, 0.62, 1.2), shroud, BODY)
		piece(root, "BodyShroudTip", V(0.08, 0.5, 0.55), CFrame.new(0.36 * s, 0.98, -2.5) * A(math.rad(-50), 0, 0), BODY)
		piece(root, "Stripe", V(0.1, 0.1, 1.05), shroud * CFrame.new(0, -0.12, 0), RED)
		piece(root, "BodySidePanel", V(0.07, 0.48, 1.15), CFrame.new(0.27 * s, 1.36, -0.85) * A(math.rad(8), 0, 0), BODY)
		piece(root, "SidePanelLow", V(0.06, 0.4, 0.6), CFrame.new(0.28 * s, 1.0, -1.25) * A(math.rad(30), 0, 0), BLACK)
	end)
	piece(root, "Tank", V(0.6, 0.3, 1.0), CFrame.new(0, 1.72, -2.72) * A(math.rad(6), 0, 0), BLACK)
	piece(root, "SeatFoam", V(0.52, 0.24, 1.5), CFrame.new(0, 1.76, -1.55) * A(math.rad(1), 0, 0), BLACK, "Fabric")
	piece(root, "SeatFoam", V(0.44, 0.2, 0.9), CFrame.new(0, 1.76, -0.45) * A(math.rad(-4), 0, 0), BLACK, "Fabric")

	-- Rear fender: its own hinge, so it can bend and snap off.
	local fender = pivot("FenderHub", CFrame.new(0, 1.55, 0.05))
	weld("Pivot", root, fender)
	local at = V(0, 1.6, -0.05)
	for i = 1, 5 do
		local to = at + V(0, 0.02 - i * 0.022, 0.38)
		local cf = Parts.along(at, to) * A(0, pi / 2, 0)
		piece(fender, "BodyFender", V(0.52 - i * 0.03, 0.06, 0.42), cf, BODY)
		mirrored(function(s)
			piece(fender, "BodyFenderLip", V(0.05, 0.14, 0.42), cf * CFrame.new((0.26 - i * 0.015) * s, -0.05, 0), BODY)
		end)
		at = to
	end

	-- Steering assembly: everything here turns about the fork axis (hub's Y).
	local axle = V(0, Config.WHEEL_RADIUS * 0.05, -Config.WHEELBASE)
	local axis = (head - axle).Unit
	local rake = math.atan2(axis.Z, axis.Y)
	local steer = pivot("SteerHub", CFrame.new(head) * A(rake, 0, 0))
	weld("Pivot", root, steer)
	local frontHub = pivot("FrontHub", CFrame.new(axle))
	weld("Pivot", steer, frontHub)
	wheel("Front", frontHub, Config.WHEEL_RADIUS * 1.05, 0.32)

	local top = head + axis * 0.5
	mirrored(function(s)
		local x = V(0.29 * s, 0, 0)
		tube(steer, "ForkLower", axle + x, axle + axis * 0.95 + x, 0.15, METAL, "Metal")
		tube(steer, "ForkUpper", axle + axis * 0.85 + x, top + x, 0.21, BLACK, "Metal")
		piece(steer, "BodyForkGuard", V(0.06, 0.85, 0.24), CFrame.new(axle + axis * 0.55 + x * 1.25) * A(rake, 0, 0), BODY)
		tube(steer, "BarRise", top + V(0.12 * s, 0.05, 0.05), top + V(0.42 * s, 0.38, 0.15), 0.11, DARK, "Metal")
		tube(steer, "Bar", top + V(0.42 * s, 0.38, 0.15), top + V(1.0 * s, 0.44, 0.32), 0.11, DARK, "Metal")
		local grip = tube(steer, if s > 0 then "GripRight" else "GripLeft", top + V(0.78 * s, 0.417, 0.255), top + V(1.18 * s, 0.459, 0.373), 0.17, BLACK, "Rubber")
		tube(steer, "Lever", top + V(0.76 * s, 0.4, 0.1), top + V(1.1 * s, 0.42, 0.14), 0.05, METAL, "Metal")
		return grip
	end)
	piece(steer, "TripleClamp", V(0.8, 0.12, 0.34), CFrame.new(top) * A(rake, 0, 0), METAL, "Metal")
	piece(steer, "TripleClamp", V(0.8, 0.14, 0.34), CFrame.new(head - axis * 0.25) * A(rake, 0, 0), METAL, "Metal")
	tube(steer, "CrossBar", top + V(-0.4, 0.36, 0.13), top + V(0.4, 0.36, 0.13), 0.16, RED)
	piece(steer, "Dash", V(0.26, 0.42, 0.05), CFrame.new(top + V(0, 0.32, 0.16)) * A(math.rad(-35), 0, 0), rgb(60, 170, 220), "Neon")
	piece(steer, "BodyNumberPlate", V(0.62, 0.72, 0.06), CFrame.new(top + V(0, 0.12, -0.32)) * A(rake, 0, 0), BODY)

	-- High front fender
	local fa = axle + axis * 1.32 + V(0, 0, 0.42)
	for i = 1, 6 do
		local fb = fa + V(0, 0.16 - i * 0.055, -0.36)
		local cf = Parts.along(fa, fb) * A(0, pi / 2, 0)
		piece(steer, "BodyFrontFender", V(0.42 - math.abs(i - 3) * 0.05, 0.06, 0.41), cf, BODY)
		fa = fb
	end

	-- Foot targets, seat
	mirrored(function(s)
		pivot(if s > 0 then "FootRight" else "FootLeft", CFrame.new(0.55 * s, 0.2, -1.85))
		weld("Fix", root, bike:FindFirstChild(if s > 0 then "FootRight" else "FootLeft"))
	end)
	local seat = Instance.new("Seat")
	seat.Name = "Seat"
	seat.Size = V(0.8, 0.2, 0.8)
	seat.CFrame = CFrame.new(0, 1.8, -1.45)
	seat.Transparency = 1
	seat.CanCollide, seat.CanTouch, seat.CanQuery = false, false, false
	seat.Massless = true
	seat.Parent = bike
	weld("Fix", root, seat)
	for _, p in bike:GetChildren() do
		if p ~= root and p:IsA("BasePart") then p.Massless = true end
	end
	return bike
end
