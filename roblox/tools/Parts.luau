local roblox = require("@lune/roblox")
local Instance, CFrame, Vector3, Color3, Enum = roblox.Instance, roblox.CFrame, roblox.Vector3, roblox.Color3, roblox.Enum

local Parts = {}

function Parts.rgb(r, g, b) return Color3.fromRGB(r, g, b) end

function Parts.make(parent, name, size, cf, color, material, opts)
	opts = opts or {}
	local p = Instance.new(opts.class or "Part")
	p.Name = name
	p.Size = size
	p.CFrame = cf
	p.Color = color
	p.Material = Enum.Material[material or "SmoothPlastic"]
	p.Anchored = opts.anchored ~= false
	p.CanCollide = opts.collide == true
	p.CanTouch = false
	p.CanQuery = opts.query == true
	p.CastShadow = opts.shadow ~= false
	p.Transparency = opts.transparency or 0
	p.Reflectance = opts.reflectance or 0
	p.TopSurface = Enum.SurfaceType.Smooth
	p.BottomSurface = Enum.SurfaceType.Smooth
	if opts.shape then p.Shape = Enum.PartType[opts.shape] end
	p.Parent = parent
	return p
end

-- CFrame at the midpoint of a-b with its X axis along b-a.
function Parts.along(a, b)
	local x = (b - a).Unit
	local up = if math.abs(x.Y) > 0.95 then Vector3.new(0, 0, 1) else Vector3.new(0, 1, 0)
	local z = x:Cross(up).Unit
	local y = z:Cross(x)
	local m = (a + b) / 2
	return CFrame.new(m.X, m.Y, m.Z, x.X, y.X, z.X, x.Y, y.Y, z.Y, x.Z, y.Z, z.Z), (b - a).Magnitude
end

return Parts
