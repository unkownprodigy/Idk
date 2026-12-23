--!nonstrict
-- Reads input, runs the riding model for the local bike, places the camera, and
-- animates wheels, steering, fender and sparks on every nearby bike.

local ContextActionService = game:GetService("ContextActionService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")

local Config = require(ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Config"))
local Physics = require(ReplicatedStorage.Shared:WaitForChild("WheeliePhysics"))
local Score = require(ReplicatedStorage.Shared:WaitForChild("WheelieScore"))
local Hud = require(script.Parent:WaitForChild("Hud"))
local Remotes = ReplicatedStorage:WaitForChild("Remotes")

local player = Players.LocalPlayer
local map = workspace:WaitForChild("Map")
local bikes = workspace:WaitForChild("Bikes")
local ROOT_OFFSET = CFrame.new(unpack(Config.ROOT_OFFSET))
local STEP = 1 / 120
local FLAT = Vector3.new(1, 0, 1)

local groundParams = RaycastParams.new()
groundParams.FilterType = Enum.RaycastFilterType.Include
groundParams.FilterDescendantsInstances = { map:WaitForChild("Ground") }
local wallParams = RaycastParams.new()
wallParams.FilterType = Enum.RaycastFilterType.Include
wallParams.FilterDescendantsInstances = { map:WaitForChild("Obstacles") }

-- Riding state; sim is nil when not on the bike.
local sim, bike, position, lift
local score = Score.new()
local accumulator = 0
local throttle, brake, steer = 0, 0, 0

---------------------------------------------------------------- input

local function controls()
	local ok, module = pcall(function()
		return require(player:WaitForChild("PlayerScripts"):WaitForChild("PlayerModule", 5)):GetControls()
	end)
	return if ok then module else nil
end
local defaultControls = controls()

local RIDE_KEYS = {
	Enum.KeyCode.W, Enum.KeyCode.A, Enum.KeyCode.S, Enum.KeyCode.D, Enum.KeyCode.Space, Enum.KeyCode.LeftShift,
	Enum.KeyCode.Up, Enum.KeyCode.Down, Enum.KeyCode.Left, Enum.KeyCode.Right,
	Enum.KeyCode.ButtonR2, Enum.KeyCode.ButtonL2, Enum.KeyCode.ButtonA, Enum.KeyCode.Thumbstick1,
}

local function setRiding(on: boolean)
	local humanoid = player.Character and player.Character:FindFirstChildOfClass("Humanoid")
	if humanoid then
		humanoid:SetStateEnabled(Enum.HumanoidStateType.Jumping, not on)
	end
	if on then
		-- Swallow these keys so the default scripts don't jump off the seat.
		ContextActionService:BindActionAtPriority("RideKeys", function()
			return Enum.ContextActionResult.Sink
		end, false, 3000, unpack(RIDE_KEYS))
		if defaultControls then
			defaultControls:Disable()
		end
	else
		ContextActionService:UnbindAction("RideKeys")
		if defaultControls then
			defaultControls:Enable()
		end
	end
end

local function key(...): boolean
	for _, code in { ... } do
		if UserInputService:IsKeyDown(code) then
			return true
		end
	end
	return false
end

local function readInput(dt: number)
	local K, touch = Enum.KeyCode, Hud.touch
	local gas, stop, turn, weight = touch.throttle, touch.brake, touch.steer, touch.weight
	if not UserInputService:GetFocusedTextBox() then
		if key(K.W, K.Up) then gas = 1 end
		if key(K.S, K.Down) then stop = 1 end
		if key(K.A, K.Left) then turn -= 1 end
		if key(K.D, K.Right) then turn += 1 end
		if key(K.Space) then weight += 1 end
		if key(K.LeftShift) then weight -= 1 end
	end
	if UserInputService.GamepadEnabled then
		for _, state in UserInputService:GetGamepadState(Enum.UserInputType.Gamepad1) do
			local p = state.Position
			if state.KeyCode == K.ButtonR2 then
				gas = math.max(gas, p.Z)
			elseif state.KeyCode == K.ButtonL2 then
				stop = math.max(stop, p.Z)
			elseif state.KeyCode == K.Thumbstick1 then
				if math.abs(p.X) > 0.15 then turn += p.X end
				if math.abs(p.Y) > 0.2 then weight -= p.Y end -- pull back to lean back
			end
		end
	end
	local ramp = math.min(1, dt * 9)
	throttle += (gas - throttle) * ramp
	brake += (stop - brake) * ramp
	steer += (math.clamp(turn, -1, 1) - steer) * ramp
	return { throttle = throttle, brake = brake, steer = steer, weight = math.clamp(weight, -1, 1) }
end

local cameraMode = 1
UserInputService.InputBegan:Connect(function(input, typing)
	if typing then
		return
	end
	local code = input.KeyCode
	if code == Enum.KeyCode.C or code == Enum.KeyCode.ButtonY then
		cameraMode = cameraMode % 3 + 1
	elseif code == Enum.KeyCode.F or code == Enum.KeyCode.ButtonB then
		Remotes.Toggle:FireServer()
	elseif code == Enum.KeyCode.R or code == Enum.KeyCode.ButtonX then
		Remotes.Reset:FireServer()
	elseif code == Enum.KeyCode.H then
		Hud.toggleHint()
	end
end)

---------------------------------------------------------------- riding

local function stopRiding()
	if sim then
		sim = nil
		setRiding(false)
		Hud.idle()
	end
end

local function crash(reason: string)
	stopRiding()
	Remotes.Crash:FireServer(reason)
end

Remotes.Ride.OnClientEvent:Connect(function(newBike, at: CFrame)
	bike = newBike
	local look = at.LookVector
	sim = Physics.newState(math.atan2(-look.X, -look.Z))
	position, lift = at.Position, 0
	accumulator, throttle, brake, steer = 0, 0, 0, 0
	Score.reset(score)
	setRiding(true)
end)

Remotes.Crash.OnClientEvent:Connect(function(reason, lost, velocity)
	stopRiding()
	local message = if reason == "wall" then "Into the barrier" else "Looped out"
	Hud.toast(if lost > 0 then `{message}  -${lost}` else message, Hud.HOT)
	local character = player.Character
	local humanoid = character and character:FindFirstChildOfClass("Humanoid")
	local root = character and character:FindFirstChild("HumanoidRootPart")
	if not humanoid or not root then
		return
	end
	humanoid:ChangeState(Enum.HumanoidStateType.Physics)
	root.AssemblyLinearVelocity = velocity * 0.8 + Vector3.new(0, 16, 0)
	root.AssemblyAngularVelocity = root.CFrame.RightVector * 7
	task.delay(Config.CRASH_SECONDS - 0.4, function()
		if humanoid.Parent and not sim then
			humanoid:ChangeState(Enum.HumanoidStateType.GettingUp)
		end
	end)
end)

Remotes.Toggle.OnClientEvent:Connect(stopRiding) -- server says we are off the bike

Remotes.Landed.OnClientEvent:Connect(function(time, cash, record)
	Hud.toast(string.format(if record then "New best! %.1fs  +$%d" else "Landed %.1fs  +$%d", time, cash), Hud.GOOD)
end)

local function ride(dt: number)
	local root = bike.PrimaryPart
	local health = bike:GetAttribute("Fender") or 100
	local power = Config.PowerMaps[player:GetAttribute("Map") or 1]
	local input = readInput(dt)

	local ground = workspace:Raycast(position + Vector3.new(0, 6, 0), Vector3.new(0, -40, 0), groundParams)
	local offroad = ground ~= nil and ground.Material == Enum.Material.Grass

	accumulator = math.min(accumulator + dt, 0.1)
	while accumulator >= STEP do
		accumulator -= STEP
		Physics.step(sim, input, power, health, offroad, STEP)
		position += Vector3.new(-math.sin(sim.yaw), 0, -math.cos(sim.yaw)) * sim.speed * STEP
		Score.step(score, sim.pitch, sim.speed, sim.scraping, STEP)
		if sim.landedHard then
			lift = -0.12
		end
		if sim.looped then
			crash("loop")
			return
		end
	end

	-- Barriers: slide along them, or crash when hitting one square and fast.
	local forward = Vector3.new(-math.sin(sim.yaw), 0, -math.cos(sim.yaw))
	local reach = Config.WHEELBASE + 1.4
	local hit = workspace:Raycast(position + Vector3.new(0, 2, 0), forward * reach, wallParams)
	if hit then
		local normal = (hit.Normal * FLAT).Unit
		local into = -forward:Dot(normal)
		if into > 0.55 and sim.speed > 24 then
			crash("wall")
			return
		end
		if into > 0 then
			position += normal * (reach - hit.Distance) * into
			local tangent = forward + normal * into
			tangent = if tangent.Magnitude > 0.05 then tangent.Unit else normal:Cross(Vector3.yAxis)
			tangent = (tangent + normal * 0.1).Unit
			local turn = math.atan2(-tangent.X, -tangent.Z) - sim.yaw
			turn = (turn + math.pi) % (2 * math.pi) - math.pi
			sim.yaw += turn * math.min(1, dt * 10)
			sim.speed *= math.exp(-1.5 * into * dt)
		end
	end

	if ground then
		local y = ground.Position.Y
		position = Vector3.new(position.X, position.Y + (y - position.Y) * math.min(1, dt * 20), position.Z)
	end
	lift += -lift * math.min(1, dt * 10)

	local cf = CFrame.new(position + Vector3.new(0, lift, 0))
		* CFrame.Angles(0, sim.yaw, 0)
		* CFrame.Angles(0, 0, -sim.lean)
		* CFrame.new(0, Config.WHEEL_RADIUS, 0)
		* CFrame.Angles(sim.pitch, 0, 0)
	root.CFrame = cf * ROOT_OFFSET
	root.AssemblyLinearVelocity = forward * sim.speed
	root.AssemblyAngularVelocity = Vector3.zero
	Hud.update(sim, score, Score.multiplier(score.time), health)
end

---------------------------------------------------------------- camera

local cameraYaw = nil
local function placeCamera(dt: number)
	local camera = workspace.CurrentCamera
	if not sim then
		cameraYaw = nil
		if camera.CameraType == Enum.CameraType.Scriptable then
			camera.CameraType = Enum.CameraType.Custom
			camera.FieldOfView = 70
		end
		return
	end
	camera.CameraType = Enum.CameraType.Scriptable
	cameraYaw = cameraYaw or sim.yaw
	cameraYaw += (sim.yaw - cameraYaw) * (1 - math.exp(-7 * dt))
	local base = CFrame.new(position) * CFrame.Angles(0, cameraYaw, 0)
	local from, to
	if cameraMode == 1 then
		from, to = Vector3.new(0, 6.5, 13), Vector3.new(0, 3.6, -6)
	elseif cameraMode == 2 then
		from, to = Vector3.new(2.5, 1.6, 9), Vector3.new(0, 3.2, -4)
	else
		from, to = Vector3.new(14, 3.5, -3), Vector3.new(0, 3, -1.5)
	end
	camera.CFrame = CFrame.lookAt(base * from, base * to)
	camera.FieldOfView += (68 + sim.speed * 0.16 - camera.FieldOfView) * math.min(1, dt * 4)
end

---------------------------------------------------------------- visuals for every bike

local rigs = {}

local function addRig(model)
	local root = model:WaitForChild("Root", 10)
	local names = { "RearHub", "SteerHub", "FrontHub", "FenderHub" }
	local rig = { model = model, root = root, spin = 0, welds = {}, rest = {} }
	for _, name in names do
		local hub = model:WaitForChild(name, 10)
		local weld = hub and hub:WaitForChild("Pivot", 10)
		if not weld then
			return
		end
		rig.welds[name], rig.rest[name] = weld, weld.C0
	end
	local tip = Instance.new("Attachment")
	tip.Position = Vector3.new(0, -0.1, 1.8)
	tip.Parent = model.FenderHub
	local sparks = Instance.new("ParticleEmitter")
	sparks.Color = ColorSequence.new(Color3.fromRGB(255, 190, 90), Color3.fromRGB(255, 90, 30))
	sparks.LightEmission = 1
	sparks.Size = NumberSequence.new(0.22, 0)
	sparks.Lifetime = NumberRange.new(0.25, 0.6)
	sparks.Speed = NumberRange.new(10, 22)
	sparks.SpreadAngle = Vector2.new(35, 35)
	sparks.Acceleration = Vector3.new(0, -45, 0)
	sparks.EmissionDirection = Enum.NormalId.Back
	sparks.Rate = 140
	sparks.Enabled = false
	sparks.Parent = tip
	rig.sparks = sparks
	if Config.MOTOR_SOUND_ID ~= "" then
		local motor = Instance.new("Sound")
		motor.SoundId = Config.MOTOR_SOUND_ID
		motor.Looped = true
		motor.Volume = 0
		motor.RollOffMaxDistance = 250
		motor.Parent = root
		motor:Play()
		rig.motor = motor
	end
	if model.Parent then
		rigs[model] = rig
	end
end
bikes.ChildAdded:Connect(addRig)
bikes.ChildRemoved:Connect(function(model)
	rigs[model] = nil
end)
for _, model in bikes:GetChildren() do
	task.spawn(addRig, model)
end

local function animate(dt: number)
	local eye = workspace.CurrentCamera.CFrame.Position
	for model, rig in rigs do
		local cf = rig.root.CFrame
		if (cf.Position - eye).Magnitude > 350 then
			rig.sparks.Enabled = false
			continue
		end
		local riding = model:GetAttribute("Riding")
		local mine = sim ~= nil and model == bike
		local speed = if mine then sim.speed elseif riding then (rig.root.AssemblyLinearVelocity * FLAT).Magnitude else 0
		local pitch = if mine then sim.pitch else math.asin(math.clamp(cf.LookVector.Y, -1, 1))
		local health = model:GetAttribute("Fender") or 100
		local scraping = if mine then sim.scraping else riding and health > 0 and pitch > Physics.scrapeAngle(health)
		scraping = scraping and speed > 3

		rig.spin = (rig.spin - speed / Config.WHEEL_RADIUS * dt) % (2 * math.pi)
		local turn = if riding then math.asin(math.clamp(cf.RightVector.Y, -1, 1)) * 0.45 else 0
		local bend = -math.rad(38) * (1 - health / 100)
		if scraping then
			bend -= math.rad(4) + math.rad(3) * math.noise(os.clock() * 25, 0)
		end
		rig.welds.RearHub.C0 = rig.rest.RearHub * CFrame.Angles(rig.spin, 0, 0)
		rig.welds.FrontHub.C0 = rig.rest.FrontHub * CFrame.Angles(rig.spin, 0, 0)
		rig.welds.SteerHub.C0 = rig.rest.SteerHub * CFrame.Angles(0, turn, 0)
		rig.welds.FenderHub.C0 = rig.rest.FenderHub * CFrame.Angles(bend, 0, 0)
		rig.sparks.Enabled = scraping
		if rig.motor then
			rig.motor.PlaybackSpeed = 0.5 + speed / 45
			rig.motor.Volume = if riding then 0.12 + (if mine then throttle * 0.3 else 0.15) else 0
		end
	end
end

RunService:BindToRenderStep("Wheelie", Enum.RenderPriority.Camera.Value + 1, function(dt)
	if sim and (not bike or not bike.Parent or not bike.PrimaryPart) then
		stopRiding()
	end
	if sim then
		ride(dt)
	end
	placeCamera(dt)
	animate(dt)
end)
