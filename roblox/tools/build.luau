-- lune run tools/build   ->   WheelieHighway.rbxlx (open in Roblox Studio)
local fs = require("@lune/fs")
local luau = require("@lune/luau")
local roblox = require("@lune/roblox")
local Instance, Enum, Color3, CFrame = roblox.Instance, roblox.Enum, roblox.Color3, roblox.CFrame

local game = Instance.new("DataModel")
local function service(name) return game:GetService(name) end
local function source(path)
	local text = fs.readFile(path)
	luau.compile(text) -- fail the build on a syntax error
	return text
end
local function script(class, name, path, parent)
	local s = Instance.new(class)
	s.Name = name
	s.Source = source(path)
	s.Parent = parent
end
local function make(class, props, parent)
	local i = Instance.new(class)
	for k, v in props do i[k] = v end
	i.Parent = parent
	return i
end

local workspace = service("Workspace")
workspace.StreamingEnabled = false
local map = require("./MapBuilder")()
map.Parent = workspace

local replicated = service("ReplicatedStorage")
local shared = make("Folder", { Name = "Shared" }, replicated)
for _, name in { "Config", "WheeliePhysics", "WheelieScore" } do
	script("ModuleScript", name, `src/shared/{name}.luau`, shared)
end
local bike = require("./BikeBuilder")()
bike.Parent = replicated

local remotes = make("Folder", { Name = "Remotes" }, replicated)
for _, name in { "Ride", "Crash", "Landed", "Toggle", "Reset" } do
	make("RemoteEvent", { Name = name }, remotes)
end
make("RemoteFunction", { Name = "Shop" }, remotes)

script("Script", "Main", "src/server/Main.server.luau", service("ServerScriptService"))
service("StarterPlayer").EnableMouseLockOption = false -- Shift is lean forward
local starter = make("StarterPlayerScripts", {}, service("StarterPlayer"))
script("LocalScript", "Main", "src/client/Main.client.luau", starter)
script("ModuleScript", "Hud", "src/client/Hud.luau", starter)

local lighting = service("Lighting")
lighting.ClockTime = 17.55
lighting.GeographicLatitude = 25
lighting.Brightness = 2.6
lighting.ExposureCompensation = 0.1
lighting.Ambient = Color3.fromRGB(92, 78, 88)
lighting.OutdoorAmbient = Color3.fromRGB(138, 112, 116)
lighting.ColorShift_Top = Color3.fromRGB(255, 170, 105)
lighting.EnvironmentDiffuseScale = 0.6
lighting.EnvironmentSpecularScale = 0.8
lighting.GlobalShadows = true
lighting.Technology = Enum.Technology.Future
make("Atmosphere", { Density = 0.32, Offset = 0.2, Color = Color3.fromRGB(255, 196, 150), Decay = Color3.fromRGB(196, 110, 96), Glare = 0.5, Haze = 1.7 }, lighting)
make("BloomEffect", { Intensity = 0.5, Size = 28, Threshold = 1.3 }, lighting)
make("SunRaysEffect", { Intensity = 0.12, Spread = 0.8 }, lighting)
make("ColorCorrectionEffect", { Contrast = 0.12, Saturation = 0.12, TintColor = Color3.fromRGB(255, 240, 228) }, lighting)

fs.writeFile("WheelieHighway.rbxlx", roblox.serializePlace(game, true))
print("Wrote WheelieHighway.rbxlx", #map:GetDescendants(), "map instances,", #bike:GetDescendants(), "bike instances")
